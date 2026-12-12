
import './globals.css';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import AuthGate from '../AuthGate';

export const metadata: Metadata = {
  title: 'RG SELLPILOT | Create • Sell • Grow',
  description: 'AI-powered ecommerce content and social publishing workspace.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthGate>{children}</AuthGate>
      </body>
    </html>
  );
}
