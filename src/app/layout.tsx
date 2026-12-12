import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Laporan BLK Meulaboh (LBM) by MUJAHIID", template: "%s · LBM" },
  description: "Laporan BLK Meulaboh (LBM) by MUJAHIID. Kelola dokumen laporan dan SK Penyelenggara.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
