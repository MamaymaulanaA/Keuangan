import type { Metadata, Viewport } from 'next'
import { Ubuntu, Ubuntu_Mono } from 'next/font/google'
import './globals.css'

// Bobot yang benar-benar dipakai saja. Ubuntu tidak menyediakan 600, sehingga
// --fw-semibold di globals.css sengaja dipetakan ke 500.
const ubuntu = Ubuntu({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  variable: '--font-ubuntu',
  display: 'swap',
})

const ubuntuMono = Ubuntu_Mono({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-ubuntu-mono',
  display: 'swap',
})

export const metadata: Metadata = {
  title: {
    default: 'Kas Pemuda JL Gede',
    template: '%s · Kas Pemuda JL Gede',
  },
  description: 'Pencatatan pemasukan dan pengeluaran kas Pemuda JL Gede.',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#2563eb',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${ubuntu.variable} ${ubuntuMono.variable}`}>
      <body>{children}</body>
    </html>
  )
}
