// Pip's cover letter for the grown-ups: one A4 page that sits on top of every main pack
// (and outside the sealed gift packet in the Christmas Pack), so a grown-up reads it before
// handing the envelope over. Copy master: project doc claude/parent-letters.md.
//
// Merge fields: {Name}, {Start month}, {Gift from}. The reading line before the questions
// follows the child's track (6–7 Parent-Partnered, 8–10 Solo Adventurer) unless a pack
// sets its own. The "Grown-up corner" always ends with the shared care lines below.

export type ParentLetter = {
  pack: string;                 // pack key, e.g. 's1-03'
  kicker: string;               // e.g. 'Chapter 3 · Antarctica'
  bandSub?: string;             // replaces the line under "For the grown-ups"
  intro: string[];
  voiceLine?: string;           // added after the intro when the child has a Pip voice message
  reading?: string;             // replaces the track-based reading line
  questionsTitle?: string;
  questions: string[];
  notes: string[];              // this month's supervision and tips (grown-up corner)
  keep?: string;                // "Keep safe:" line
  keepNoStart?: string;         // Christmas: used instead of keep when there's no Season One start month
  lost?: string;                // replaces the shared "if anything goes missing" line
  giftEnd?: string;             // last envelope of a 3-Month Gift
  closing?: string;             // a line just before the sign-off
  finale?: boolean;             // leaves out "clue tools come back later"
  activity?: string;            // a "Try this together" box after the questions
  pip?: string | null;          // Pip artwork beside the sign-off, a file in public/brand
};

// Everyday Pip (no Santa hat) for the Season One letters. Set to the file name once the
// artwork is in public/brand (e.g. 'pip.png'); until then the monthly letters show no Pip.
export const EVERYDAY_PIP: string | null = null;

export const PARENT_SHARED = {
  band: 'For the grown-ups',
  bandSub: 'Please read before you hand over the envelope',
  greeting: "Dear {Name}'s grown-ups,",
  activityTitle: 'Try this together',
  reading: {
    'parent-partnered': "This one's made for reading together. Read my letter and the Professor's journal page aloud, then let {Name} take the lead on the puzzle (and the glory). Afterwards, try these questions:",
    'solo-adventurer': "{Name} can read and solve this solo, but it's even better shared. Ask your explorer to read the Professor's journal page aloud to you, then try these questions:",
    default: "This is a lovely chance to read together. Share my letter and the Professor's journal page, let {Name} take the lead on the puzzle, then try these questions:",
  } as Record<string, string>,
  questionsTitle: 'Questions to ask this month',
  cornerTitle: 'Grown-up corner',
  care: [
    "Please be mindful that some clues need a grown-up's supervision. I'll always flag them here.",
    "We recommend keeping all of {Name}'s clue tools together in a safe place. Many of them come back later in the adventure.",
  ],
  lost: "If anything goes missing along the way, email me at pip@littlelettersclub.com.au and we'll sort out a replacement.",
  signoff: 'Paws and stamps,',
  name: 'Pip',
  title: 'Head Postbunny · Little Letters Club',
  contact: 'pip@littlelettersclub.com.au · littlelettersclub.com.au',
  giftPs: "P.S. {Name}'s adventure is a gift from {Gift from}.",
};

export const PARENT_LETTERS: ParentLetter[] = [
  {
    pack: 'christmas-2026',
    kicker: 'Christmas 2026',
    bandSub: 'Please read before Christmas morning',
    intro: [
      "Merry Christmas from Lantern Point! The sealed packet is for {Name} to open on Christmas morning. Inside are my letter, a page from Professor Finch's journal, a secret Christmas message, a Society Decoder to crack it with, and a personalised ornament for {Name}'s tree.",
    ],
    voiceLine: "There's a QR code on {Name}'s invitation card too. Scan it with your phone and you'll both hear a message from me.",
    reading: "On Christmas morning, read my letter and the Professor's journal page aloud together, then hand {Name} the decoder. Afterwards, try these questions:",
    questionsTitle: 'Questions for Christmas morning',
    questions: [
      'What three things does the Keeper do every Christmas Eve? What would your three be?',
      'Why do you think the Great Ledger wrote your name?',
      'If you could explore anywhere in the world, where would you go first?',
    ],
    activity: "Ask {Name} to use the decoder to write a secret message for you, or for someone else in the family. Turn Pip's paw to the P, write the message in code, then hand over the decoder and see if you can crack it!",
    notes: [
      "Little Letters is a screen-free adventure. Now and then a clue may come as a voice message from me, which will need a grown-up's help (and phone) to play.",
      "The decoder's two card wheels are joined by a small brass split pin. Please check the pin's legs are folded flat, and keep the decoder away from babies and toddlers.",
    ],
    pip: 'santa.png',
    keep: "the decoder. It cracks the first code of {Name}'s adventure, which arrives in {Start month}.",
    keepNoStart: 'the decoder. Explorers often find they need it again.',
  },
  {
    pip: EVERYDAY_PIP,
    pack: 's1-01',
    kicker: 'Chapter 1 · Lantern Point',
    intro: [
      "Welcome to the Lost Explorer Society! This first envelope is the big one: {Name}'s Explorer Passport, membership card, the Great Map chart, map piece 1 of 12, and a coded note from Professor Finch's desk.",
      "Each month I'll post what the Professor left behind, and {Name}'s answer tells me where to hop next. About two weeks later, a postcard arrives from wherever {Name} sends me.",
    ],
    questions: [
      'The Great Ledger only writes the names of curious, brave children. When have you been brave?',
      'Why did Captain Wren tear the Great Map into twelve pieces?',
      'Where do you think Professor Finch has gone? (Make a guess before you crack the code!)',
    ],
    notes: [
      "Little Letters is a screen-free adventure. Now and then a clue may come as a voice message from me, which will need a grown-up's help (and phone) to play.",
      "Every puzzle has my Hint slip folded behind it. Let {Name} have a good go first, and only peek together if you're stuck.",
    ],
    keep: "the Passport, the Great Map chart, map piece 1 and the Codebreaker bookmark. They're used all year.",
  },
  {
    pip: EVERYDAY_PIP,
    pack: 's1-02',
    kicker: 'Chapter 2 · Coober Pedy',
    intro: [
      "{Name} was right: the code said Coober Pedy! I followed the Professor's trail down an old opal mine, and found Chapter 2, a tunnel-grid puzzle, map piece 2 and something sparkly.",
    ],
    questions: [
      'Why do so many people in Coober Pedy live underground?',
      'Would you like to live in an underground house? What would be the best and worst part?',
      'What do you think made the flap-flap-flap noise in the tunnel?',
    ],
    notes: [
      'Grid tip: a ruler or a strip of paper helps line up the rows and columns.',
    ],
    keep: 'map piece 2. It sits next to piece 1 on the Great Map.',
  },
  {
    pip: EVERYDAY_PIP,
    pack: 's1-03',
    kicker: 'Chapter 3 · Antarctica',
    intro: [
      'Brrr! {Name} sent me to Antarctica, and my whiskers still haven\'t thawed. This month: Chapter 3, a message in Morse code, a wallet-size Morse code card to crack it with, and map piece 3.',
    ],
    questions: [
      'How did the old explorers send messages home from the ice?',
      'The explorers in the hut were cold and scared, but they kept going. When have you kept going at something hard?',
      'Who do you think left the bird footprints outside the hut?',
    ],
    notes: [
      'Try tapping Morse messages to each other at the dinner table: a short tap for a dot, a long tap for a dash.',
    ],
    keep: 'the Morse code card (it tucks inside the Passport) and map piece 3.',
    giftEnd: "This is the last envelope in {Name}'s 3-Month Gift. If {Name} would like to keep following the Professor's trail, email me and I'll explain how.",
  },
  {
    pip: EVERYDAY_PIP,
    pack: 's1-04',
    kicker: 'Chapter 4 · The Amazon',
    intro: [
      "The Morse code was right, and I'm now very soggy in the Amazon. This month: Chapter 4, a rainforest animal card (two of the animals are tricksters!), a seed-paper card to plant, and map piece 4.",
    ],
    questions: [
      'Mateo says the forest only shows itself to patient people. What do you notice when you sit really still outside?',
      'Which rainforest animal would you most like to see, and why?',
      "Why do you think the magpie took the Professor's compass?",
    ],
    notes: [
      'Planting the seed-paper card is a lovely job to share. Wear gloves and wash hands after handling potting mix, and remember the seeds are for planting, not eating.',
    ],
    keep: 'map piece 4.',
  },
  {
    pip: EVERYDAY_PIP,
    pack: 's1-05',
    kicker: 'Chapter 5 · Egypt',
    intro: [
      "The animals spelled Egypt. Well done, {Name}! This month: Chapter 5, a hieroglyph message with an alphabet to crack it, a papyrus-style sheet for {Name}'s own name, and map piece 5.",
    ],
    questions: [
      'Why were scribes so important in ancient Egypt?',
      'How do you think people built the pyramids without cranes or trucks?',
      "Pip hasn't seen the magpie for a whole week. Is that good news or bad news?",
    ],
    notes: [
      'Hieroglyphs make brilliant secret notes. Try leaving each other messages around the house this month.',
    ],
    keep: 'the hieroglyph alphabet and map piece 5.',
  },
  {
    pip: EVERYDAY_PIP,
    pack: 's1-06',
    kicker: 'Chapter 6 · The Himalayas',
    intro: [
      "A heads-up before you hand this one over: there's no map piece in this envelope, and that's on purpose. A cheeky magpie snatched piece 6 right out of my paws! (It isn't lost forever, but please don't tell {Name}.)",
      "Also inside: Chapter 6, a mountain maze, the magpie's note, a feather and a WANTED poster.",
    ],
    questions: [
      'How do you think Pip felt when the magpie took the map piece? How would you feel?',
      "Read the magpie's note again. Is it really rude? What might it mean?",
      "Magpies can remember people's faces. What other clever animals do you know?",
    ],
    notes: [
      "Some explorers feel cross or sad when the piece goes missing. That's okay, and it's a great chance to talk about not giving up.",
      'The feather is a small craft feather, so please keep it away from babies and toddlers.',
    ],
    keep: "the magpie's note. It matters later.",
  },
  {
    pip: EVERYDAY_PIP,
    pack: 's1-07',
    kicker: 'Chapter 7 · Kyoto, Japan',
    intro: [
      '{Name} found the safe path, even after that magpie! This month: Chapter 7, a picture that hides a word when you fold it, origami paper with paper-crane instructions, and map piece 7.',
    ],
    questions: [
      "Mrs Sato's family kept a paper crane safe for generations. What's something special your family keeps?",
      'What do you think N.A.T. stands for?',
      'If you folded a paper crane and made a wish, what would you wish for?',
    ],
    notes: [
      "Cranes are fiddly the first time. Fold one alongside {Name}: it's more fun when you both get stuck on the same step.",
    ],
    keep: 'the postcard from Iceland, arriving in about two weeks. It hides a message that can only be read next month.',
  },
  {
    pip: EVERYDAY_PIP,
    pack: 's1-08',
    kicker: 'Chapter 8 · Iceland',
    intro: [
      "The hidden word was Iceland! This month half of the Professor's journal page looks blank… until {Name} shines the new invisible-ink pen on it. Also inside: map piece 8. Have the Iceland postcard handy too.",
    ],
    questions: [
      'How can Iceland have volcanoes and glaciers at the same time?',
      'The Professor says the most important words are sometimes the ones you can\'t see. What do you think he means?',
      'The magpie gave back the compass. Have you changed your mind about the magpie?',
    ],
    notes: [
      "The pen's light runs on small batteries, and batteries like these are very dangerous if swallowed. Please keep the pen away from little ones and make sure the battery cover stays closed.",
      "The light works best in a dark room. Never shine it into anyone's eyes, and keep the invisible ink on paper, not skin.",
    ],
    keep: "the pen. It's needed right up to the final chapter.",
  },
  {
    pip: EVERYDAY_PIP,
    pack: 's1-09',
    kicker: 'Chapter 9 · The Serengeti',
    intro: [
      "{Name} read the invisible ink, and I've been out on the plains of the Serengeti. This month: Chapter 9, an animal-track trail card that doubles as a Junior Ranger card, and map piece 9. Keep the purple light handy for the bottom of my letter!",
    ],
    questions: [
      'Neema says every animal leaves a story in the dust. What story could your footprints tell?',
      'Why do so many wildebeest travel across the Serengeti every year?',
      'Why do you think the magpie is helping now?',
    ],
    notes: [
      'The track card is perfect for a tracking walk in the backyard, park or beach. Look but don\'t touch: leave nests, droppings and wild animals alone, and wash hands afterwards.',
    ],
    keep: 'the purple light, the Great Map and every map piece so far.',
  },
  {
    pip: EVERYDAY_PIP,
    pack: 's1-10',
    kicker: 'Chapter 10 · Nazca, Peru',
    intro: [
      'Big news: there are TWO map pieces in this envelope, because piece 6 has finally come home! There\'s also a letter from someone surprising, Chapter 10, a Nazca desert puzzle and a sheet of see-through tracing paper.',
    ],
    questions: [
      'Why do you think Swoop took piece 6? Was it fair?',
      'The Nazca Lines can only be seen properly from the sky. Why do you think people made pictures that big?',
      'Swoop says you are a true explorer. What makes someone a true explorer?',
    ],
    notes: [
      'A soft pencil works best on the tracing paper.',
    ],
    keep: "the tracing paper. Store it flat with the Great Map: it's essential for the final chapter, along with the purple light.",
  },
  {
    pip: EVERYDAY_PIP,
    pack: 's1-11',
    kicker: 'Chapter 11 · The Gobi Desert',
    intro: [
      'Eleven map pieces down, one to go! This month: Chapter 11, a scratch-off fossil dig and map piece 11.',
      "A gentle heads-up: this chapter ends on our biggest cliffhanger, and the Professor sounds worried. Everything turns out well, so feel free to reassure a worried explorer. (You didn't hear it from me.)",
    ],
    questions: [
      'Why do you think the Professor set sail without the last map piece?',
      'What would you have done if you were the Professor?',
      'Explorers found dinosaur eggs in the Gobi. If you found a fossil, what would you hope it was?',
    ],
    notes: [
      'The fossil card is scratched with a coin. Coins are a choking risk for little ones, so pop it back in your purse afterwards.',
    ],
    keep: 'everything! Next month needs the Great Map, all eleven map pieces, the tracing paper from Chapter 10 and the purple light from Chapter 8, so please check you have them all now.',
    lost: "If anything is missing, email me at pip@littlelettersclub.com.au straight away and we'll replace it in time for the finale.",
  },
  {
    pip: EVERYDAY_PIP,
    pack: 's1-12',
    kicker: 'Chapter 12 · The Finale',
    intro: [
      'This is it: the final chapter! Inside are map piece 12, a “Light the Way” card, a sealed letter from Professor Finch, a Full Explorer certificate and an iron-on Society patch.',
      'Before you hand it over, find the Great Map, the tracing paper from Chapter 10 and the purple light from Chapter 8. The finale needs a dark room, so pick an evening when you can be there.',
    ],
    reading: 'Read my letter together, follow the card step by step, and save the sealed letter for last. Afterwards, try these questions:',
    questions: [
      'What was your favourite place on the whole trail, and why?',
      'Which puzzle was the hardest? How did you work it out?',
      'What do you think the treasure of Wren\'s Isle could be?',
    ],
    notes: [
      'The finale happens with the lights off, so please stay close.',
      'Ironing on the patch is a grown-up job (or sew it on, if you prefer).',
      'Help {Name} hold off opening the sealed letter until the map is complete. Swoop is very strict about this.',
    ],
    lost: 'Missing a map piece or the purple light? Email me at pip@littlelettersclub.com.au and we’ll help you finish the map.',
    finale: true,
    closing: 'Thank you for sharing this adventure with {Name}. The Lantern is shining brighter because of you both.',
  },
];

export function getParentLetter(packKey: string): ParentLetter | undefined {
  return PARENT_LETTERS.find((l) => l.pack === packKey);
}
