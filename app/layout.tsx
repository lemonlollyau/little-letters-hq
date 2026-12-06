import './globals.css';
import type { ReactNode } from 'react';

export const metadata = { title: 'Little Letters HQ', robots: { index: false, follow: false } };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-AU">
      <body>{children}</body>
    </html>
  );
}
