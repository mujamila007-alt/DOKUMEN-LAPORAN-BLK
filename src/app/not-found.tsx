import Link from "next/link";
import { ArrowLeft, FileQuestion } from "lucide-react";
import { Brand } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="grid min-h-[calc(100vh-44px)] place-items-center bg-[#f5f6f2] p-6">
      <div className="w-full max-w-lg text-center">
        <div className="flex justify-center"><Brand /></div>
        <div className="mt-10 rounded-[28px] border border-[#e0e5dd] bg-white px-7 py-12 shadow-[0_20px_60px_rgba(24,42,32,0.07)]">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-[#edf1ff] text-[#3157d5]"><FileQuestion size={29} /></span>
          <p className="mt-6 text-[10px] font-bold uppercase tracking-[0.16em] text-[#8a958d]">404 · Dokumen tidak ditemukan</p>
          <h1 className="mt-3 font-serif text-3xl font-bold tracking-[-0.035em] text-[#203026]">Halaman yang Anda cari tidak tersedia di LBM.</h1>
          <p className="mx-auto mt-4 max-w-sm text-sm leading-6 text-[#78857b]">Dokumen mungkin telah dihapus atau tautannya tidak lengkap. Kembali ke pustaka untuk menemukan laporan lain.</p>
          <Link href="/" className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#173f35] px-5 py-3 text-xs font-bold text-white transition hover:bg-[#0e3028]"><ArrowLeft size={15} /> Kembali ke pustaka</Link>
        </div>
      </div>
    </main>
  );
}
