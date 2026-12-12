"use client";

import { useState } from "react";
import { CalendarDays, ChevronDown, FileText, Folder, PanelRightClose, Tag } from "lucide-react";
import { formatDate, type DocumentDTO, type FolderDTO } from "@/lib/document-types";

const labelClass = "mb-1.5 block text-[9px] font-bold uppercase tracking-[0.11em] text-[#879289]";
const inputClass = "w-full rounded-lg border border-[#dfe4dc] bg-white px-3 py-2.5 text-[11px] font-medium text-[#314138] outline-none transition focus:border-[#3157d5] focus:ring-2 focus:ring-[#3157d5]/10";

export function MetadataPanel({ document, folders, open, onClose, onChange }: {
  document: DocumentDTO;
  folders: FolderDTO[];
  open: boolean;
  onClose: () => void;
  onChange: (patch: Partial<DocumentDTO>) => void;
}) {
  const [tagDraft, setTagDraft] = useState({ documentId: document.id, value: document.tags.join(", ") });
  const tagInput = tagDraft.documentId === document.id ? tagDraft.value : document.tags.join(", ");

  return (
    <>
      {open && <button aria-label="Tutup properti" onClick={onClose} className="fixed inset-0 z-40 bg-[#102018]/35 backdrop-blur-[2px] xl:hidden" />}
      <aside className={`fixed inset-y-0 right-0 z-50 flex w-[310px] max-w-[90vw] flex-col border-l border-[#dfe4dc] bg-[#f8faf7] transition-transform duration-300 xl:sticky xl:top-[162px] xl:z-auto xl:h-[calc(100vh-198px)] xl:w-[296px] xl:max-w-none xl:shrink-0 xl:translate-x-0 ${open ? "translate-x-0" : "translate-x-full"}`}>
        <div className="flex h-[62px] shrink-0 items-center justify-between border-b border-[#e2e6e0] px-5">
          <div><h2 className="font-serif text-[17px] font-bold text-[#25372c]">Properti dokumen</h2><p className="mt-0.5 text-[9px] text-[#8a958d]">Metadata ikut tersimpan otomatis</p></div>
          <button onClick={onClose} aria-label="Tutup panel properti" className="grid h-8 w-8 place-items-center rounded-lg text-[#7c8980] hover:bg-[#e9ede7] xl:hidden"><PanelRightClose size={17} /></button>
        </div>
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <section>
            <div className="mb-4 flex items-center gap-2 text-[#5f7165]"><FileText size={14} /><h3 className="text-[10px] font-bold uppercase tracking-[0.1em]">Identitas laporan</h3></div>
            <div className="space-y-4">
              <label className="block"><span className={labelClass}>Nomor dokumen</span><input value={document.documentNumber} onChange={(event) => onChange({ documentNumber: event.target.value })} className={inputClass} placeholder="LAP/UNIT/2026/001" /></label>
              <label className="block"><span className={labelClass}>Status</span><span className="relative block"><select value={document.status} onChange={(event) => onChange({ status: event.target.value as DocumentDTO["status"] })} className={`${inputClass} appearance-none pr-8`}><option value="draft">Draf — masih disusun</option><option value="review">Ditinjau — menunggu pemeriksaan</option><option value="final">Final — telah disahkan</option></select><ChevronDown size={13} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#829087]" /></span></label>
              <label className="block"><span className={labelClass}>Tanggal laporan</span><span className="relative block"><input type="date" value={document.reportDate} onChange={(event) => onChange({ reportDate: event.target.value })} className={inputClass} /><CalendarDays size={13} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#829087]" /></span></label>
              <label className="block"><span className={labelClass}>Kategori</span><input list="document-categories" value={document.category} onChange={(event) => onChange({ category: event.target.value })} className={inputClass} /><datalist id="document-categories"><option value="Kinerja" /><option value="Keuangan" /><option value="Proyek" /><option value="Audit & Kepatuhan" /><option value="SDM" /><option value="Notulen" /><option value="Laporan Umum" /></datalist></label>
            </div>
          </section>
          <div className="h-px bg-[#e3e7e1]" />
          <section>
            <div className="mb-4 flex items-center gap-2 text-[#5f7165]"><Folder size={14} /><h3 className="text-[10px] font-bold uppercase tracking-[0.1em]">Kepemilikan & lokasi</h3></div>
            <div className="space-y-4">
              <label className="block"><span className={labelClass}>Penulis / penyusun</span><input value={document.author} onChange={(event) => onChange({ author: event.target.value })} className={inputClass} /></label>
              <label className="block"><span className={labelClass}>Unit kerja</span><input value={document.department} onChange={(event) => onChange({ department: event.target.value })} className={inputClass} /></label>
              <label className="block"><span className={labelClass}>Folder</span><select value={document.folderId ?? ""} onChange={(event) => onChange({ folderId: event.target.value || null })} className={inputClass}><option value="">Tanpa folder</option>{folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select></label>
            </div>
          </section>
          <div className="h-px bg-[#e3e7e1]" />
          <section>
            <div className="mb-4 flex items-center gap-2 text-[#5f7165]"><Tag size={14} /><h3 className="text-[10px] font-bold uppercase tracking-[0.1em]">Ringkasan & label</h3></div>
            <label className="block"><span className={labelClass}>Ringkasan pada pustaka</span><textarea value={document.summary} onChange={(event) => onChange({ summary: event.target.value })} rows={4} className={`${inputClass} resize-none leading-5`} placeholder="Ringkas isi dan tujuan laporan…" /></label>
            <label className="mt-4 block"><span className={labelClass}>Label (pisahkan dengan koma)</span><input value={tagInput} onChange={(event) => setTagDraft({ documentId: document.id, value: event.target.value })} onBlur={() => onChange({ tags: Array.from(new Set(tagInput.split(",").map((tag) => tag.trim().replace(/^#/, "")).filter(Boolean))).slice(0, 12) })} className={inputClass} placeholder="triwulan, kinerja, 2026" /><span className="mt-1.5 block text-[9px] leading-4 text-[#939d95]">Label memudahkan pencarian dari dasbor.</span></label>
          </section>
          <section className="rounded-xl border border-[#e0e5dd] bg-white p-3.5 text-[9px] leading-5 text-[#869189]">
            <div className="flex justify-between gap-3"><span>Dibuat</span><strong className="font-medium text-[#59685e]">{formatDate(document.createdAt)}</strong></div>
            <div className="flex justify-between gap-3"><span>Terakhir diubah</span><strong className="font-medium text-[#59685e]">{formatDate(document.updatedAt)}</strong></div>
            <div className="flex justify-between gap-3"><span>ID dokumen</span><strong className="font-mono text-[8px] font-medium text-[#59685e]">{document.id.slice(0, 8)}</strong></div>
          </section>
        </div>
      </aside>
    </>
  );
}
