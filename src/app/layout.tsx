import type { Metadata } from "next";
import "./globals.css";
import { APP_CONFIG } from "@/config/app";
import { AuthProvider } from "@/context/AuthContext";
import { StellarWalletProvider } from "@/context/StellarWalletContext";

export const metadata: Metadata = {
  title: {
    default: `${APP_CONFIG.name} - ${APP_CONFIG.tagline}`,
    template: `%s | ${APP_CONFIG.name}`,
  },
  description: APP_CONFIG.tagline,
  keywords: [
    "BantuSave",
    "Zambia",
    "village banking",
    "community savings",
    "savings group",
    "digital finance",
    "mobile money Zambia",
    "Stellar",
    "Soroban",
  ],
  authors: [{ name: "BantuSave Team" }],
  openGraph: {
    type: "website",
    locale: "en_ZM",
    url: "https://bantusave.co.zm",
    title: APP_CONFIG.name,
    description: APP_CONFIG.tagline,
    siteName: APP_CONFIG.name,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background antialiased">
        <AuthProvider>
          <StellarWalletProvider>{children}</StellarWalletProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
