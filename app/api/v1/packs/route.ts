import { handle } from '@/lib/http';
import { SERIES } from '@/lib/packs';
import { PRODUCT_RULES } from '@/lib/products';
export const dynamic = 'force-dynamic';
export const GET = handle(async () => ({
  series: SERIES.map((s) => ({ key: s.key, title: s.title, packs: s.packs.map(({ content, ...p }) => ({ ...p, preview_urls: p.items.map((i) => `/print/preview/${p.key}/${i.key}`) })) })),
  products: PRODUCT_RULES.map((r) => ({ ...r, match: String(r.match) })),
}));
