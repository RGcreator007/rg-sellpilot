import './globals.css';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'RG SELLPILOT | Create • Sell • Grow', description: 'AI-powered ecommerce content and social publishing workspace.' };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><body>{children}</body></html>; }
