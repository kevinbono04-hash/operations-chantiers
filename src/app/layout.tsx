import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { Fournisseurs } from "@/components/fournisseurs";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Opérations & Chantiers",
    template: "%s · Opérations & Chantiers",
  },
  description: "Pilotage interne : opérations de marchand de biens, rénovation et chantiers.",
  applicationName: "Opérations & Chantiers",
  appleWebApp: { capable: true, title: "O&C", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  robots: { index: false, follow: false },
  icons: {
    icon: [{ url: "/icons/icone.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f9fc" },
    { media: "(prefers-color-scheme: dark)", color: "#141a24" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full">
        <Fournisseurs>{children}</Fournisseurs>
      </body>
    </html>
  );
}
