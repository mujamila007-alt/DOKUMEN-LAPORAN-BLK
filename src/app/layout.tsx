import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Lembar — Ruang Laporan Digital", template: "%s · Lembar" },
  description: "Simpan, susun, edit, dan kelola versi dokumen laporan dalam satu ruang kerja digital.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
