import Link from 'next/link';
import type { ReactNode } from 'react';
import { one } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function HQLayout({ children }: { children: ReactNode }) {
  const counts = await one(`select (select count(*)::int from questions where status <> 'resolved') as q,
    (select count(*)::int from communications where status in ('drafted','pending_approval')) as d`).catch(() => null);
  const C = ({ n }: { n?: number }) => (n ? <span className="count">{n}</span> : null);
  return (
    <div className="shell">
      <nav className="side">
        <div className="brand">Little Letters HQ<small>Lost Explorer Society</small></div>
        <Link href="/">Today</Link>
        <Link href="/drafts">Waiting for Indy<C n={counts?.d} /></Link>
        <Link href="/questions">Needs Indy<C n={counts?.q} /></Link>
        <Link href="/runs">Print &amp; post</Link>
        <Link href="/plans?status=awaiting_details">Needs details</Link>
        <Link href="/orders">Orders</Link>
        <Link href="/customers">Customers</Link>
        <Link href="/plans">All plans</Link>
        <Link href="/packs">Pack library</Link>
        <Link href="/settings">Setup &amp; API</Link>
        <Link href="/docs">Docs</Link>
        <form method="post" action="/api/auth/logout"><button type="submit">Sign out</button></form>
      </nav>
      <main className="content">{children}</main>
    </div>
  );
}
