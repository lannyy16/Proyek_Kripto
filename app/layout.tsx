import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import "./globals.css";

export const metadata: Metadata = { title: "Aplikasi Tanda Tangan Digital Dokumen (SHA-256 + ECDSA)" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-slate-950 text-slate-100 [color-scheme:dark]">
        <Navbar />
        <main className="mx-auto max-w-5xl space-y-5 p-4">{children}</main>
      </body>
    </html>
  );
}
