"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type Dispatch, type SetStateAction } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { EditorContent, useEditor } from "@tiptap/react";
import {
  ArrowLeft, Check, ChevronDown, Cloud, CloudOff, Copy, Download, ExternalLink, FileCode2,
  FileText, Link2, LoaderCircle, Minus, MoreHorizontal, Plus, Printer, Redo2, Save,
  Share2, X,
} from "lucide-react";
import { createEditorExtensions } from "./extensions";
import { EditorToolbar, type RibbonTab } from "./toolbar";
import { MetadataPanel } from "./metadata-panel";
import { VersionsDialog } from "./versions-dialog";
import { Brand, Modal, StatusBadge, Toast, type ToastState } from "../ui";
import { getContentStats, type DocumentContent, type DocumentDTO, type FolderDTO, type VersionDTO } from "@/lib/document-types";

type SaveState = "saved" | "saving" | "unsaved" | "error";

const EDITOR_SETTINGS_EVENT = "lbm-editor-settings-change";

function subscribeEditorSettings(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EDITOR_SETTINGS_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EDITOR_SETTINGS_EVENT, onChange);
  };
}

function getStoredZoomSnapshot() {
  const saved = window.localStorage.getItem("lembar-editor-zoom");
  return saved ?? (window.innerWidth < 640 ? "65" : "100");
}

function getServerZoomSnapshot() {
  return "100";
}

function getStoredSpellCheckSnapshot() {
  return window.localStorage.getItem("lembar-editor-spellcheck") ?? "true";
}

function getServerSpellCheckSnapshot() {
  return "true";
}

function persistEditorSetting(key: string, value: string) {
  window.localStorage.setItem(key, value);
  window.dispatchEvent(new Event(EDITOR_SETTINGS_EVENT));
}

function safeFilename(title: string) {
  return title.trim().replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "dokumen-laporan";
}
function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[character] ?? character);
}

export function DocumentEditor({ initialDocument, folders, initialVersions }: {
  initialDocument: DocumentDTO;
  folders: FolderDTO[];
  initialVersions: VersionDTO[];
}) {
  const router = useRouter();
  const [metadata, setMetadata] = useState(initialDocument);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [revision, setRevision] = useState(0);
  const [, setEditorTick] = useState(0);
  const [tab, setTab] = useState<RibbonTab>("home");
  const [metadataOpen, setMetadataOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [imageOpen, setImageOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageAlt, setImageAlt] = useState("");
  const zoomSnapshot = useSyncExternalStore(subscribeEditorSettings, getStoredZoomSnapshot, getServerZoomSnapshot);
  const spellCheckSnapshot = useSyncExternalStore(subscribeEditorSettings, getStoredSpellCheckSnapshot, getServerSpellCheckSnapshot);
  const zoom = Math.min(150, Math.max(60, Number(zoomSnapshot) || 100));
  const spellCheck = spellCheckSnapshot !== "false";
  const setZoom = useCallback<Dispatch<SetStateAction<number>>>((next) => {
    const current = Math.min(150, Math.max(60, Number(getStoredZoomSnapshot()) || 100));
    const value = typeof next === "function" ? next(current) : next;
    persistEditorSetting("lembar-editor-zoom", String(value));
  }, []);
  const setSpellCheck = useCallback<Dispatch<SetStateAction<boolean>>>((next) => {
    const current = getStoredSpellCheckSnapshot() !== "false";
    const value = typeof next === "function" ? next(current) : next;
    persistEditorSetting("lembar-editor-spellcheck", String(value));
  }, []);
  const [toast, setToast] = useState<ToastState>(null);
  const metadataRef = useRef(metadata);
  const revisionRef = useRef(revision);
  const saveStateRef = useRef(saveState);
  const savePromiseRef = useRef<Promise<DocumentDTO | null> | null>(null);
  const editorRef = useRef<ReturnType<typeof useEditor>>(null);

  const notify = useCallback((message: string, type: "success" | "error" = "success") => setToast({ id: Date.now(), message, type }), []);
  useEffect(() => { metadataRef.current = metadata; }, [metadata]);
  useEffect(() => { revisionRef.current = revision; }, [revision]);
  useEffect(() => { saveStateRef.current = saveState; }, [saveState]);

  const editor = useEditor({
    extensions: createEditorExtensions(),
    content: initialDocument.content,
    immediatelyRender: false,
    editorProps: { attributes: { class: "document-editor", spellcheck: "true", "aria-label": "Isi dokumen laporan" } },
    onUpdate: () => { setSaveState("unsaved"); setRevision((value) => value + 1); },
    onTransaction: () => setEditorTick((value) => value + 1),
  });
  useEffect(() => { editorRef.current = editor; }, [editor]);

  useEffect(() => {
    editor?.setOptions({ editorProps: { attributes: { class: "document-editor", spellcheck: String(spellCheck), "aria-label": "Isi dokumen laporan" } } });
  }, [spellCheck, editor]);

  const saveDocument = useCallback((manual = false): Promise<DocumentDTO | null> => {
    if (savePromiseRef.current) return savePromiseRef.current;
    const currentEditor = editorRef.current;
    if (!currentEditor) return Promise.resolve(null);
    const startRevision = revisionRef.current;
    setSaveState("saving");
    const promise = (async () => {
      try {
        const current = metadataRef.current;
        const response = await fetch(`/api/documents/${initialDocument.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: current.title.trim() || "Laporan tanpa judul",
            documentNumber: current.documentNumber,
            summary: current.summary,
            category: current.category,
            status: current.status,
            reportDate: current.reportDate,
            author: current.author,
            department: current.department,
            folderId: current.folderId,
            tags: current.tags,
            pageSize: current.pageSize,
            orientation: current.orientation,
            content: currentEditor.getJSON(),
            activityMessage: manual ? "Dokumen disimpan manual dari editor." : undefined,
          }),
        });
        const data = await response.json() as { document?: DocumentDTO; error?: string };
        if (!response.ok || !data.document) throw new Error(data.error || "Penyimpanan gagal.");
        if (revisionRef.current === startRevision) {
          setMetadata(data.document); setSaveState("saved");
        } else {
          setMetadata((currentMetadata) => ({ ...currentMetadata, updatedAt: data.document!.updatedAt }));
          setSaveState("unsaved");
        }
        return data.document;
      } catch {
        setSaveState("error");
        return null;
      } finally {
        savePromiseRef.current = null;
        if (revisionRef.current !== startRevision) setRevision((value) => value + 1);
      }
    })();
    savePromiseRef.current = promise;
    return promise;
  }, [initialDocument.id]);

  useEffect(() => {
    if (revision === 0) return;
    const timer = window.setTimeout(() => { void saveDocument(); }, 1400);
    return () => window.clearTimeout(timer);
  }, [revision, saveDocument]);

  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (saveStateRef.current === "unsaved" || saveStateRef.current === "saving" || saveStateRef.current === "error") event.preventDefault();
    };
    const keyboard = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void saveDocument(true).then((result) => notify(result ? "Semua perubahan tersimpan." : "Perubahan gagal disimpan.", result ? "success" : "error"));
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("keydown", keyboard);
    return () => { window.removeEventListener("beforeunload", beforeUnload); window.removeEventListener("keydown", keyboard); };
  }, [saveDocument, notify]);

  const updateMetadata = (patch: Partial<DocumentDTO>) => {
    setMetadata((current) => ({ ...current, ...patch }));
    setSaveState("unsaved"); setRevision((value) => value + 1);
  };
  const manualSave = async () => {
    const result = await saveDocument(true);
    notify(result ? "Semua perubahan tersimpan." : "Perubahan gagal disimpan. Coba lagi.", result ? "success" : "error");
  };
  const goBack = async () => {
    if (saveStateRef.current !== "saved") {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const before = revisionRef.current;
        const saved = await saveDocument();
        if (!saved || revisionRef.current === before) break;
      }
    }
    router.push("/"); router.refresh();
  };

  const openLink = () => { setLinkUrl((editor?.getAttributes("link").href as string | undefined) ?? ""); setLinkOpen(true); };
  const applyLink = () => {
    if (!editor) return;
    if (!linkUrl.trim()) editor.chain().focus().unsetLink().run();
    else {
      const href = /^(https?:\/\/|mailto:|tel:)/i.test(linkUrl.trim()) ? linkUrl.trim() : `https://${linkUrl.trim()}`;
      editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    }
    setLinkOpen(false);
  };
  const uploadImage = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { notify("Pilih berkas gambar yang valid.", "error"); return; }
    if (file.size > 2 * 1024 * 1024) { notify("Ukuran gambar maksimal 2 MB.", "error"); return; }
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result === "string") setImageUrl(reader.result); };
    reader.readAsDataURL(file);
  };
  const insertImage = () => {
    if (!editor || !imageUrl.trim()) return;
    editor.chain().focus().setImage({ src: imageUrl.trim(), alt: imageAlt.trim() }).run();
    setImageOpen(false); setImageUrl(""); setImageAlt("");
  };

  const exportDocument = (format: "doc" | "html" | "txt") => {
    if (!editor) return;
    const title = metadata.title;
    const body = editor.getHTML();
    const html = `<!DOCTYPE html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>body{font-family:Arial,sans-serif;font-size:11pt;line-height:1.65;color:#17251e;max-width:170mm;margin:25mm auto}h1{font-size:24pt}h2{font-size:16pt;margin-top:22pt}h3{font-size:13pt}table{border-collapse:collapse;width:100%;margin:14pt 0}td,th{border:1px solid #9aa39c;padding:7pt;text-align:left;vertical-align:top}th{background:#edf1ea}blockquote{border-left:3px solid #aaa;padding-left:12pt;color:#555}img{max-width:100%;height:auto}.page-break{page-break-after:always;font-size:0}.page-break span{display:none}</style></head><body>${body}</body></html>`;
    const text = `${title}\n${metadata.documentNumber}\n\n${getContentStats(editor.getJSON()).plainText}`;
    const blob = format === "txt" ? new Blob([text], { type: "text/plain;charset=utf-8" }) : new Blob(["\ufeff", html], { type: format === "doc" ? "application/msword" : "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = `${safeFilename(title)}.${format}`; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExportOpen(false); notify(`Dokumen diekspor sebagai .${format}.`);
  };
  const printDocument = async () => { await saveDocument(); setExportOpen(false); window.setTimeout(() => window.print(), 100); };
  const copyLink = async () => {
    const link = `${window.location.origin}/documents/${initialDocument.id}`;
    try { await navigator.clipboard.writeText(link); }
    catch {
      const textarea = document.createElement("textarea"); textarea.value = link; document.body.appendChild(textarea); textarea.select(); document.execCommand("copy"); textarea.remove();
    }
    notify("Tautan dokumen disalin.");
  };

  const saveVersion = async (note: string): Promise<VersionDTO | null> => {
    if (!editor) return null;
    const saved = await saveDocument();
    if (!saved) { notify("Simpan perubahan terlebih dahulu sebelum membuat versi.", "error"); return null; }
    try {
      const response = await fetch(`/api/documents/${initialDocument.id}/versions`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: metadataRef.current.title, content: editor.getJSON(), note }) });
      const data = await response.json() as { version?: VersionDTO; error?: string };
      if (!response.ok || !data.version) throw new Error(data.error);
      notify("Snapshot versi berhasil disimpan."); return data.version;
    } catch (error) { notify(error instanceof Error ? error.message : "Versi gagal disimpan.", "error"); return null; }
  };
  const restoreVersion = async (version: VersionDTO) => {
    if (!editor) return false;
    const latest = await saveDocument();
    if (!latest) { notify("Pemulihan dibatalkan karena kondisi terbaru gagal disimpan.", "error"); return false; }
    try {
      const response = await fetch(`/api/versions/${version.id}/restore`, { method: "POST" });
      const data = await response.json() as { document?: DocumentDTO; error?: string };
      if (!response.ok || !data.document) throw new Error(data.error);
      setMetadata(data.document); editor.commands.setContent(data.document.content);
      notify("Versi dipulihkan. Kondisi sebelumnya telah dicadangkan."); return true;
    } catch (error) { notify(error instanceof Error ? error.message : "Versi gagal dipulihkan.", "error"); return false; }
  };

  const pageWidth = metadata.pageSize === "A4" ? (metadata.orientation === "portrait" ? 794 : 1123) : (metadata.orientation === "portrait" ? 816 : 1056);
  const pageHeight = metadata.pageSize === "A4" ? (metadata.orientation === "portrait" ? 1123 : 794) : (metadata.orientation === "portrait" ? 1056 : 816);
  const pageStyle = { "--page-width": `${pageWidth}px`, "--page-height": `${pageHeight}px`, zoom: zoom / 100 } as CSSProperties;
  const saveConfig = {
    saved: { label: "Tersimpan", icon: Cloud, className: "text-[#60806c]" },
    saving: { label: "Menyimpan…", icon: LoaderCircle, className: "text-[#63766b]" },
    unsaved: { label: "Belum disimpan", icon: Cloud, className: "text-[#a37627]" },
    error: { label: "Gagal menyimpan", icon: CloudOff, className: "text-[#b64a3d]" },
  }[saveState];
  const SaveIcon = saveConfig.icon;

  return (
    <div className="min-h-[calc(100vh-44px)] bg-[#e9ede8] text-[#203026]">
      <style>{`@media print { @page { size: ${metadata.pageSize} ${metadata.orientation}; margin: 25.4mm; } }`}</style>
      <header className="no-print sticky top-0 z-40 flex h-[64px] items-center gap-2 border-b border-[#dfe4dc] bg-white px-3 sm:px-5">
        <button onClick={goBack} aria-label="Kembali ke pustaka" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[#66756b] transition hover:bg-[#eff2ed]"><ArrowLeft size={18} /></button>
        <div className="mr-2 hidden border-r border-[#e2e6e0] pr-4 md:block"><Brand compact /></div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <input aria-label="Judul dokumen" value={metadata.title} onChange={(event) => updateMetadata({ title: event.target.value })} className="h-8 min-w-0 flex-1 rounded-md bg-transparent px-1.5 font-serif text-[16px] font-bold tracking-[-0.015em] outline-none transition hover:bg-[#f4f6f2] focus:bg-[#f4f6f2] focus:ring-1 focus:ring-[#c7d2c7] sm:max-w-[520px] sm:text-[18px]" />
            <span className="hidden sm:inline-flex"><StatusBadge status={metadata.status} /></span>
          </div>
          <div className={`flex items-center gap-1.5 px-1.5 text-[9px] ${saveConfig.className}`}><SaveIcon size={11} className={saveState === "saving" ? "animate-spin" : ""} /><span>{saveConfig.label}</span><span className="hidden text-[#a1aaa3] sm:inline">· {metadata.documentNumber || "Belum ada nomor dokumen"}</span></div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button onClick={() => setVersionsOpen(true)} className="hidden h-9 items-center gap-2 rounded-lg px-3 text-[11px] font-semibold text-[#52645a] transition hover:bg-[#eff2ed] md:flex"><Redo2 size={15} className="-scale-x-100" /> Versi</button>
          <button onClick={() => setShareOpen(true)} aria-label="Bagikan tautan" className="grid h-9 w-9 place-items-center rounded-lg text-[#52645a] transition hover:bg-[#eff2ed]"><Share2 size={16} /></button>
          <div className="relative">
            <button onClick={() => setExportOpen(!exportOpen)} className="flex h-9 items-center gap-1.5 rounded-lg border border-[#dce2da] bg-white px-2.5 text-[11px] font-semibold text-[#42554a] hover:bg-[#f7f9f5] sm:px-3"><Download size={15} /><span className="hidden sm:inline">Ekspor</span><ChevronDown size={12} /></button>
            {exportOpen && <><button aria-label="Tutup menu ekspor" className="fixed inset-0 z-40 cursor-default" onClick={() => setExportOpen(false)} /><div className="menu-enter absolute right-0 top-11 z-50 w-60 rounded-xl border border-[#dfe4dc] bg-white p-1.5 shadow-[0_16px_45px_rgba(20,35,28,0.16)]">
              <p className="px-3 pb-2 pt-2 text-[9px] font-bold uppercase tracking-[0.1em] text-[#96a098]">Unduh dokumen</p>
              <button onClick={() => exportDocument("doc")} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-[#f2f5f0]"><FileText size={16} className="text-[#3157d5]" /><span><span className="block text-[11px] font-bold">Word (.doc)</span><span className="mt-0.5 block text-[9px] text-[#8b968e]">Kompatibel dengan Microsoft Word</span></span></button>
              <button onClick={() => exportDocument("html")} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-[#f2f5f0]"><FileCode2 size={16} className="text-[#63766b]" /><span><span className="block text-[11px] font-bold">Halaman web (.html)</span><span className="mt-0.5 block text-[9px] text-[#8b968e]">Format terbuka dengan gaya</span></span></button>
              <button onClick={() => exportDocument("txt")} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-[#f2f5f0]"><MoreHorizontal size={16} className="text-[#63766b]" /><span><span className="block text-[11px] font-bold">Teks biasa (.txt)</span><span className="mt-0.5 block text-[9px] text-[#8b968e]">Tanpa format dan gambar</span></span></button>
              <div className="my-1 h-px bg-[#edf0eb]" /><button onClick={printDocument} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-[#f2f5f0]"><Printer size={16} className="text-[#63766b]" /><span><span className="block text-[11px] font-bold">Cetak / simpan PDF</span><span className="mt-0.5 block text-[9px] text-[#8b968e]">Melalui dialog cetak perangkat</span></span></button>
            </div></>}
          </div>
          <button onClick={manualSave} disabled={saveState === "saving"} className="flex h-9 items-center gap-2 rounded-lg bg-[#173f35] px-3 text-[11px] font-bold text-white transition hover:bg-[#0e3028] disabled:opacity-60 sm:px-4"><Save size={15} /><span className="hidden sm:inline">Simpan</span></button>
        </div>
      </header>

      <div className="no-print sticky top-[64px] z-30"><EditorToolbar editor={editor} tab={tab} onTabChange={setTab} pageSize={metadata.pageSize} orientation={metadata.orientation} onPageSetup={(field, value) => updateMetadata({ [field]: value })} spellCheck={spellCheck} onSpellCheck={setSpellCheck} onLink={openLink} onImage={() => setImageOpen(true)} onVersions={() => setVersionsOpen(true)} onMetadata={() => setMetadataOpen(true)} onNotify={notify} /></div>

      <div className="flex min-h-[calc(100vh-162px)] items-start">
        <main className="editor-workspace min-w-0 flex-1 overflow-auto px-3 py-6 sm:px-8 sm:py-9">
          <div className="page-scaler mx-auto" style={pageStyle}>
            <div className="page-sheet mx-auto bg-white">
              <div className="page-running-head"><span>{metadata.category}</span><span>{metadata.documentNumber || "DOKUMEN INTERNAL"}</span></div>
              <EditorContent editor={editor} />
              <div className="page-running-foot"><span>{metadata.department}</span><span>Laporan BLK Meulaboh (LBM)</span></div>
            </div>
          </div>
        </main>
        <div className="no-print"><MetadataPanel document={metadata} folders={folders} open={metadataOpen} onClose={() => setMetadataOpen(false)} onChange={updateMetadata} /></div>
      </div>

      <footer className="no-print sticky bottom-0 z-20 flex h-9 items-center border-t border-[#d9dfd6] bg-[#f8faf7] px-3 text-[9px] text-[#7d8a81] sm:px-5">
        <span>{(editor?.storage.characterCount.words() ?? metadata.wordCount).toLocaleString("id-ID")} kata</span><span className="mx-2 text-[#bcc4bd]">·</span><span>{metadata.pageSize} · {metadata.orientation === "portrait" ? "Potret" : "Lanskap"}</span>
        <div className="ml-auto flex items-center gap-1"><button aria-label="Perkecil tampilan" onClick={() => setZoom((value) => Math.max(60, value - 10))} className="grid h-6 w-6 place-items-center rounded hover:bg-[#e7ece5]"><Minus size={12} /></button><input aria-label="Zoom halaman" type="range" min="60" max="150" step="5" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} className="h-1 w-16 accent-[#3157d5] sm:w-24" /><button aria-label="Perbesar tampilan" onClick={() => setZoom((value) => Math.min(150, value + 10))} className="grid h-6 w-6 place-items-center rounded hover:bg-[#e7ece5]"><Plus size={12} /></button><span className="w-8 text-right tabular-nums">{zoom}%</span></div>
      </footer>

      <VersionsDialog open={versionsOpen} onClose={() => setVersionsOpen(false)} documentId={initialDocument.id} initialVersions={initialVersions} onSaveVersion={saveVersion} onRestore={restoreVersion} />
      <Modal open={linkOpen} onClose={() => setLinkOpen(false)} title="Sisipkan tautan" description="Tautkan teks terpilih ke halaman web, email, atau nomor telepon.">
        <div className="px-6 py-6 sm:px-7"><label className="block"><span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.1em] text-[#77857b]">Alamat tautan</span><div className="flex items-center gap-2 rounded-xl border border-[#dce2da] bg-white px-3.5 focus-within:border-[#3157d5]"><Link2 size={16} className="text-[#8b978e]" /><input autoFocus value={linkUrl} onChange={(event) => setLinkUrl(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") applyLink(); }} placeholder="https://contoh.go.id/laporan" className="h-12 min-w-0 flex-1 text-sm outline-none" /></div></label><p className="mt-3 text-[10px] leading-4 text-[#89958c]">Pilih teks di halaman terlebih dahulu. Kosongkan alamat untuk menghapus tautan aktif.</p></div>
        <div className="flex justify-end gap-2 border-t border-[#e5e9e4] px-6 py-4 sm:px-7"><button onClick={() => setLinkOpen(false)} className="rounded-xl px-4 py-2.5 text-xs font-semibold text-[#6b796f]">Batal</button><button onClick={applyLink} className="rounded-xl bg-[#173f35] px-5 py-2.5 text-xs font-bold text-white">{linkUrl ? "Terapkan tautan" : "Hapus tautan"}</button></div>
      </Modal>
      <Modal open={imageOpen} onClose={() => setImageOpen(false)} title="Sisipkan gambar" description="Unggah gambar dari perangkat (maks. 2 MB) atau gunakan URL gambar.">
        <div className="space-y-4 px-6 py-6 sm:px-7">
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#bfcabd] bg-[#f3f6f0] px-4 py-4 text-xs font-bold text-[#4c6455] transition hover:bg-[#ebf1e7]"><Plus size={16} /> Pilih gambar dari perangkat<input type="file" accept="image/*" className="hidden" onChange={(event) => uploadImage(event.target.files?.[0])} /></label>
          <div className="flex items-center gap-3 text-[9px] font-bold uppercase tracking-[0.1em] text-[#a0a9a2]"><span className="h-px flex-1 bg-[#e2e6e0]" />atau gunakan URL<span className="h-px flex-1 bg-[#e2e6e0]" /></div>
          <input value={imageUrl.startsWith("data:") ? "Gambar dari perangkat siap disisipkan" : imageUrl} onChange={(event) => setImageUrl(event.target.value)} readOnly={imageUrl.startsWith("data:")} placeholder="https://contoh.go.id/gambar.jpg" className="w-full rounded-xl border border-[#dce2da] bg-white px-3.5 py-3 text-xs outline-none focus:border-[#3157d5] read-only:bg-[#f2f5f0] read-only:text-[#6f7e73]" />
          <input value={imageAlt} onChange={(event) => setImageAlt(event.target.value)} placeholder="Teks alternatif gambar (penting untuk aksesibilitas)" className="w-full rounded-xl border border-[#dce2da] bg-white px-3.5 py-3 text-xs outline-none focus:border-[#3157d5]" />
          {imageUrl && <div className="max-h-40 overflow-hidden rounded-xl border border-[#e1e6de] bg-[#f2f4ef] p-2"><Image src={imageUrl} alt={imageAlt || "Pratinjau gambar"} width={800} height={600} unoptimized className="mx-auto h-auto max-h-36 max-w-full object-contain" /></div>}
        </div>
        <div className="flex justify-end gap-2 border-t border-[#e5e9e4] px-6 py-4 sm:px-7"><button onClick={() => setImageOpen(false)} className="rounded-xl px-4 py-2.5 text-xs font-semibold text-[#6b796f]">Batal</button><button disabled={!imageUrl.trim()} onClick={insertImage} className="rounded-xl bg-[#173f35] px-5 py-2.5 text-xs font-bold text-white disabled:opacity-40">Sisipkan gambar</button></div>
      </Modal>
      <Modal open={shareOpen} onClose={() => setShareOpen(false)} title="Bagikan dokumen" description="Salin tautan langsung untuk membuka dokumen ini di ruang kerja LBM.">
        <div className="px-6 py-6 sm:px-7"><div className="rounded-2xl bg-[#eef2ff] p-4"><div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-[#3157d5]"><Share2 size={18} /></span><div><p className="text-xs font-bold text-[#31477e]">Tautan dokumen internal</p><p className="mt-1 text-[10px] leading-4 text-[#67769d]">Penerima perlu akses ke aplikasi dan ruang kerja ini. Tidak ada publikasi ke internet yang dilakukan.</p></div></div></div><div className="mt-4 flex items-center gap-2 rounded-xl border border-[#dce2da] bg-white p-2 pl-3"><span className="min-w-0 flex-1 truncate text-[11px] text-[#718077]">/documents/{initialDocument.id}</span><button onClick={copyLink} className="flex shrink-0 items-center gap-1.5 rounded-lg bg-[#173f35] px-3 py-2 text-[10px] font-bold text-white"><Copy size={13} /> Salin</button></div></div>
      </Modal>
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
