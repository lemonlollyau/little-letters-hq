import type { Pack, Series } from './types';

// Season One: The Lost Explorer Society. 12 chapters, one a month, counted from each child's
// own start date. Each month is a main pack, then a postcard about 14 days later.
// Source: "Season One: The Lost Explorer Society — Letters & Inclusions" (Claude Doc, 18 Nov 2026).
//
// To build the next month: copy Month 1's shape into that month's entry below, paste the copy
// from the Season One doc into `content`, set ready: true, and check the preview in HQ > Packs.

const MONTHS: { n: number; place: string; title: string; answer: string; extra: string }[] = [
  { n: 1, place: 'Lantern Point', title: 'The Name in the Ledger', answer: 'COOBER PEDY', extra: 'Explorer Passport, membership card, Great Map chart, Society sticker' },
  { n: 2, place: 'Coober Pedy', title: 'Deep Underground', answer: 'ANTARCTICA', extra: 'Holographic "opal" sticker' },
  { n: 3, place: 'Antarctica', title: 'The Message in the Ice', answer: 'AMAZON', extra: 'Wallet-size Morse code card' },
  { n: 4, place: 'The Amazon', title: 'Eyes in the Rainforest', answer: 'EGYPT', extra: 'Plantable seed-paper card' },
  { n: 5, place: 'Egypt', title: "The Scribe's Secret", answer: 'EVEREST', extra: 'Papyrus-style sheet and hieroglyph alphabet' },
  { n: 6, place: 'The Himalayas', title: 'Swoop!', answer: 'JAPAN', extra: "Swoop's feather, Swoop's note, WANTED poster" },
  { n: 7, place: 'Kyoto, Japan', title: 'The Folded Secret', answer: 'ICELAND', extra: 'Origami paper and crane instructions' },
  { n: 8, place: 'Iceland', title: 'Invisible Ink', answer: 'SERENGETI', extra: 'UV invisible-ink pen with light' },
  { n: 9, place: 'The Serengeti', title: 'Tracks in the Grass', answer: 'PERU', extra: 'Animal-track ranger card' },
  { n: 10, place: 'Nazca, Peru', title: 'Seeing From Above', answer: 'GOBI', extra: "Tracing-paper overlay, Swoop's letter" },
  { n: 11, place: 'The Gobi Desert', title: 'The Last Clue', answer: 'LANTERN', extra: 'Scratch-off fossil card' },
  { n: 12, place: "Lantern Point, then Wren's Isle", title: 'Light the Way', answer: "WREN'S ISLE", extra: "Finch's sealed letter, certificate, embroidered patch" },
];

const POSTCARD_FROM = ['Coober Pedy', 'Antarctica', 'the Amazon', 'Egypt', 'the Himalayas', 'Japan', 'Iceland', 'the Serengeti', 'Nazca, Peru', 'the Gobi Desert', 'Lantern Point', 'Lantern Point (Season Two teaser)'];

const pad = (n: number) => String(n).padStart(2, '0');

// Pip's cover letter for the grown-ups (copy in parent-letters.ts). Goes on top of every main pack.
const PARENT_LETTER = { key: 'parent-letter' as const, title: "Pip's letter for the grown-ups (cover letter)", paper: 'A4, 80–100 gsm (plain paper keeps the pack light)', personalised: true, howTo: 'One per child. Lay it on top of everything in the mailer, printed side up, so a grown-up reads it first.' };
const PARENT_PICK = { item: "Pip's letter for the grown-ups, on top of everything" };

// Decorative envelope stickers (3 envelopes per A4 sticker sheet). See renderItem › envelope-stickers.
const STICKERS = { key: 'envelope-stickers' as const, title: 'Envelope stickers, front and back (3 envelopes per A4)', paper: 'A4 full-sheet sticker paper (matt or gloss)', personalised: true, howTo: 'One set per envelope, in run order; the Top Secret seal carries the child\'s name. Circles fit 1", 1.5" and 2" circle punches; cut rectangles on the dashed lines. Front: banner, badge and paw on the left half, clear of the stamp corner and the address. Back: seal, Society stamp and Handle with care strip.' };
const STICKER_PICK = { item: 'Envelope stickers: banner, badge and paw on the front; Top Secret seal, Society stamp and Handle with care on the back' };
const STICKER_FROM = ['Lantern Point', 'Coober Pedy', 'Antarctica', 'The Amazon', 'Egypt', 'The Himalayas', 'Kyoto, Japan', 'Iceland', 'The Serengeti', 'Nazca, Peru', 'The Gobi', 'Lantern Point'];
const stickersFor = (n: number) => ({ from: STICKER_FROM[n - 1], centre: `Chapter ${n}`, post: "Explorer's post inside · Please don't bend" });

// Passport stamp stickers, map pieces and their print items. One stamp per month (doc: print
// them as single stickers so they arrive month by month). Inks vary so each page looks different.
const STAMPS: { place: string; skill: string; icon: string; ink: string }[] = [
  { place: 'Lantern Point', skill: 'Codebreaker', icon: 'lighthouse', ink: '#8c3b2f' },
  { place: 'Coober Pedy', skill: 'Map Reader', icon: 'mine', ink: '#a0522d' },
  { place: 'Antarctica', skill: 'Signaller', icon: 'penguin', ink: '#2f4f7a' },
  { place: 'The Amazon', skill: 'Nature Spotter', icon: 'tree', ink: '#4f6b3a' },
  { place: 'Egypt', skill: 'Scribe', icon: 'pyramids', ink: '#9a6a22' },
  { place: 'The Himalayas', skill: 'Pathfinder', icon: 'peaks', ink: '#4b5a6b' },
  { place: 'Japan', skill: 'Paper Folder', icon: 'crane', ink: '#9b3348' },
  { place: 'Iceland', skill: 'Secret Writer', icon: 'volcano', ink: '#3f6b6e' },
  { place: 'The Serengeti', skill: 'Tracker', icon: 'giraffe', ink: '#6b6a2e' },
  { place: 'Nazca', skill: 'Sky Watcher', icon: 'hummingbird', ink: '#6d4a6b' },
  { place: 'The Gobi', skill: 'Fossil Hunter', icon: 'camel', ink: '#6b4a2f' },
  { place: "Wren's Isle", skill: 'Full Explorer', icon: 'compass', ink: '#9a7a2e' },
];
const stampFor = (n: number) => ({ ...STAMPS[n - 1], chapter: `Chapter ${n}` });
const PIECES_BY_MONTH: number[][] = [[1], [2], [3], [4], [5], [], [7], [8], [9], [6, 10], [11], [12]];
const MAP_PIECES = (n: number) => ({ key: 'map-pieces' as const, title: `Map piece ${PIECES_BY_MONTH[n - 1].join(' and ')} (4 per A4)`, paper: 'A4 card, 300 gsm, landscape', personalised: false, howTo: 'Cut on the crop marks (each piece has 1 mm of bleed). The small number in the corner matches its space on the Great Map.' });
const MONTH_STICKERS = (n: number) => ({ key: 'month-stickers' as const, title: `Stickers: ${STAMPS[n - 1].place} passport stamp + Lost Explorer Society (6 children per A4)`, paper: 'A4 full-sheet sticker paper', personalised: false, howTo: 'Punch with a 2" circle punch, or cut on the dashed circles. One stamp and one Society sticker per child.' });

const MAIN_LABELS = [
  { key: 'address-labels' as const, title: 'Postal labels for the C4 mailer (14 per A4, 99.1 × 38.1 mm)', paper: 'A4 label sheet, 14 per sheet', personalised: true },
  { key: 'return-labels' as const, title: 'Return address labels', paper: 'A4 label sheet', personalised: false },
];

const month1: Pack = {
  key: 's1-01',
  series: 'season-1',
  seq: 1,
  kind: 'main',
  title: 'Season One · Month 1 · Lantern Point',
  emailTitle: 'Chapter 1: The Name in the Ledger',
  ready: true,
  notify: true,
  envelope: 'C4 mailer, wax seal. Welcome pack, the heaviest of the year: weigh it and keep it at or under 125 g.',
  postage: 'Large letter up to 125 g: $3.70 (125–250 g: $5.55)',
  items: [
    PARENT_LETTER,
    { key: 'letter', title: "Pip's welcome letter", paper: 'A4, 120–160 gsm', personalised: true },
    { key: 'chapter', title: "Chapter 1: Finch's journal page", paper: 'A4, 120–160 gsm', personalised: false },
    { key: 'puzzle', title: "Puzzle: Finch's desk note, with Pip's Hint slip (2 per A4)", paper: 'A4 landscape, 120 gsm', personalised: false, howTo: 'Cut down the middle. Fold the hint strip behind the sheet.' },
    { key: 'passport-cover', title: 'Explorer Passport cover, sheet 1 of 6 (2 per A4, print both sides)', paper: 'A4 card, 200–250 gsm', personalised: true, howTo: 'Print both sides, flipping on the long edge. Outside: the textured front and back covers (with the child\'s name and Explorer No.). Inside: Explorer Information and the Explorer\'s Oath. Cut on the crop marks to 7 × 4.5 in.' },
    { key: 'passport-pages', title: 'Explorer Passport inside pages, sheets 2–6 (2 per A4, print both sides)', paper: 'A4, 100–120 gsm', personalised: true, howTo: 'Print both sides, flipping on the long edge. Each sheet is labelled with the child\'s name and its number. Cut on the crop marks, nest sheets 2–6 in order inside that child\'s cover, fold on the dotted marks and staple twice on the spine (a long-reach stapler helps).' },
    { key: 'home-stickers', title: 'Home sticker for the passport (12 per A4)', paper: 'A4 full-sheet sticker paper', personalised: true, howTo: 'One per child, in run order: their street and suburb (house numbers left off). Punch with a 2" circle punch or cut on the dashed circle. Goes in loose for the Home page.' },
    { key: 'great-map-chart', title: 'Great Map chart (A3, folded to A4)', paper: 'A3, 120–160 gsm (or a print shop)', personalised: true, howTo: 'One per child. Print at 100% on A3, then fold in half on the small marks at the top and bottom. If you only have an A4 printer, save it as a PDF and have it printed at A3.' },
    MAP_PIECES(1),
    MONTH_STICKERS(1),
    STICKERS,
    { key: 'founding-badge', title: 'Founding Explorer badge (58 mm button badge, 12 per A4)', paper: 'A4, 90–120 gsm paper for the badge maker', personalised: true, onlyFor: ['annual-explorer', 'annual-gift'], howTo: 'Annual Explorer and Annual Gift members get one. Each circle is the 58 mm badge face with bleed to 62 mm: cut on the dashed 62 mm circle and press. Keep the words inside the inner gold ring, which stays flat on the badge.' },
    ...MAIN_LABELS,
  ],
  laser: [
    { key: 'membership-card', title: 'Wooden membership card with each name and Explorer No. (xTool, 2–3 mm basswood)', note: 'One per child, 85 × 54 mm, laid out on a 300 × 300 mm sheet in run order. Black = engrave, red = cut. Engrave first, then cut.' },
    { key: 'codebreaker', title: 'Wooden Codebreaker bookmark (xTool, 2 mm basswood)', note: 'Same for every child: A–Z with 1–26, 46 × 165 mm, 6 per 300 × 300 mm sheet. Black = engrave, red = cut (outline and ribbon hole).' },
  ],
  pick: [
    { item: 'Explorer Passport (3.5 × 4.5 in booklet, 24 pages): cover outside, sheets 2–6 nested, stapled on the spine' },
    { item: 'Home sticker (loose, for the Home page in the passport)' },
    { item: 'Great Map chart (A3 folded to A4)' },
    { item: 'Map piece 1 (top left: coastline, Lantern Point, compass rose)' },
    { item: 'Lantern Point passport stamp sticker' },
    { item: 'Lost Explorer Society sticker' },
    { item: 'Wooden membership card (from the laser sheet)' },
    { item: 'Wooden Codebreaker bookmark (from the laser sheet)' },
    { item: 'Founding Explorer badge (58 mm button badge, printed in HQ)', onlyFor: ['annual-explorer', 'annual-gift'], note: 'Annual Explorer and Annual Gift members. Not 3-Month Gift or Monthly for now.' },
    { item: 'Wax seal on the C4 mailer' },
    PARENT_PICK,
    STICKER_PICK,
  ],
  stickers: stickersFor(1),
  content: {
    letter: [
      'Dear {Name},',
      'My name is Pip. I am a Postbunny, which means I carry the post for the Lost Explorer Society. I have very fast feet and very good ears.',
      'Last Tuesday, something strange happened. A new name appeared in the Society\'s Great Ledger, written in shiny ink that nobody poured.',
      'It was your name, {Name}.',
      'The Ledger only writes the names of children who are curious, brave and good at noticing things. That means you are now Explorer No. {Explorer No.} of the Lost Explorer Society. Congratulations! (I did a happy hop.)',
      'But I need your help. Our Keeper, Professor Theodore Finch, has disappeared. His study at Lantern Point is empty. His tea was still warm.',
      "I found a page from his journal and a strange note on his desk. They are both in this envelope. I can't read the note, because it's in code. Can you crack it? When you know the answer, write it in the Mission Log at the back of your Passport. That will tell me where to hop next.",
    ],
    signoff: 'Paws and stamps, Pip',
    ps: 'P.S. Keep your map piece safe. There are 12 of them, and Professor Finch needs every one.',
    chapterTitle: 'Chapter 1',
    chapterPlace: 'Lantern Point Lighthouse. A windy night.',
    chapter: [
      'The lamp at the top of the lighthouse is getting dimmer. I have polished it. I have trimmed the wick. I have even sung to it. (Pip says my singing would dim anything.) Nothing works.',
      'The old stories say the Lantern burns as long as there are explorers in the world. Tonight it is barely a glow. I fear the Society is fading.',
      "More than 150 years ago, our founder, Captain Amelia Wren, drew the Great Map. It showed the way to Wren's Isle, the island where the Society kept its greatest treasure. But Captain Wren worried the map might fall into careless hands. So she tore it into twelve pieces and hid them all around the world, each one guarded by a puzzle.",
      '"Only a true explorer will find them all," she wrote. "And a true explorer never gives up."',
      'No one has ever found all twelve. I have decided to try.',
      "This afternoon I found the first piece, tucked inside the lighthouse's oldest logbook. It shows a rocky coastline and a tiny lighthouse, in Captain Wren's own hand. My hands shook so much that I spilt my tea.",
      "Tomorrow I leave to find the second piece. I will write everything in this journal, and leave a page wherever I go, with a clue to where I went next. I will leave each map piece behind with my pages. A map is safest when it isn't all in one pocket.",
      'If something goes wrong, and I do not come back, the Great Ledger will choose someone to follow my trail. I checked it this morning. There is a new name in it, still shiny.',
      'So, to the new explorer: hello. I am very glad it is you.',
      "My first clue is below, in the simplest code I know, because every explorer has to start somewhere. Crack it, and you'll know where I have gone.",
      'Be brave. Look closely. And bring a hat. It will be hot where I am going.',
    ],
    chapterSign: '— T. Finch',
    puzzle: {
      title: "Finch's Desk Note",
      sub: 'Found on the Professor\'s desk at Lantern Point',
      intro: 'Each number stands for a letter. Use your Codebreaker bookmark to swap every number for its letter, then write the answer in the Mission Log at the back of your Passport.',
      words: [[3, 15, 15, 2, 5, 18], [16, 5, 4, 25]],
      answer: 'COOBER PEDY',
      bonusTitle: 'Big Explorer Bonus',
      bonus: 'Write your own name in numbers. Then write a secret message in numbers for someone at home. Can they crack it?',
      hintTitle: "Pip's Hint: only peek if you're stuck!",
      hint: 'Each number is a letter. 1 is A, 2 is B. The first word starts with C!',
    },
    membershipCard: { top: 'Lost Explorer Society', line: 'Explorer {Name}', no: 'No. {Explorer No.}', foot: 'Lantern Point · Est. 1872' },
    mapPieces: PIECES_BY_MONTH[0],
    stamp: stampFor(1),
    passport: {
      heading: 'Explorer Passport',
      oath: 'I promise to be curious, to look closely, to be kind to every creature, and never, ever to give up.',
    },
  },
};

const postcard1: Pack = {
  key: 's1-01-postcard',
  series: 'season-1',
  seq: 1,
  kind: 'postcard',
  title: 'Season One · Postcard 1 · from Coober Pedy',
  ready: true,
  notify: false,
  envelope: 'No envelope: address on the back, stamp top right',
  postage: 'Small letter: $1.85 stamp',
  items: [
    { key: 'postcards', title: 'Postcard 1 from Coober Pedy (4 per A4, double-sided, A6)', paper: 'A4 card, 300 gsm, landscape', personalised: true, howTo: 'Print double-sided, flip on the short edge (test one sheet on plain paper first). Each back carries that child\'s message and address. Add a $1.85 stamp.' },
  ],
  pick: [{ item: '$1.85 small-letter stamp' }],
  content: {
    frontKicker: 'Greetings from',
    frontPlace: 'Coober Pedy',
    frontSub: 'South Australia · Opal capital of the world',
    artNote: 'Planned art: Pip in a miner\'s helmet with a head torch, at a doorway dug into a red hillside, with opal sparkles. Until that art exists the front is typographic.',
    lines: [
      'Dear {Name},',
      "You cracked it! I'm in COOBER PEDY, in the desert of South Australia. It's so hot here that lots of people live UNDERGROUND, in homes dug into the hills. There are even underground churches! I've borrowed a helmet with a light on it. Now to find the Professor's next page…",
    ],
    signoff: 'Paws and stamps, Pip',
    funFact: 'Coober Pedy is known as the opal capital of the world.',
    miniPuzzle: 'Unscramble the gem: L P O A',
  },
};

function placeholderMain(m: (typeof MONTHS)[number]): Pack {
  return {
    key: `s1-${pad(m.n)}`,
    series: 'season-1',
    seq: m.n,
    kind: 'main',
    title: `Season One · Month ${m.n} · ${m.place}`,
    emailTitle: `Chapter ${m.n}: ${m.title}`,
    ready: false,
    notify: true,
    envelope: 'C4 mailer, wax seal',
    postage: 'Large letter up to 125 g: $3.70',
    items: [
      PARENT_LETTER,
      STICKERS,
      { key: 'letter', title: "Pip's letter", paper: 'A4', personalised: true },
      { key: 'chapter', title: `Chapter ${m.n}: Finch's journal page`, paper: 'A4', personalised: false },
      ...(PIECES_BY_MONTH[m.n - 1].length ? [MAP_PIECES(m.n)] : []),
      MONTH_STICKERS(m.n),
      ...MAIN_LABELS,
    ],
    pick: [
      { item: `Map piece ${m.n === 6 ? '(none: Swoop steals piece 6)' : m.n === 10 ? '6 and 10' : m.n}` },
      { item: `${m.place} passport stamp sticker` },
      { item: m.extra },
      { item: "Pip's Hint slip" },
      { item: 'Wax seal' },
      PARENT_PICK,
      STICKER_PICK,
    ],
    stickers: stickersFor(m.n),
    content: { place: m.place, chapterTitle: m.title, answer: m.answer, mapPieces: PIECES_BY_MONTH[m.n - 1], stamp: stampFor(m.n) },
  };
}

function placeholderPostcard(n: number): Pack {
  return {
    key: `s1-${pad(n)}-postcard`,
    series: 'season-1',
    seq: n,
    kind: 'postcard',
    title: `Season One · Postcard ${n} · from ${POSTCARD_FROM[n - 1]}`,
    ready: false,
    notify: false,
    envelope: 'No envelope',
    postage: 'Small letter: $1.85',
    items: [{ key: 'postcards', title: `Postcard ${n}`, paper: 'A4 card, 300 gsm', personalised: true }],
    pick: [{ item: '$1.85 small-letter stamp' }],
  };
}

export const season1: Series = {
  key: 'season-1',
  title: 'Season One · The Lost Explorer Society',
  packs: MONTHS.flatMap((m) =>
    m.n === 1 ? [month1, postcard1] : [placeholderMain(m), placeholderPostcard(m.n)],
  ),
};
