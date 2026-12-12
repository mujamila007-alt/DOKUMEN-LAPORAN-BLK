"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, FileText, LoaderCircle } from "lucide-react";
import { Modal } from "./ui";
import { documentTemplates } from "@/lib/templates";
import type { DocumentDTO, FolderDTO } from "@/lib/document-types";

export function NewDocumentDialog({ open, onClose, folders, initialFolderId }: {
  open: boolean;
  onClose: () => void;
  folders: FolderDTO[];
  initialFolderId?: string | null;
}) {
  const router = useRouter();
  const [templateId, setTemplateId] = useState("monthly-performance");
  const [title, setTitle] = useState("Laporan Kinerja Bulanan");
  const [titleTouched, setTitleTouched] = useState(false);
  const [folderId, setFolderId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setTemplateId("monthly-performance");
    setTitle("Laporan Kinerja Bulanan");
    setTitleTouched(false);
    setFolderId(initialFolderId ?? "");
    setError("");
    setBusy(false);
  }, [open, initialFolderId]);

  const chooseTemplate = (id: string) => {
    setTemplateId(id);
    if (!titleTouched) {
      const template = documentTemplates.find((item) => item.id === id);
      if (template) setTitle(template.title);
    }
  };

  const createDocument = async () => {
    if (!title.trim()) { setError("Judul dokumen wajib diisi."); return; }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, templateId, folderId: folderId || null }),
      });
      const data = await response.json() as { document?: DocumentDTO; error?: string };
      if (!response.ok || !data.document) throw new Error(data.error || "Dokumen gagal dibuat.");
      onClose();
      router.push(`/documents/${data.document.id}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Dokumen gagal dibuat.");
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Buat dokumen baru" description="Pilih struktur awal, lalu sesuaikan setiap bagian di editor." wide>
      <div className="px-6 py-6 sm:px-7">
        <div className="grid gap-2.5 sm:grid-cols-2">
          {documentTemplates.map((template) => (
            <button key={template.id} onClick={() => chooseTemplate(template.id)} className={`group relative flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all ${templateId === template.id ? "border-[#3157d5] bg-[#f2f5ff] shadow-[0_0_0_2px_rgba(49,87,213,0.07)]" : "border-[#e1e6df] bg-white hover:border-[#b9c4b9] hover:-translate-y-0.5"}`}>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white" style={{ backgroundColor: template.accent }}><FileText size={17} /></span>
              <span className="min-w-0 pr-4">
                <span className="block text-[13px] font-bold text-[#24332b]">{template.name}</span>
                <span className="mt-1 block text-[11px] leading-4 text-[#7a857e]">{template.description}</span>
              </span>
              {templateId === template.id && <span className="absolute right-3 top-3 grid h-4 w-4 place-items-center rounded-full bg-[#3157d5] text-white"><Check size={10} strokeWidth={3} /></span>}
            </button>
          ))}
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-[1fr_210px]">
          <label className="block">
            <span className="mb-2 block text-[11px] font-bold uppercase tracking-[0.09em] text-[#66736b]">Judul dokumen</span>
            <input autoFocus value={title} onChange={(event) => { setTitle(event.target.value); setTitleTouched(true); }} onKeyDown={(event) => { if (event.key === "Enter") createDocument(); }} className="w-full rounded-xl border border-[#dce2da] bg-white px-3.5 py-3 text-sm font-medium outline-none transition focus:border-[#3157d5] focus:ring-3 focus:ring-[#3157d5]/10" placeholder="Contoh: Laporan Evaluasi April 2026" />
          </label>
          <label className="block">
            <span className="mb-2 block text-[11px] font-bold uppercase tracking-[0.09em] text-[#66736b]">Simpan di folder</span>
            <select value={folderId} onChange={(event) => setFolderId(event.target.value)} className="w-full rounded-xl border border-[#dce2da] bg-white px-3.5 py-3 text-sm outline-none focus:border-[#3157d5]">
              <option value="">Tanpa folder</option>
              {folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}
            </select>
          </label>
        </div>
        {error && <p className="mt-4 rounded-xl bg-[#fff0ed] px-3.5 py-3 text-sm text-[#a03b30]">{error}</p>}
      </div>
      <div className="flex items-center justify-between gap-4 border-t border-[#e5e9e4] bg-white/60 px-6 py-4 sm:px-7">
        <p className="hidden text-[11px] text-[#879189] sm:block">Dokumen tersimpan otomatis saat Anda mengedit.</p>
        <button disabled={busy} onClick={createDocument} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#173f35] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#0e3028] disabled:opacity-60 sm:w-auto">
          {busy ? <LoaderCircle size={16} className="animate-spin" /> : <>Buat & buka editor <ArrowRight size={16} /></>}
        </button>
      </div>
    </Modal>
  );
}
