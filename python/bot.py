from __future__ import annotations

import asyncio
import os
import time
from typing import Any

import discord
from discord import app_commands
from dotenv import load_dotenv
from deckodex import DeckodexApiError, fetch_cards, fetch_games, fetch_meta, fetch_sets

from formatters import ACCENT_COLOR, extract_bracket_queries, find_best_card, format_card_stats

load_dotenv()

TOKEN = os.environ.get("DISCORD_TOKEN")
if not TOKEN:
    raise SystemExit("Missing DISCORD_TOKEN in environment.")

DEFAULT_GAME = os.environ.get("DEFAULT_GAME", "cyberpunk").lower()
CACHE_TTL_SECONDS = 3600

_cards_cache: dict[str, tuple[float, list[dict[str, Any]]]] = {}
_games_cache: tuple[float, list[dict[str, Any]]] | None = None


async def get_games() -> list[dict[str, Any]]:
    global _games_cache
    now = time.monotonic()
    if _games_cache and now < _games_cache[0]:
        return _games_cache[1]
    res = await asyncio.to_thread(fetch_games)
    _games_cache = (now + CACHE_TTL_SECONDS, list(res["games"]))
    return _games_cache[1]


async def get_cards(game: str) -> list[dict[str, Any]]:
    now = time.monotonic()
    hit = _cards_cache.get(game)
    if hit and now < hit[0]:
        return hit[1]
    res = await asyncio.to_thread(fetch_cards, game)
    cards = list(res["cards"])
    _cards_cache[game] = (now + CACHE_TTL_SECONDS, cards)
    return cards


def build_card_embed(card: dict[str, Any]) -> discord.Embed:
    stats = format_card_stats(card)
    effect = (card.get("effect") or "")[:600]
    desc = "\n\n".join(x for x in (f"**{stats}**" if stats else "", effect) if x)
    embed = discord.Embed(
        title=f"{card['name']} ({card['cardNumber']})",
        url=card["url"],
        description=desc or None,
        color=ACCENT_COLOR,
    )
    prints = card.get("prints") or []
    if prints and prints[0].get("imageUrl"):
        embed.set_thumbnail(url=prints[0]["imageUrl"])
    if card.get("keywords"):
        embed.add_field(name="Keywords", value=", ".join(card["keywords"]), inline=True)
    traits = card.get("traits") or ([card["trait"]] if card.get("trait") else [])
    if traits:
        embed.add_field(name="Traits", value=", ".join(traits), inline=True)
    if prints:
        p = prints[0]
        label = " · ".join(x for x in (p.get("setCode"), p.get("rarity")) if x)
        if label:
            embed.add_field(name="Print", value=f"{label} ({len(prints)} total)", inline=True)
    embed.set_footer(text="deckodex.com")
    return embed


intents = discord.Intents.default()
intents.message_content = True


class DeckodexBot(discord.Client):
    def __init__(self) -> None:
        super().__init__(intents=intents)
        self.tree = app_commands.CommandTree(self)

    async def setup_hook(self) -> None:
        await self.tree.sync()


bot = DeckodexBot()


@bot.tree.command(name="card", description="Look up a TCG card on Deckodex")
@app_commands.describe(query="Card name or card number", game=f"Game id (default: {DEFAULT_GAME})")
async def card_cmd(interaction: discord.Interaction, query: str, game: str = DEFAULT_GAME) -> None:
    try:
        cards = await get_cards(game.lower())
    except DeckodexApiError:
        await interaction.response.send_message(f"Unknown game `{game}`.", ephemeral=True)
        return
    match = find_best_card(cards, query)
    if not match:
        await interaction.response.send_message(f"No `{game}` card found for `{query}`.", ephemeral=True)
        return
    await interaction.response.send_message(embed=build_card_embed(match))


@bot.tree.command(name="meta", description="Show the current tournament tier list from Deckodex")
@app_commands.describe(game=f"Game id (default: {DEFAULT_GAME})")
async def meta_cmd(interaction: discord.Interaction, game: str = DEFAULT_GAME) -> None:
    try:
        meta = await asyncio.to_thread(fetch_meta, game.lower())
    except DeckodexApiError:
        await interaction.response.send_message(f"No meta endpoint available for `{game}`.", ephemeral=True)
        return
    lines = [
        f"{i + 1}. {'[' + a['tier'] + '] ' if a.get('tier') else ''}[**{a['name']}**]({a['url']}) — **{a['metaSharePct']:.1f}%** ({a['deckCount']} decks)"
        for i, a in enumerate(meta["archetypes"][:10])
    ]
    embed = discord.Embed(
        title=f"{game.upper()} {meta['format']} Tier List",
        url=meta["url"],
        description="\n".join(lines) or "No archetypes recorded yet.",
        color=ACCENT_COLOR,
    )
    embed.set_footer(text=f"{meta['deckTotal']} tournament decks · {meta['snapshotDate']} · deckodex.com")
    await interaction.response.send_message(embed=embed)


@bot.tree.command(name="sets", description="List sets and release dates from Deckodex")
@app_commands.describe(game=f"Game id (default: {DEFAULT_GAME})")
async def sets_cmd(interaction: discord.Interaction, game: str = DEFAULT_GAME) -> None:
    try:
        data = await asyncio.to_thread(fetch_sets, game.lower())
    except DeckodexApiError:
        await interaction.response.send_message(f"No sets endpoint available for `{game}`.", ephemeral=True)
        return
    lines = [
        f"• [**{s['code']}** {s['name']}]({s['url']}) ({s['releaseDate']}, {s['cardCount']} cards)"
        for s in data["sets"][:15]
    ]
    embed = discord.Embed(
        title=f"{game.upper()} Sets ({data['count']})",
        url=f"https://deckodex.com/{game.lower()}/sets",
        description="\n".join(lines) or "No sets listed yet.",
        color=ACCENT_COLOR,
    )
    embed.set_footer(text="deckodex.com")
    await interaction.response.send_message(embed=embed)


@bot.event
async def on_message(message: discord.Message) -> None:
    if message.author.bot:
        return
    queries = extract_bracket_queries(message.content, limit=3)
    if not queries:
        return
    cards = await get_cards(DEFAULT_GAME)
    embeds = [build_card_embed(c) for q in queries if (c := find_best_card(cards, q)) is not None]
    if embeds:
        await message.reply(embeds=embeds, mention_author=False)


bot.run(TOKEN)
