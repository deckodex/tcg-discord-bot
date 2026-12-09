import type { PublicCard, PublicMetaResponse, PublicSet } from "@deckodex/tcg-data";

export const ACCENT_COLOR = 0xffa62e;

/** Extract up to 3 `[[query]]` bracket mentions from a Discord message. */
export function extractBracketQueries(text: string, limit = 3): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const re = /\[\[([^\[\]]{2,80})\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null && out.length < limit) {
    const q = m[1].trim();
    const key = q.toLowerCase();
    if (q && !seen.has(key)) {
      seen.add(key);
      out.push(q);
    }
  }
  return out;
}

/** Find the best matching card by exact card number, exact name, prefix, or substring. */
export function findBestCard(cards: readonly PublicCard[], query: string): PublicCard | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;

  return (
    cards.find((c) => c.cardNumber.toLowerCase() === q) ??
    cards.find((c) => c.name.toLowerCase() === q) ??
    cards.find((c) => c.name.toLowerCase().startsWith(q)) ??
    cards.find((c) => c.cardNumber.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)) ??
    cards.find((c) => (c.effect ?? "").toLowerCase().includes(q)) ??
    null
  );
}

/** Format game-specific stats cleanly regardless of which TCG the card belongs to. */
export function formatCardStats(card: PublicCard): string {
  const parts: string[] = [];
  if (card.type) parts.push(card.type);
  if (card.color) parts.push(card.color);
  if (card.cost !== null && card.cost !== undefined) parts.push(`Cost ${card.cost}`);
  if (card.lv !== undefined) parts.push(`Lv ${card.lv}`);
  if (card.ap !== undefined || card.hp !== undefined) parts.push(`AP ${card.ap ?? "—"} / HP ${card.hp ?? "—"}`);
  if (card.ram !== undefined) parts.push(`RAM ${card.ram}`);
  if (card.power !== undefined) parts.push(`Power ${card.power}`);
  if (card.isEddiable) parts.push("Eddiable");
  if (card.dmg !== undefined || card.pow !== undefined) parts.push(`DMG ${card.dmg ?? "—"} / POW ${card.pow ?? "—"}`);
  if (card.life !== undefined) parts.push(`Life ${card.life}`);
  return parts.join(" · ");
}

export interface DiscordEmbedData {
  title: string;
  url: string;
  color: number;
  description?: string;
  thumbnail?: { url: string };
  fields?: { name: string; value: string; inline?: boolean }[];
  footer: { text: string };
}

export function buildCardEmbed(card: PublicCard): DiscordEmbedData {
  const stats = formatCardStats(card);
  const firstPrint = card.prints[0];
  const fields: { name: string; value: string; inline?: boolean }[] = [];

  if (card.keywords.length > 0) {
    fields.push({ name: "Keywords", value: card.keywords.join(", "), inline: true });
  }
  const traitText = card.traits?.length ? card.traits.join(", ") : card.trait;
  if (traitText) {
    fields.push({ name: "Traits", value: traitText, inline: true });
  }
  if (firstPrint?.rarity || firstPrint?.setCode) {
    const printLabel = [firstPrint.setCode, firstPrint.rarity].filter(Boolean).join(" · ");
    fields.push({ name: "Print", value: `${printLabel} (${card.prints.length} total)`, inline: true });
  }

  const descLines = [stats ? `**${stats}**` : null, card.effect ? card.effect.slice(0, 600) : null].filter(Boolean);

  return {
    title: `${card.name} (${card.cardNumber})`,
    url: card.url,
    color: ACCENT_COLOR,
    description: descLines.join("\n\n") || undefined,
    thumbnail: firstPrint?.imageUrl ? { url: firstPrint.imageUrl } : undefined,
    fields: fields.length > 0 ? fields : undefined,
    footer: { text: "deckodex.com" },
  };
}

export function buildMetaEmbed(meta: PublicMetaResponse, gameName: string): DiscordEmbedData {
  const top = meta.archetypes.slice(0, 10);
  const lines = top.map((a, i) => {
    const tier = a.tier ? `[${a.tier}] ` : "";
    return `${i + 1}. ${tier}[**${a.name}**](${a.url}) — **${a.metaSharePct.toFixed(1)}%** (${a.deckCount} decks, ${a.top8Count} top-8)`;
  });

  return {
    title: `${gameName} ${meta.format} Tier List`,
    url: meta.url,
    color: ACCENT_COLOR,
    description: lines.join("\n") || "No archetypes recorded for this format yet.",
    footer: { text: `${meta.deckTotal} tournament decks · snapshot ${meta.snapshotDate} · deckodex.com` },
  };
}

export function buildSetsEmbed(sets: readonly PublicSet[], gameName: string, gameUrl: string): DiscordEmbedData {
  const lines = sets
    .slice(0, 15)
    .map((s) => `• [**${s.code}** ${s.name}](${s.url}) (${s.releaseDate}, ${s.cardCount} cards)`);

  return {
    title: `${gameName} Sets (${sets.length})`,
    url: `${gameUrl}/sets`,
    color: ACCENT_COLOR,
    description: lines.join("\n") || "No sets listed yet.",
    footer: { text: "deckodex.com" },
  };
}
