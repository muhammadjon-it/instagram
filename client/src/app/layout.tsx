import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = { title: 'Instagram' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tg">
      <body>{children}</body>
    </html>
  );
}
