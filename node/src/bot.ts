import {
  Client,
  Events,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
} from "discord.js";
import {
  DeckodexApiError,
  fetchCards,
  fetchGames,
  fetchMeta,
  fetchSets,
  type PublicCard,
  type PublicGameEntry,
} from "@deckodex/tcg-data";
import {
  buildCardEmbed,
  buildMetaEmbed,
  buildSetsEmbed,
  extractBracketQueries,
  findBestCard,
} from "./format.js";

const TOKEN = process.env.DISCORD_TOKEN;
if (!TOKEN) {
  console.error("Missing DISCORD_TOKEN in environment.");
  process.exit(1);
}

const DEFAULT_GAME = (process.env.DEFAULT_GAME || "cyberpunk").toLowerCase();
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour (matches Deckodex edge cache)

let gamesCache: { expires: number; games: PublicGameEntry[] } | null = null;
const cardsCache = new Map<string, { expires: number; cards: PublicCard[] }>();

async function getGames(): Promise<PublicGameEntry[]> {
  if (gamesCache && Date.now() < gamesCache.expires) return gamesCache.games;
  const res = await fetchGames();
  gamesCache = { expires: Date.now() + CACHE_TTL_MS, games: res.games };
  return res.games;
}

async function getCards(game: string): Promise<PublicCard[]> {
  const hit = cardsCache.get(game);
  if (hit && Date.now() < hit.expires) return hit.cards;
  const res = await fetchCards(game);
  cardsCache.set(game, { expires: Date.now() + CACHE_TTL_MS, cards: res.cards });
  return res.cards;
}

function buildCommands(games: PublicGameEntry[]) {
  const choices = games.map((g) => ({ name: g.name, value: g.id }));

  const cardCmd = new SlashCommandBuilder()
    .setName("card")
    .setDescription("Look up a TCG card on Deckodex")
    .addStringOption((o) =>
      o.setName("query").setDescription("Card name or number (e.g. Adam Smasher, GD06-001)").setRequired(true),
    )
    .addStringOption((o) =>
      o.setName("game").setDescription(`Game (default: ${DEFAULT_GAME})`).addChoices(...choices),
    );

  const metaCmd = new SlashCommandBuilder()
    .setName("meta")
    .setDescription("Show the current tournament tier list from Deckodex")
    .addStringOption((o) =>
      o
        .setName("game")
        .setDescription(`Game (default: ${DEFAULT_GAME})`)
        .addChoices(...choices.filter((c) => Boolean(games.find((g) => g.id === c.value)?.endpoints.meta))),
    );

  const setsCmd = new SlashCommandBuilder()
    .setName("sets")
    .setDescription("List sets and release dates from Deckodex")
    .addStringOption((o) =>
      o
        .setName("game")
        .setDescription(`Game (default: ${DEFAULT_GAME})`)
        .addChoices(...choices.filter((c) => Boolean(games.find((g) => g.id === c.value)?.endpoints.sets))),
    );

  return [cardCmd.toJSON(), metaCmd.toJSON(), setsCmd.toJSON()];
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`[bot] logged in as ${readyClient.user.tag} (default game: ${DEFAULT_GAME})`);
  const games = await getGames();
  const rest = new REST().setToken(TOKEN);
  await rest.put(Routes.applicationCommands(readyClient.user.id), {
    body: buildCommands(games),
  });
  console.log(`[bot] registered /card, /meta, /sets for ${games.map((g) => g.id).join(", ")}`);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  const games = await getGames();
  const gameId = interaction.options.getString("game") || DEFAULT_GAME;
  const gameEntry = games.find((g) => g.id === gameId);

  try {
    if (interaction.commandName === "card") {
      const query = interaction.options.getString("query", true);
      const cards = await getCards(gameId);
      const match = findBestCard(cards, query);
      if (!match) {
        await interaction.reply({ content: `No ${gameEntry?.name ?? gameId} card found for \`${query}\`.`, ephemeral: true });
        return;
      }
      await interaction.reply({ embeds: [buildCardEmbed(match)] });
      return;
    }

    if (interaction.commandName === "meta") {
      const meta = await fetchMeta(gameId);
      await interaction.reply({ embeds: [buildMetaEmbed(meta, gameEntry?.name ?? gameId)] });
      return;
    }

    if (interaction.commandName === "sets") {
      const sets = await fetchSets(gameId);
      await interaction.reply({
        embeds: [buildSetsEmbed(sets.sets, gameEntry?.name ?? gameId, gameEntry?.url ?? `https://deckodex.com/${gameId}`)],
      });
    }
  } catch (err) {
    const msg = err instanceof DeckodexApiError && err.status === 404
      ? `That endpoint is not available for ${gameEntry?.name ?? gameId}.`
      : "Could not reach Deckodex right now. Try again shortly.";
    await interaction.reply({ content: msg, ephemeral: true });
  }
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return;
  const queries = extractBracketQueries(message.content, 3);
  if (queries.length === 0) return;

  const cards = await getCards(DEFAULT_GAME);
  const embeds = queries
    .map((q) => findBestCard(cards, q))
    .filter((c): c is PublicCard => c !== null)
    .map(buildCardEmbed);

  if (embeds.length > 0) {
    await message.reply({ embeds, allowedMentions: { repliedUser: false } });
  }
});

client.login(TOKEN);
