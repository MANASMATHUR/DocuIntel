import type { Metadata } from 'next'
import { AppProviders } from '@/components/providers/app-providers'
import './globals.css'

export const metadata: Metadata = {
  title: {
    default: 'DocuIntel — AI Contract Analysis',
    template: '%s | DocuIntel',
  },
  description: 'AI-powered contract analysis, risk assessment, redline generation, and legal workflow automation. Google & Apple sign-in, Stripe billing, MongoDB persistence.',
  keywords: ['contract analysis', 'legal AI', 'risk assessment', 'redline', 'DocuIntel', 'Next.js', 'OpenAI'],
  authors: [{ name: 'DocuIntel' }],
  openGraph: {
    title: 'DocuIntel — AI Contract Analysis Platform',
    description: 'Upload contracts, get clause-by-clause risk scores, redlines, and branded reports in under a minute.',
    type: 'website',
    locale: 'en_US',
    siteName: 'DocuIntel',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DocuIntel — AI Contract Analysis',
    description: 'Production-grade legal AI SaaS with OAuth, Stripe, and MongoDB.',
  },
  robots: { index: true, follow: true },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="scroll-smooth">
      <body className="antialiased font-sans">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  )
}
