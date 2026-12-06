import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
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
  title: "Nexus — Plan and build products",
  description:
    "Purpose-built issue tracking, cycles, roadmaps, and real-time collaboration crafted with Next.js, TypeScript, and Laravel.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`dark ${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body
        suppressHydrationWarning
        className="min-h-full flex flex-col bg-[#08090A] text-[#F7F8F8] selection:bg-[#5E6AD2]/35 selection:text-white"
      >
        {children}
      </body>
    </html>
  );
}
