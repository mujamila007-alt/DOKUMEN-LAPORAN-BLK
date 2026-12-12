"use client";

import { useState, type ReactNode } from "react";
import type { Editor, JSONContent } from "@tiptap/core";
import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, Baseline, Bold, Columns3, FileClock,
  Highlighter, ImagePlus, Italic, Link2, List, ListOrdered, Minus, PanelRight, Redo2,
  RemoveFormatting, Rows3, Search, SpellCheck2, Strikethrough, Table2, TextQuote, Trash2,
  Underline, Undo2, WrapText,
} from "lucide-react";

export type RibbonTab = "home" | "insert" | "layout" | "review";

function ToolButton({ editor, onClick, active = false, disabled = false, label, children }: {
  editor: Editor | null;
  onClick: (editor: Editor) => void;
  active?: boolean;
  disabled?: boolean;
  label: string;
  children: ReactNode;
}) {
  return <button type="button" title={label} aria-label={label} disabled={!editor || disabled} onMouseDown={(event) => event.preventDefault()} onClick={() => { if (editor) onClick(editor); }} className={`grid h-8 min-w-8 shrink-0 place-items-center rounded-md px-1.5 transition ${active ? "bg-[#dfe6ff] text-[#3157d5]" : "text-[#4e5d54] hover:bg-[#e9ede7] hover:text-[#17251e]"} disabled:cursor-not-allowed disabled:opacity-30`}>{children}</button>;
}
const Divider = () => <span className="mx-1.5 h-7 w-px shrink-0 bg-[#dfe4dc]" />;
const GroupLabel = ({ children }: { children: ReactNode }) => <span className="mr-1 hidden text-[9px] font-bold uppercase tracking-[0.1em] text-[#9aa39c] 2xl:inline">{children}</span>;

export function EditorToolbar({ editor, tab, onTabChange, pageSize, orientation, onPageSetup, spellCheck, onSpellCheck, onLink, onImage, onVersions, onMetadata, onNotify }: {
  editor: Editor | null;
  tab: RibbonTab;
  onTabChange: (tab: RibbonTab) => void;
  pageSize: "A4" | "Letter";
  orientation: "portrait" | "landscape";
  onPageSetup: (field: "pageSize" | "orientation", value: string) => void;
  spellCheck: boolean;
  onSpellCheck: (value: boolean) => void;
  onLink: () => void;
  onImage: () => void;
  onVersions: () => void;
  onMetadata: () => void;
  onNotify: (message: string) => void;
}) {
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const fontFamily = (editor?.getAttributes("textStyle").fontFamily as string | undefined) ?? "Arial";
  const fontSize = ((editor?.getAttributes("textStyle").fontSize as string | undefined) ?? "11pt").replace("pt", "");
  const paragraphStyle = editor?.isActive("heading", { level: 1 }) ? "1" : editor?.isActive("heading", { level: 2 }) ? "2" : editor?.isActive("heading", { level: 3 }) ? "3" : "0";
  const inTable = editor?.isActive("table") ?? false;
  const words = editor?.storage.characterCount.words() ?? 0;
  const characters = editor?.storage.characterCount.characters() ?? 0;

  const findNext = () => {
    if (!editor || !findText) return;
    const matches: Array<{ from: number; to: number }> = [];
    const needle = findText.toLocaleLowerCase("id");
    editor.state.doc.descendants((node, position) => {
      if (!node.isText || !node.text) return;
      const source = node.text.toLocaleLowerCase("id");
      let start = source.indexOf(needle);
      while (start >= 0) {
        matches.push({ from: position + start, to: position + start + findText.length });
        start = source.indexOf(needle, start + Math.max(needle.length, 1));
      }
    });
    if (!matches.length) { onNotify(`“${findText}” tidak ditemukan.`); return; }
    const next = matches.find((match) => match.from >= editor.state.selection.to) ?? matches[0];
    editor.chain().focus().setTextSelection(next).run();
    onNotify(`${matches.length} hasil ditemukan.`);
  };

  const replaceAll = () => {
    if (!editor || !findText) return;
    const content = editor.getJSON();
    let count = 0;
    const replaceNodes = (nodes?: JSONContent[]) => nodes?.forEach((node) => {
      if (node.text) {
        const escaped = findText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const expression = new RegExp(escaped, "giu");
        node.text = node.text.replace(expression, () => { count += 1; return replaceText; });
      }
      replaceNodes(node.content);
    });
    replaceNodes(content.content);
    if (!count) { onNotify(`“${findText}” tidak ditemukan.`); return; }
    editor.commands.setContent(content);
    onNotify(`${count} teks berhasil diganti.`);
  };

  const tabs: Array<{ id: RibbonTab; label: string }> = [
    { id: "home", label: "Beranda" }, { id: "insert", label: "Sisipkan" }, { id: "layout", label: "Tata letak" }, { id: "review", label: "Tinjau" },
  ];

  return (
    <div className="border-b border-[#dce2da] bg-[#fbfcfa]">
      <div className="flex h-10 items-end gap-1 overflow-x-auto px-3 sm:px-5">
        {tabs.map((item) => <button key={item.id} onClick={() => onTabChange(item.id)} className={`relative h-10 shrink-0 px-3.5 text-[11px] font-semibold transition ${tab === item.id ? "text-[#254d3d]" : "text-[#77837a] hover:text-[#25392e]"}`}>{item.label}{tab === item.id && <span className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-[#3157d5]" />}</button>)}
        <button onClick={onMetadata} className="ml-auto flex h-10 shrink-0 items-center gap-1.5 px-3 text-[11px] font-semibold text-[#6b7b70] hover:text-[#3157d5] xl:hidden"><PanelRight size={14} /> Properti</button>
      </div>
      <div className="ribbon-scroll flex min-h-[58px] items-center gap-0.5 overflow-x-auto px-3 pb-2 pt-1.5 sm:px-5">
        {tab === "home" && editor && <>
          <GroupLabel>Riwayat</GroupLabel>
          <ToolButton editor={editor} label="Urungkan (Ctrl+Z)" disabled={!editor.can().undo()} onClick={(e) => e.chain().focus().undo().run()}><Undo2 size={16} /></ToolButton>
          <ToolButton editor={editor} label="Ulangi (Ctrl+Y)" disabled={!editor.can().redo()} onClick={(e) => e.chain().focus().redo().run()}><Redo2 size={16} /></ToolButton><Divider />
          <select aria-label="Gaya paragraf" value={paragraphStyle} onChange={(event) => { const level = Number(event.target.value); const chain = editor.chain().focus(); if (!level) chain.setParagraph().run(); else chain.toggleHeading({ level: level as 1 | 2 | 3 }).run(); }} className="h-8 w-[112px] shrink-0 rounded-md border border-[#dce2da] bg-white px-2 text-[11px] outline-none"><option value="0">Normal</option><option value="1">Judul 1</option><option value="2">Judul 2</option><option value="3">Judul 3</option></select>
          <select aria-label="Jenis font" value={fontFamily} onChange={(event) => editor.chain().focus().setFontFamily(event.target.value).run()} className="ml-1.5 h-8 w-[105px] shrink-0 rounded-md border border-[#dce2da] bg-white px-2 text-[11px] outline-none"><option value="Arial">Arial</option><option value="Georgia">Georgia</option><option value="Times New Roman">Times New Roman</option><option value="Courier New">Courier New</option><option value="Tahoma">Tahoma</option></select>
          <select aria-label="Ukuran font" value={fontSize} onChange={(event) => editor.chain().focus().setFontSize(`${event.target.value}pt`).run()} className="ml-1.5 h-8 w-[55px] shrink-0 rounded-md border border-[#dce2da] bg-white px-1.5 text-[11px] outline-none">{["9", "10", "11", "12", "14", "16", "18", "24"].map((size) => <option key={size}>{size}</option>)}</select><Divider />
          <ToolButton editor={editor} label="Tebal (Ctrl+B)" active={editor.isActive("bold")} onClick={(e) => e.chain().focus().toggleBold().run()}><Bold size={16} /></ToolButton>
          <ToolButton editor={editor} label="Miring (Ctrl+I)" active={editor.isActive("italic")} onClick={(e) => e.chain().focus().toggleItalic().run()}><Italic size={16} /></ToolButton>
          <ToolButton editor={editor} label="Garis bawah (Ctrl+U)" active={editor.isActive("underline")} onClick={(e) => e.chain().focus().toggleUnderline().run()}><Underline size={16} /></ToolButton>
          <ToolButton editor={editor} label="Coret" active={editor.isActive("strike")} onClick={(e) => e.chain().focus().toggleStrike().run()}><Strikethrough size={16} /></ToolButton>
          <label title="Warna teks" className="relative grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-md text-[#4e5d54] hover:bg-[#e9ede7]"><Baseline size={16} /><input aria-label="Warna teks" type="color" defaultValue="#17251e" onChange={(event) => editor.chain().focus().setColor(event.target.value).run()} className="absolute inset-0 cursor-pointer opacity-0" /></label>
          <label title="Warna sorotan" className={`relative grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-md hover:bg-[#e9ede7] ${editor.isActive("highlight") ? "bg-[#fff0b8] text-[#8b6a00]" : "text-[#4e5d54]"}`}><Highlighter size={16} /><input aria-label="Warna sorotan" type="color" defaultValue="#fff08a" onChange={(event) => editor.chain().focus().toggleHighlight({ color: event.target.value }).run()} className="absolute inset-0 cursor-pointer opacity-0" /></label><Divider />
          <ToolButton editor={editor} label="Rata kiri" active={editor.isActive({ textAlign: "left" })} onClick={(e) => e.chain().focus().setTextAlign("left").run()}><AlignLeft size={16} /></ToolButton>
          <ToolButton editor={editor} label="Rata tengah" active={editor.isActive({ textAlign: "center" })} onClick={(e) => e.chain().focus().setTextAlign("center").run()}><AlignCenter size={16} /></ToolButton>
          <ToolButton editor={editor} label="Rata kanan" active={editor.isActive({ textAlign: "right" })} onClick={(e) => e.chain().focus().setTextAlign("right").run()}><AlignRight size={16} /></ToolButton>
          <ToolButton editor={editor} label="Rata kiri-kanan" active={editor.isActive({ textAlign: "justify" })} onClick={(e) => e.chain().focus().setTextAlign("justify").run()}><AlignJustify size={16} /></ToolButton><Divider />
          <ToolButton editor={editor} label="Daftar berpoin" active={editor.isActive("bulletList")} onClick={(e) => e.chain().focus().toggleBulletList().run()}><List size={17} /></ToolButton>
          <ToolButton editor={editor} label="Daftar bernomor" active={editor.isActive("orderedList")} onClick={(e) => e.chain().focus().toggleOrderedList().run()}><ListOrdered size={17} /></ToolButton>
          <ToolButton editor={editor} label="Kutipan" active={editor.isActive("blockquote")} onClick={(e) => e.chain().focus().toggleBlockquote().run()}><TextQuote size={17} /></ToolButton>
          <ToolButton editor={editor} label="Hapus semua format" onClick={(e) => e.chain().focus().unsetAllMarks().clearNodes().run()}><RemoveFormatting size={16} /></ToolButton>
        </>}

        {tab === "insert" && editor && <>
          <GroupLabel>Tautan & media</GroupLabel>
          <button onClick={onLink} className="flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-[11px] font-semibold text-[#4e5d54] hover:bg-[#e9ede7]"><Link2 size={16} /> Tautan</button>
          <button onClick={onImage} className="flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-[11px] font-semibold text-[#4e5d54] hover:bg-[#e9ede7]"><ImagePlus size={16} /> Gambar</button><Divider />
          <GroupLabel>Tabel</GroupLabel>
          <ToolButton editor={editor} label="Sisipkan tabel 3 × 3" onClick={(e) => e.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}><Table2 size={17} /></ToolButton>
          <ToolButton editor={editor} label="Tambah baris" disabled={!inTable} onClick={(e) => e.chain().focus().addRowAfter().run()}><Rows3 size={17} /></ToolButton>
          <ToolButton editor={editor} label="Tambah kolom" disabled={!inTable} onClick={(e) => e.chain().focus().addColumnAfter().run()}><Columns3 size={17} /></ToolButton>
          <ToolButton editor={editor} label="Hapus baris" disabled={!inTable} onClick={(e) => e.chain().focus().deleteRow().run()}><span className="text-[10px] font-bold">− Baris</span></ToolButton>
          <ToolButton editor={editor} label="Hapus kolom" disabled={!inTable} onClick={(e) => e.chain().focus().deleteColumn().run()}><span className="text-[10px] font-bold">− Kolom</span></ToolButton>
          <ToolButton editor={editor} label="Hapus tabel" disabled={!inTable} onClick={(e) => e.chain().focus().deleteTable().run()}><Trash2 size={16} /></ToolButton><Divider />
          <GroupLabel>Halaman</GroupLabel>
          <ToolButton editor={editor} label="Sisipkan garis horizontal" onClick={(e) => e.chain().focus().setHorizontalRule().run()}><Minus size={18} /></ToolButton>
          <button onClick={() => editor.chain().focus().insertContent({ type: "pageBreak" }).run()} className="flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-[11px] font-semibold text-[#4e5d54] hover:bg-[#e9ede7]"><WrapText size={16} /> Pemisah halaman</button>
        </>}

        {tab === "layout" && editor && <>
          <GroupLabel>Ukuran kertas</GroupLabel>
          <select value={pageSize} onChange={(event) => onPageSetup("pageSize", event.target.value)} className="h-9 w-[100px] shrink-0 rounded-lg border border-[#dce2da] bg-white px-2.5 text-[11px] font-medium outline-none"><option value="A4">A4</option><option value="Letter">Letter</option></select><Divider />
          <GroupLabel>Orientasi</GroupLabel>
          <button onClick={() => onPageSetup("orientation", "portrait")} className={`flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-[11px] font-semibold ${orientation === "portrait" ? "bg-[#dfe6ff] text-[#3157d5]" : "text-[#4e5d54] hover:bg-[#e9ede7]"}`}><span className="h-4 w-3 rounded-[2px] border-[1.5px] border-current" /> Potret</button>
          <button onClick={() => onPageSetup("orientation", "landscape")} className={`flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-[11px] font-semibold ${orientation === "landscape" ? "bg-[#dfe6ff] text-[#3157d5]" : "text-[#4e5d54] hover:bg-[#e9ede7]"}`}><span className="h-3 w-4 rounded-[2px] border-[1.5px] border-current" /> Lanskap</button><Divider />
          <div className="flex shrink-0 items-center gap-3 rounded-lg bg-[#f0f3ed] px-3 py-2 text-[10px] leading-4 text-[#708076]"><span className="h-5 w-4 border border-dashed border-[#8b9a8f]" />Margin 25,4 mm<br />Format siap cetak</div>
        </>}

        {tab === "review" && editor && <>
          <GroupLabel>Cari & ganti</GroupLabel>
          <div className="flex h-9 w-[155px] shrink-0 items-center gap-1 rounded-lg border border-[#dce2da] bg-white px-2"><Search size={13} className="text-[#89958c]" /><input value={findText} onChange={(event) => setFindText(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") findNext(); }} placeholder="Cari teks" className="min-w-0 flex-1 text-[11px] outline-none" /></div>
          <button onClick={findNext} className="h-9 shrink-0 rounded-lg px-2.5 text-[10px] font-bold text-[#3157d5] hover:bg-[#edf1ff]">Temukan</button>
          <input value={replaceText} onChange={(event) => setReplaceText(event.target.value)} placeholder="Teks pengganti" className="h-9 w-[130px] shrink-0 rounded-lg border border-[#dce2da] bg-white px-2.5 text-[11px] outline-none" />
          <button onClick={replaceAll} className="h-9 shrink-0 rounded-lg px-2.5 text-[10px] font-bold text-[#3157d5] hover:bg-[#edf1ff]">Ganti semua</button><Divider />
          <button onClick={() => onSpellCheck(!spellCheck)} className={`flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-[11px] font-semibold ${spellCheck ? "bg-[#e5f1e8] text-[#2d714b]" : "text-[#68776d] hover:bg-[#e9ede7]"}`}><SpellCheck2 size={16} /> Ejaan {spellCheck ? "aktif" : "nonaktif"}</button><Divider />
          <div className="shrink-0 px-3 text-[10px] leading-4 text-[#718077]"><strong className="text-[#31463a]">{words.toLocaleString("id-ID")}</strong> kata · <strong className="text-[#31463a]">{characters.toLocaleString("id-ID")}</strong> karakter<br />± {Math.max(1, Math.ceil(words / 200))} menit baca</div>
          <button onClick={onVersions} className="ml-1 flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-[11px] font-semibold text-[#4e5d54] hover:bg-[#e9ede7]"><FileClock size={16} /> Riwayat versi</button>
        </>}
        {!editor && <div className="h-9 w-full animate-pulse rounded-lg bg-[#edf0eb]" />}
      </div>
    </div>
  );
}
