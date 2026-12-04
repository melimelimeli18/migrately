import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { TopNav } from "@/components/client";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Migrately",
  description: "Decide on working abroad with sourced data: outlook, pay vs cost of living, skill gap and opportunities.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
      <body className="min-h-dvh">
        <div className="mx-auto max-w-[1440px] px-4 pt-4 pb-16 sm:px-6 sm:pt-6 lg:px-10 lg:pt-8">
          <TopNav />
          {children}
        </div>
      </body>
    </html>
  );
}
