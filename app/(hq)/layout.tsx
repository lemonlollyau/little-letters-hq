import Link from 'next/link';
import type { ReactNode } from 'react';

export const dynamic = 'force-dynamic';

export default function HQLayout({ children }: { children: ReactNode }) {
  return (
    <div className="shell">
      <nav className="side">
        <div className="brand">Little Letters HQ<small>Lost Explorer Society</small></div>
        <Link href="/">Today</Link>
        <Link href="/runs">Print &amp; post</Link>
        <Link href="/plans?status=awaiting_details">Needs details</Link>
        <Link href="/orders">Orders</Link>
        <Link href="/customers">Customers</Link>
        <Link href="/plans">All plans</Link>
        <Link href="/packs">Pack library</Link>
        <Link href="/settings">Setup &amp; API</Link>
        <form method="post" action="/api/auth/logout"><button type="submit">Sign out</button></form>
      </nav>
      <main className="content">{children}</main>
    </div>
  );
}
