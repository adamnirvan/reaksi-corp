import type { Metadata } from "next";
import { Fraunces, Public_Sans } from "next/font/google";
import "./globals.css";

const display = Fraunces({ subsets: ["latin"], variable: "--nf-display" });
const body = Public_Sans({ subsets: ["latin"], variable: "--nf-body" });

export const metadata: Metadata = { title: "Reaksi Corp", icons: "/logo.png" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${display.variable} ${body.variable}`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
