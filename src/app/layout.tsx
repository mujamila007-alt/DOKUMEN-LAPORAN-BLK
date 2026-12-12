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
      <body className="flex min-h-screen flex-col bg-[#f5f6f2]">
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
        <footer className="no-print flex h-11 shrink-0 items-center justify-center border-t border-[#e3e7e0] bg-white px-4 text-center text-[10px] font-medium tracking-[0.04em] text-[#7c887f]">
          Laporan BLK Meulaboh · by MUJAHIID
        </footer>
      </body>
    </html>
  );
}
