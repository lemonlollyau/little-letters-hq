// Shapes for the content library. A series (Season One, Christmas 2026, Lantern Point) is a
// list of packs. Each pack lists its print items (made by the code in lib/print) and its pick
// list (physical things to put in the envelope). Text with {Name}, {Explorer No.},
// {Start month} is filled in per child at print time.

export type PrintItemKey =
  | 'xmas-letter' | 'xmas-journal' | 'xmas-puzzle' | 'xmas-invitations' | 'name-labels'
  | 'seals' | 'stickers'
  | 'letter' | 'chapter' | 'puzzle' | 'codebreaker' | 'membership-cards' | 'passport-id'
  | 'postcards'
  | 'parent-letter'
  | 'envelope-stickers'
  | 'great-map-chart' | 'map-pieces' | 'month-stickers' | 'founding-badge'
  | 'passport-cover' | 'passport-pages' | 'home-stickers'
  | 'address-labels' | 'return-labels';

export type PrintItem = {
  key: PrintItemKey;
  title: string;
  paper: string;          // what to load in the printer
  personalised: boolean;  // true = one per child with their details
  howTo?: string;         // shown above the print preview
  onlyFor?: string[];     // product keys; only these children get it (e.g. the founding badge)
};

export type PickItem = {
  item: string;
  qty?: number;                 // per envelope, default 1
  onlyFor?: string[];           // product keys, e.g. ['annual-explorer']
  note?: string;
};

export type LaserItem = {
  key: 'ornament-sheet' | 'decoder' | 'membership-card' | 'codebreaker';
  title: string;
  note: string;
  optional?: boolean;
};

export type Pack = {
  key: string;            // e.g. 's1-01', 's1-01-postcard', 'christmas-2026'
  series: string;
  seq: number;            // chapter / pack number within the series
  kind: 'main' | 'postcard';
  title: string;          // shown in HQ and in purchaser emails
  emailTitle?: string;    // friendlier name for emails, e.g. "Chapter 1: The Name in the Ledger"
  ready: boolean;         // false = content not built yet, so it can't go in a print run
  notify: boolean;        // send the purchaser a "posted" email when this is posted
  envelope: string;
  postage: string;
  items: PrintItem[];
  pick: PickItem[];
  laser?: LaserItem[];
  content?: Record<string, any>;
  stickers?: EnvelopeStickers; // wording for the envelope sticker sheet
};

// Envelope stickers: "FROM {from}" round badge with {centre} in the middle, and a line on the
// "Handle with care" strip. Same artwork every month otherwise.
export type EnvelopeStickers = { from: string; centre: string; post: string };

export type Series = {
  key: string;
  title: string;
  packs: Pack[];
};
