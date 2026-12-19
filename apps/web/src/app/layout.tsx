import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = { title: "Reaksi Corp", icons: "/logo.png" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={geistSans.variable}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
