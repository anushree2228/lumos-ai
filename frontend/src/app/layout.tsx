import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Missing Person Investigation Agent | Real-Data Digital Evidence System',
  description: 'Production-grade real-data digital evidence and spatiotemporal movement reconstruction platform for missing person investigations.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="bg-investigation-dark text-slate-100 min-h-screen">
        {children}
      </body>
    </html>
  );
}
