// How Shopify products turn into plans. Matching is on the line item title (and SKU if you
// set one), checked top to bottom, so put more specific rules first. If you add a product in
// Shopify, add a rule here. Unmatched items are saved on the order and flagged in HQ.

export type ProductKey =
  | 'annual-explorer' | 'monthly-explorer' | 'annual-gift' | 'three-month-gift'
  | 'christmas-package' | 'lantern-point-mini' | 'voice-message' | 'certificate'
  | 'reviewer-pack' | 'starter-kit';

export type ProductRule = {
  key: ProductKey;
  label: string;
  match: RegExp;
  series: 'season-1' | 'christmas-2026' | 'lantern-point' | 'digital' | 'included'; // included = part of another item, no plan of its own
  packs: number | null;     // null = not a posted series (digital) ; monthly = 1 per paid order
  gift: boolean;
  renews?: boolean;         // a later order for the same customer adds packs to the existing plan
};

export const PRODUCT_RULES: ProductRule[] = [
  // The $40 Explorer Starter Kit is added once with a new Monthly Explorer (first month $59.95,
  // then $19.95). Its contents go in that Monthly plan's Month 1 pack, so it makes no plan.
  { key: 'starter-kit', label: 'Explorer Starter Kit (with Monthly Explorer)', match: /starter kit/i, series: 'included', packs: null, gift: false },
  // Gifted Month 1 pack for reviewers (unlisted, 100% off with a GIFT- code).
  { key: 'reviewer-pack', label: 'Reviewer Pack (Season One, Month 1)', match: /reviewer pack/i, series: 'season-1', packs: 1, gift: false },
  { key: 'voice-message', label: 'Personalised Voice Message from Pip', match: /voice/i, series: 'digital', packs: null, gift: false },
  { key: 'certificate', label: 'Christmas Gift Certificate (printable)', match: /certificate/i, series: 'digital', packs: null, gift: true },
  { key: 'christmas-package', label: 'Under-the-Tree Christmas Package', match: /under.?the.?tree|christmas\s*(package|pack)|bonus explorer pack/i, series: 'christmas-2026', packs: 1, gift: true },
  { key: 'lantern-point-mini', label: 'The Lost Letter of Lantern Point (3-month mini-series)', match: /lantern point|lost letter/i, series: 'lantern-point', packs: 6, gift: false },
  { key: 'annual-gift', label: 'Annual Gift (12 months)', match: /(annual|12.?month|year).*gift|gift.*(annual|12.?month)/i, series: 'season-1', packs: 12, gift: true },
  { key: 'three-month-gift', label: '3-Month Gift', match: /(3|three).?month.*gift|gift.*(3|three).?month/i, series: 'season-1', packs: 3, gift: true },
  { key: 'annual-explorer', label: 'Annual Explorer (12 months)', match: /annual/i, series: 'season-1', packs: 12, gift: false, renews: true },
  { key: 'monthly-explorer', label: 'Monthly Explorer', match: /monthly/i, series: 'season-1', packs: 1, gift: false, renews: true },
];

export function matchProduct(title: string, sku?: string | null): ProductRule | null {
  const hay = `${title} ${sku ?? ''}`;
  return PRODUCT_RULES.find((r) => r.match.test(hay)) ?? null;
}

export function productLabel(key: string) {
  return PRODUCT_RULES.find((r) => r.key === key)?.label ?? key;
}

export function productRule(key: string) {
  return PRODUCT_RULES.find((r) => r.key === key) ?? null;
}
