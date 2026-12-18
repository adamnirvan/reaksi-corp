import type { Metadata } from "next";
import { Fraunces, Public_Sans } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const display = Fraunces({ subsets: ["latin"], variable: "--nf-display" });
const body = Public_Sans({ subsets: ["latin"], variable: "--nf-body" });

export const metadata: Metadata = {
  title: "Reaksi Corp",
  description: "Sistem pemantauan arus kas dan biaya harian proyek landscape",
  icons: "/logo.png",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${display.variable} ${body.variable}`}
    >
      <body className="font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
