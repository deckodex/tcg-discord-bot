import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildCardEmbed,
  buildMetaEmbed,
  extractBracketQueries,
  findBestCard,
  formatCardStats,
} from "../dist/format.js";

const sampleCards = [
  {
    cardNumber: "MS01-001",
    name: "Adam Smasher: Ender of Legends",
    type: "Legend",
    color: "Red",
    cost: 9,
    ram: 2,
    power: 9,
    isEddiable: true,
    traits: ["Arasaka", "Merc"],
    url: "https://deckodex.com/cyberpunk/card/MS01-001",
    isSpoiler: false,
    hasFaq: false,
    effect: "Deal 5 damage.",
    keywords: ["Call"],
    triggers: [],
    prints: [{ cardId: "MS01-001", rarity: "Epic", setCode: "MS01", setName: "Welcome to Night City", isAltArt: false, imageUrl: "https://img.deckodex.com/MS01-001.webp" }],
  },
  {
    cardNumber: "GD06-001",
    name: "Strike Freedom Gundam",
    type: "UNIT",
    color: "White",
    cost: 6,
    lv: 7,
    ap: 5,
    hp: 6,
    url: "https://deckodex.com/gundam/card/GD06-001",
    isSpoiler: false,
    hasFaq: true,
    effect: "Draw 1 card.",
    keywords: ["Blocker"],
    triggers: [],
    prints: [{ cardId: "GD06-001", rarity: "LR", setCode: "GD06", setName: "Stardust Trails", isAltArt: false, imageUrl: "https://img.deckodex.com/GD06-001.webp" }],
  },
];

describe("tcg-discord-bot formatters", () => {
  it("extracts up to 3 unique [[card]] queries", () => {
    assert.deepEqual(
      extractBracketQueries("Try [[Adam Smasher]] with [[GD06-001]], [[adam smasher]], [[C]], and [[D]]"),
      ["Adam Smasher", "GD06-001"],
    );
  });

  it("matches exact card number, prefix, and substring", () => {
    assert.equal(findBestCard(sampleCards, "gd06-001")?.cardNumber, "GD06-001");
    assert.equal(findBestCard(sampleCards, "adam smasher")?.cardNumber, "MS01-001");
    assert.equal(findBestCard(sampleCards, "draw 1")?.cardNumber, "GD06-001");
  });

  it("formats game-specific stats for Cyberpunk and Gundam", () => {
    assert.match(formatCardStats(sampleCards[0]), /RAM 2 · Power 9 · Eddiable/);
    assert.match(formatCardStats(sampleCards[1]), /Lv 7 · AP 5 \/ HP 6/);
  });

  it("builds a card embed linking back to deckodex.com", () => {
    const embed = buildCardEmbed(sampleCards[0]);
    assert.equal(embed.url, "https://deckodex.com/cyberpunk/card/MS01-001");
    assert.equal(embed.thumbnail?.url, "https://img.deckodex.com/MS01-001.webp");
    assert.equal(embed.footer.text, "deckodex.com");
  });

  it("builds a meta tier list embed", () => {
    const embed = buildMetaEmbed(
      {
        version: "v1",
        attribution: "Deckodex",
        game: "cyberpunk",
        format: "MS01",
        availableFormats: ["MS01"],
        snapshotDate: "2026-12-09",
        deckTotal: 119,
        url: "https://deckodex.com/cyberpunk/meta/MS01",
        archetypes: [
          {
            name: "Adam Smasher",
            slug: "adam-smasher",
            tier: "S",
            deckCount: 14,
            metaSharePct: 11.8,
            topCutSharePct: 15.0,
            firstPlaceCount: 3,
            top8Count: 6,
            avgPlacing: 3.1,
            colors: ["Red"],
            url: "https://deckodex.com/cyberpunk/meta/MS01/adam-smasher",
          },
        ],
      },
      "Cyberpunk TCG",
    );
    assert.equal(embed.title, "Cyberpunk TCG MS01 Tier List");
    assert.match(embed.description ?? "", /11\.8%/);
  });
});
