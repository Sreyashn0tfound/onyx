import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SessionProvider } from "next-auth/react";
import GlobalNav from "@/app/components/GlobalNav"; // 🔥 NEW: Global Account UI
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Onyx | Protocol",
  description: "Bespoke technical gauntlet generation and FAANG placement pipeline.",
  icons: {
    icon: [
      { url: "/onyx-mark.svg", type: "image/svg+xml" },
      { url: "/onyx-icon.png", type: "image/png", sizes: "512x512" },
    ],
    shortcut: ["/onyx-icon.png"],
    apple: [{ url: "/onyx-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-black text-white`}
      >
        <SessionProvider>
          <GlobalNav />
          {children}
        </SessionProvider>
      </body>
    </html>
  );
}