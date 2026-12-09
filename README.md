# Deckodex TCG Discord Bot Template

Self-hosted Discord lookup bot for **Cyberpunk TCG**, **Gundam Card Game**, **Naruto Card Game**, and every future game on [Deckodex](https://deckodex.com). Includes both a TypeScript (`discord.js` + [`@deckodex/tcg-data`](https://www.npmjs.com/package/@deckodex/tcg-data)) and Python (`discord.py` + [`deckodex`](https://pypi.org/project/deckodex/)) version.

## Features

- **`/card <query> [game]`**: Look up any card by name or card number (`MS01-001`, `GD06-001`, `Adam Smasher`, `Strike Freedom`) with card art, stats, effect text, and a direct link to its Deckodex card page.
- **`[[Card Name]]` inline lookups**: Mention `[[Adam Smasher]]` or `[[GD06-001]]` in any channel (up to 3 per message) to post card embeds automatically.
- **`/meta [game]`**: Show the current tournament tier list and top archetypes with meta share and deck counts.
- **`/sets [game]`**: List released and upcoming sets with release dates and card counts.
- **1-hour in-memory cache**: Downloads each game's card list once per hour from [`deckodex.com/api/v1`](https://deckodex.com/developers) so lookups are instant and need no database or API key.

## 5-Minute Setup

1. Create a bot application at the [Discord Developer Portal](https://discord.com/developers/applications).
2. Under **Bot**, enable **Message Content Intent** (needed only for `[[Card Name]]` bracket lookups; `/card`, `/meta`, and `/sets` slash commands work without it).
3. Invite the bot to your server using **OAuth2 → URL Generator** with scopes `bot` + `applications.commands` and permissions `Send Messages` + `Embed Links`.
4. Copy the bot token and run either the Node.js or Python version below.

### Option A: Node.js / TypeScript (`@deckodex/tcg-data`)

```bash
cd node
npm install
cp .env.example .env
# Put your DISCORD_TOKEN and DEFAULT_GAME (e.g. cyberpunk or gundam) in .env
npm run dev
```

### Option B: Python (`deckodex`)

```bash
cd python
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Put your DISCORD_TOKEN and DEFAULT_GAME (e.g. cyberpunk or gundam) in .env
python bot.py
```

## Configuration

| Variable | Required | Default | Description |
|---|---|---|---|
| `DISCORD_TOKEN` | Yes | — | Bot token from the Discord Developer Portal |
| `DEFAULT_GAME` | No | `cyberpunk` | Default game ID when `[game]` is omitted (`gundam`, `cyberpunk`, `naruto`, or any game in `/api/v1/games`) |

## Related

- Public API docs: [deckodex.com/developers](https://deckodex.com/developers)
- Open datasets & SDKs: [`deckodex/tcg-data`](https://github.com/deckodex/tcg-data) ([npm](https://www.npmjs.com/package/@deckodex/tcg-data), [PyPI](https://pypi.org/project/deckodex/))
- Remote MCP connector: [`deckodex/deckodex-mcp`](https://github.com/deckodex/deckodex-mcp)

MIT-licensed template. Card names, game text and card art belong to their respective publishers.
