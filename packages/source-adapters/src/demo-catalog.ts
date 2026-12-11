import type { AssertionStatus, AvailabilityState, EvidenceType } from "@crypt/domain";

export const DEMO_ENGINES = [
  "Identity",
  "Alias",
  "Sound",
  "Label",
  "Scene",
  "Archive",
  "Lost Media",
  "Cross-Platform",
] as const;
export type DemoEngine = (typeof DEMO_ENGINES)[number];

export interface DemoEntity {
  id: string;
  type: "Artist" | "Alias" | "Release" | "Label";
  name: string;
  description: string;
  tags: readonly string[];
  listeners: number;
  availability?: AvailabilityState;
  artistId?: string;
  labelId?: string;
  year?: number;
}

export const DEMO_SEED_ID = "braille";
export const demoEntities: readonly DemoEntity[] = [
  {
    id: DEMO_SEED_ID,
    type: "Artist",
    name: "⣾⣽⣻⢿",
    description: "Anonymous producer in the fictional North Canal scene.",
    tags: ["dub-techno", "tape", "ambient"],
    listeners: 73,
  },
  {
    id: "alias-null",
    type: "Alias",
    name: "Null Stat[ion]",
    description: "An earlier credit on a Gate Relay edition.",
    tags: ["dub-techno", "tape"],
    listeners: 27,
    artistId: DEMO_SEED_ID,
  },
  {
    id: "relay",
    type: "Release",
    name: "Gate Relay",
    description: "A four-track tape EP circulated by Silt Index.",
    tags: ["dub-techno", "tape", "ambient"],
    listeners: 63,
    availability: "historically_archived",
    artistId: DEMO_SEED_ID,
    labelId: "silt",
    year: 2013,
  },
  {
    id: "drift",
    type: "Release",
    name: "Drift Ledger",
    description: "A digital release listed in the surviving label catalog.",
    tags: ["ambient", "field-recording"],
    listeners: 129,
    availability: "unavailable",
    artistId: DEMO_SEED_ID,
    labelId: "silt",
    year: 2015,
  },
  {
    id: "flood",
    type: "Release",
    name: "Flood Channel Vol. 1",
    description: "A compilation that connects several artists in the catalog.",
    tags: ["tape", "dub-techno", "industrial"],
    listeners: 349,
    availability: "historically_archived",
    artistId: DEMO_SEED_ID,
    labelId: "canal",
    year: 2017,
  },
  {
    id: "silt",
    type: "Label",
    name: "Silt Index",
    description: "A fictional tape imprint with an archived catalog.",
    tags: ["dub-techno", "tape"],
    listeners: 248,
  },
  {
    id: "canal",
    type: "Label",
    name: "North Canal Editions",
    description: "An independent compilation label in the demo catalog.",
    tags: ["tape", "industrial"],
    listeners: 513,
  },
  {
    id: "mora",
    type: "Artist",
    name: "Mora Circuit",
    description: "Contributed a live mix to the Flood Channel compilation.",
    tags: ["dub-techno", "industrial", "tape"],
    listeners: 429,
  },
  {
    id: "void",
    type: "Artist",
    name: "V̴O̴I̴D̴",
    description: "Listed in the archived Silt Index roster.",
    tags: ["ambient", "field-recording"],
    listeners: 61,
  },
  {
    id: "neo",
    type: "Artist",
    name: "ＮＥＯ ＴＯＫＹＯ",
    description: "Credited for a Gate Relay remix.",
    tags: ["dub-techno", "ambient"],
    listeners: 878,
  },
  {
    id: "knife",
    type: "Artist",
    name: "Glass Knife",
    description: "A tape artist with similar catalog tags.",
    tags: ["tape", "ambient", "dub-techno"],
    listeners: 219,
  },
  {
    id: "line",
    type: "Artist",
    name: "خطّ الليل",
    description: "Contributed a field recording to Flood Channel.",
    tags: ["field-recording", "ambient", "industrial"],
    listeners: 88,
  },
  {
    id: "silt-tone",
    type: "Artist",
    name: "Silt Tone",
    description: "An independent artist in the demo catalog.",
    tags: ["ambient"],
    listeners: 110,
  },
  {
    id: "silt-tone-lookalike",
    type: "Artist",
    name: "Ѕilt Tone",
    description: "A distinct artist with a visually similar name.",
    tags: ["industrial"],
    listeners: 152,
  },
];

interface DemoClaim {
  id: string;
  from: string;
  to: string;
  kind: string;
  engines: readonly DemoEngine[];
  status: AssertionStatus;
  evidenceType: EvidenceType;
  confidence: number;
  snippet: string;
}

export const demoClaims: readonly DemoClaim[] = [
  {
    id: "alias-credit",
    from: "alias-null",
    to: DEMO_SEED_ID,
    kind: "ALIAS_OF",
    engines: ["Identity", "Alias", "Cross-Platform"],
    status: "probable",
    evidenceType: "archived",
    confidence: 89,
    snippet:
      "The archived Gate Relay insert credits production to Null Stat[ion]. The later digital edition lists ⣾⣽⣻⢿ on the same catalog number.",
  },
  {
    id: "gate-relay",
    from: DEMO_SEED_ID,
    to: "relay",
    kind: "CREDITED_ON",
    engines: ["Archive", "Label"],
    status: "verified",
    evidenceType: "archived",
    confidence: 99,
    snippet: "Silt Index catalog SI-004 and the archived tape insert both list ⣾⣽⣻⢿ as producer.",
  },
  {
    id: "drift-ledger",
    from: DEMO_SEED_ID,
    to: "drift",
    kind: "CREDITED_ON",
    engines: ["Archive", "Lost Media", "Label"],
    status: "verified",
    evidenceType: "indexed",
    confidence: 94,
    snippet:
      "The demo label catalog credits ⣾⣽⣻⢿. The edition is listed as unavailable at its original location.",
  },
  {
    id: "flood-channel",
    from: DEMO_SEED_ID,
    to: "flood",
    kind: "CREDITED_ON",
    engines: ["Archive", "Scene"],
    status: "verified",
    evidenceType: "archived",
    confidence: 97,
    snippet: "Track 02 of the archived compilation is credited to ⣾⣽⣻⢿.",
  },
  {
    id: "silt-roster",
    from: DEMO_SEED_ID,
    to: "silt",
    kind: "RELEASED_WITH",
    engines: ["Label"],
    status: "verified",
    evidenceType: "direct",
    confidence: 95,
    snippet: "Silt Index's catalog lists Gate Relay and Drift Ledger under this artist.",
  },
  {
    id: "canal-roster",
    from: DEMO_SEED_ID,
    to: "canal",
    kind: "RELEASED_WITH",
    engines: ["Label", "Scene"],
    status: "verified",
    evidenceType: "archived",
    confidence: 93,
    snippet: "North Canal Editions credits the artist in its compilation notes.",
  },
  {
    id: "relay-silt",
    from: "relay",
    to: "silt",
    kind: "RELEASED_ON",
    engines: ["Label"],
    status: "verified",
    evidenceType: "direct",
    confidence: 98,
    snippet: "Catalog entry SI-004 identifies Silt Index as publisher.",
  },
  {
    id: "drift-silt",
    from: "drift",
    to: "silt",
    kind: "RELEASED_ON",
    engines: ["Label", "Lost Media"],
    status: "verified",
    evidenceType: "indexed",
    confidence: 94,
    snippet: "The surviving catalog lists Drift Ledger as Silt Index release SI-011.",
  },
  {
    id: "flood-canal",
    from: "flood",
    to: "canal",
    kind: "RELEASED_ON",
    engines: ["Label"],
    status: "verified",
    evidenceType: "archived",
    confidence: 97,
    snippet: "The compilation booklet identifies North Canal Editions as publisher.",
  },
  {
    id: "mora-flood",
    from: "mora",
    to: "flood",
    kind: "CREDITED_ON",
    engines: ["Scene", "Archive"],
    status: "verified",
    evidenceType: "archived",
    confidence: 95,
    snippet: "Track 06 is credited to Mora Circuit in the archived track list.",
  },
  {
    id: "void-silt",
    from: "void",
    to: "silt",
    kind: "RELEASED_WITH",
    engines: ["Label", "Scene"],
    status: "verified",
    evidenceType: "indexed",
    confidence: 90,
    snippet: "The surviving Silt Index artist roster includes V̴O̴I̴D̴.",
  },
  {
    id: "neo-relay",
    from: "neo",
    to: "relay",
    kind: "REMIXED",
    engines: ["Scene", "Archive"],
    status: "verified",
    evidenceType: "direct",
    confidence: 92,
    snippet: "The back cover credits the B-side remix to ＮＥＯ ＴＯＫＹＯ.",
  },
  {
    id: "knife-similarity",
    from: DEMO_SEED_ID,
    to: "knife",
    kind: "SONIC_SIMILARITY",
    engines: ["Sound"],
    status: "similarity",
    evidenceType: "inferred",
    confidence: 71,
    snippet:
      "The demo catalog describes both artists using dub-techno, tape, and ambient tags. This is a tag-based similarity.",
  },
  {
    id: "line-flood",
    from: "line",
    to: "flood",
    kind: "CREDITED_ON",
    engines: ["Scene", "Archive"],
    status: "verified",
    evidenceType: "archived",
    confidence: 92,
    snippet: "The booklet credits خطّ الليل for the field recording used on Track 04.",
  },
  {
    id: "lookalike",
    from: "silt-tone",
    to: "silt-tone-lookalike",
    kind: "POSSIBLE_ALIAS",
    engines: ["Identity"],
    status: "hypothesis",
    evidenceType: "inferred",
    confidence: 22,
    snippet:
      "The names share a Unicode confusable skeleton. The fixture catalog lists separate credits.",
  },
];

export function demoEvidenceUrl(claimId: string): string {
  return `https://crypt.demo.invalid/evidence/${claimId}`;
}
