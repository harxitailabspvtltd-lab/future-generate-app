import type { Metadata, Viewport } from 'next'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'
import { PwaRegistrar } from '@/components/pwa/pwa-registrar'

export const metadata: Metadata = {
  title: {
    default: 'F.G.S School App',
    template: '%s | F.G.S',
  },
  description: 'Future Generate School (F.G.S) - Complete School Management System powered by HARXIT TECH. Manage students, teachers, attendance, fees and more.',
  applicationName: 'F.G.S',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'F.G.S',
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: '/images/logo.png', type: 'image/png' },
    ],
    apple: '/images/logo.png',
    shortcut: '/images/logo.png',
  },
  other: {
    'mobile-web-app-capable': 'yes',
    'apple-mobile-web-app-capable': 'yes',
    'apple-mobile-web-app-status-bar-style': 'default',
    'apple-mobile-web-app-title': 'F.G.S',
    'msapplication-TileColor': '#1E3A8A',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#1E3A8A',
  userScalable: false,
  viewportFit: 'cover',
}

import { RootAuthProvider } from '@/components/auth/root-auth-provider'
import { Toaster } from 'sonner'

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased app-shell">
        <RootAuthProvider>
          {children}
        </RootAuthProvider>
        <PwaRegistrar />
        <Toaster position="top-right" richColors closeButton />
        <Analytics />
      </body>
    </html>
  )
}
