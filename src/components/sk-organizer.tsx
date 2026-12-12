"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, FileArchive, FileText, LoaderCircle, ShieldCheck } from "lucide-react";
import {
  dateTextToInput,
  formatBatchLabel,
  generateSkDocx,
  getSkTemplate,
  importSkTemplateZip,
  listSkTemplates,
  type SkDocumentFields,
  type SkTemplateSummary,
} from "@/lib/sk-template-library";

const fieldClass = "mt-1.5 w-full rounded-xl border border-[#dce2da] bg-white px-3.5 py-3 text-sm outline-none focus:border-[#3157d5] focus:ring-3 focus:ring-[#3157d5]/10";

function fieldsFromTemplate(item: SkTemplateSummary): SkDocumentFields {
  return {
    nomorSk: item.nomorSk,
    tanggalSk: dateTextToInput(item.tanggalSk),
    tanggalMulaiPelatihan: dateTextToInput(item.tanggalMulaiPelatihan ?? ""),
    tanggalSelesaiPelatihan: dateTextToInput(item.tanggalSelesaiPelatihan ?? ""),
    batch: formatBatchLabel(item.batch),
    daftarInstruktur: (item.daftarInstruktur ?? []).map((row) => ({ ...row })),
    daftarPeserta: (item.daftarPeserta ?? []).map((row) => ({ ...row })),
    namaPenanggungJawabKelas: item.namaPenanggungJawabKelas ?? "",
  };
}

export function SkOrganizer() {
  const [templates, setTemplates] = useState<SkTemplateSummary[]>([]);
  const [selected, setSelected] = useState("");
  const [fields, setFields] = useState<SkDocumentFields>({ nomorSk:"", tanggalSk:"", tanggalMulaiPelatihan:"", tanggalSelesaiPelatihan:"", batch:"Non Batch", daftarInstruktur:[], daftarPeserta:[], namaPenanggungJawabKelas:"" });
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    listSkTemplates()
      .then((items) => {
        if (!active) return;
        setTemplates(items);
        if (items[0]) {
          setSelected(items[0].id);
          setFields(fieldsFromTemplate(items[0]));
        }
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : "Template gagal dimuat.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const chooseTemplate = (id: string) => {
    const item = templates.find((template) => template.id === id);
    if (!item) return;
    setSelected(id);
    setFields(fieldsFromTemplate(item));
    setMessage("");
    setError("");
  };

  const importZip = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const items = await importSkTemplateZip(file);
      setTemplates(items);
      if (items[0]) {
        setSelected(items[0].id);
        setFields(fieldsFromTemplate(items[0]));
      }
      setMessage(items.length + " template SK berhasil ditambahkan atau diperbarui. Template lain tetap tersimpan di browser ini.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "ZIP gagal diimpor.");
    } finally {
      setBusy(false);
    }
  };

  const updateInstructor = (index: number, key: "namaInstruktur" | "namaInstrukturPengganti", value: string) => {
    setFields((current) => ({
      ...current,
      daftarInstruktur: current.daftarInstruktur.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [key]: value } : row,
      ),
    }));
  };

  const updateParticipant = (index: number, key: "namaPeserta" | "tempatTanggalLahir" | "jenisKelamin", value: string) => {
    setFields((current) => ({
      ...current,
      daftarPeserta: current.daftarPeserta.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [key]: value } : row,
      ),
    }));
  };

  const generate = async () => {
    if (!selected) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const template = await getSkTemplate(selected);
      if (!template) throw new Error("Template tidak ditemukan. Periksa kembali pustaka template SK.");
      const blob = await generateSkDocx(template, fields);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "SK_PENYELENGGARA_" + template.name.replace(/[^a-z0-9]+/gi,"_") + "_" + fields.batch.replace(/[^a-z0-9]+/gi,"_") + ".docx";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("Dokumen Word berhasil dibuat. Periksa kembali isi dan tata letaknya sebelum ditandatangani.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Dokumen gagal dibuat.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-[calc(100vh-44px)] bg-[#f5f6f2] text-[#1d2b23]">
      <header className="flex h-[70px] items-center gap-3 border-b border-[#e3e7e0] bg-white px-4 sm:px-8">
        <Link href="/" aria-label="Kembali" className="grid h-9 w-9 place-items-center rounded-lg text-[#66756b] hover:bg-[#eff2ed]"><ArrowLeft size={18}/></Link>
        <div className="min-w-0"><p className="text-sm font-bold">SK Penyelenggara</p><p className="text-[11px] text-[#7c887f]">Laporan BLK Meulaboh (LBM)</p></div>
      </header>
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-8">
        <div className="mb-7">
          <p className="text-[10px] font-bold uppercase tracking-[.16em] text-[#668071]">Dokumen resmi · Template tetap</p>
          <h1 className="mt-2 font-serif text-3xl font-bold tracking-tight">Buat SK Penyelenggara</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#748078]">Pilih template kejuruan, perbarui data SK dan pelatihan, lalu unduh dokumen Word. Isi konsiderans, pasal, tabel, dan lampiran lainnya dipertahankan dari dokumen sumber.</p>
        </div>

        <div className="grid gap-5 lg:grid-cols-[1.15fr_.85fr]">
          <section className="rounded-2xl border border-[#e0e5dd] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-2"><FileText size={17}/><h2 className="text-sm font-bold">Data SK</h2></div>
            {loading ? <div className="mt-6 flex items-center gap-2 text-sm text-[#7c887f]"><LoaderCircle className="animate-spin" size={16}/> Memuat template lokal…</div> : templates.length ? (
              <>
                <label className="mt-5 block text-xs font-semibold text-[#56645a]">Template kejuruan
                  <select className={fieldClass} value={selected} onChange={(event)=>chooseTemplate(event.target.value)}>
                    {templates.map((item)=><option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </label>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-[#56645a]">Nomor SK<input className={fieldClass} value={fields.nomorSk} onChange={(e)=>setFields({...fields,nomorSk:e.target.value})}/></label>
                  <label className="text-xs font-semibold text-[#56645a]">Tanggal SK<input type="date" className={fieldClass} value={fields.tanggalSk} onChange={(e)=>setFields({...fields,tanggalSk:e.target.value})}/></label>
                  <label className="text-xs font-semibold text-[#56645a]">Tanggal mulai pelatihan<input type="date" className={fieldClass} value={fields.tanggalMulaiPelatihan} onChange={(e)=>setFields({...fields,tanggalMulaiPelatihan:e.target.value})}/></label>
                  <label className="text-xs font-semibold text-[#56645a]">Tanggal selesai pelatihan<input type="date" className={fieldClass} value={fields.tanggalSelesaiPelatihan} onChange={(e)=>setFields({...fields,tanggalSelesaiPelatihan:e.target.value})}/></label>
                  <label className="text-xs font-semibold text-[#56645a]">Penanggung jawab kelas<input className={fieldClass} value={fields.namaPenanggungJawabKelas} onChange={(e)=>setFields({...fields,namaPenanggungJawabKelas:e.target.value})} placeholder="Nama setelah 'Menunjuk Saudara'"/></label>
                  <label className="text-xs font-semibold text-[#56645a]">Batch<input className={fieldClass} value={fields.batch} onChange={(e)=>setFields({...fields,batch:e.target.value})} onBlur={(e)=>setFields({...fields,batch:formatBatchLabel(e.currentTarget.value)})}/></label>
                </div>

                <section className="mt-7 border-t border-[#e7ebe5] pt-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold">Susunan instruktur</h3>
                      <p className="mt-1 text-xs leading-5 text-[#7a867e]">Edit nama pada baris masing-masing. Label dan kolom dokumen tetap dipertahankan.</p>
                    </div>
                    <span className="rounded-full bg-[#f0f3ed] px-2.5 py-1 text-[11px] font-semibold text-[#526257]">{fields.daftarInstruktur.length} nama</span>
                  </div>
                  {fields.daftarInstruktur.length ? (
                    <div className="mt-4 space-y-3">
                      {fields.daftarInstruktur.map((row, index) => (
                        <div key={row.rowIndex} className="rounded-xl border border-[#e3e8e0] bg-[#fbfcfa] p-3.5">
                          <p className="mb-3 text-xs font-bold text-[#435248]">Instruktur {index + 1}</p>
                          <div className="grid gap-3 sm:grid-cols-2">
                            <label className="text-xs font-semibold text-[#56645a]">Nama instruktur
                              <input className={fieldClass} value={row.namaInstruktur} onChange={(e)=>updateInstructor(index,"namaInstruktur",e.target.value)}/>
                            </label>
                            {row.namaInstrukturPengganti !== undefined && (
                              <label className="text-xs font-semibold text-[#56645a]">Instruktur pengganti
                                <input className={fieldClass} value={row.namaInstrukturPengganti} onChange={(e)=>updateInstructor(index,"namaInstrukturPengganti",e.target.value)}/>
                              </label>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-3 rounded-lg bg-[#fafbf9] p-3 text-xs text-[#7a867e]">Kolom nama instruktur tidak terdeteksi pada template ini.</p>
                  )}
                  <p className="mt-3 text-[11px] text-[#7a867e]">Tulisan atau label “Industri” pada format SK tidak akan diubah.</p>
                </section>

                <section className="mt-7 border-t border-[#e7ebe5] pt-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold">Susunan peserta pelatihan</h3>
                      <p className="mt-1 text-xs leading-5 text-[#7a867e]">Ubah nama, tempat/tanggal lahir, dan jenis kelamin masing-masing peserta.</p>
                    </div>
                    <span className="rounded-full bg-[#f0f3ed] px-2.5 py-1 text-[11px] font-semibold text-[#526257]">{fields.daftarPeserta.length} peserta</span>
                  </div>
                  {fields.daftarPeserta.length ? (
                    <div className="mt-4 space-y-3">
                      {fields.daftarPeserta.map((row, index) => (
                        <div key={row.rowIndex} className="rounded-xl border border-[#e3e8e0] bg-[#fbfcfa] p-3.5">
                          <p className="mb-3 text-xs font-bold text-[#435248]">Peserta {index + 1}</p>
                          <div className="grid gap-3 sm:grid-cols-2">
                            <label className="text-xs font-semibold text-[#56645a] sm:col-span-2">Nama peserta
                              <input className={fieldClass} value={row.namaPeserta} onChange={(e)=>updateParticipant(index,"namaPeserta",e.target.value)}/>
                            </label>
                            <label className="text-xs font-semibold text-[#56645a]">Tempat/tanggal lahir
                              <input className={fieldClass} value={row.tempatTanggalLahir} onChange={(e)=>updateParticipant(index,"tempatTanggalLahir",e.target.value)}/>
                            </label>
                            <label className="text-xs font-semibold text-[#56645a]">Jenis kelamin
                              <input className={fieldClass} value={row.jenisKelamin} onChange={(e)=>updateParticipant(index,"jenisKelamin",e.target.value)} placeholder="L / P"/>
                            </label>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-3 rounded-lg bg-[#fafbf9] p-3 text-xs text-[#7a867e]">Tabel peserta tidak terdeteksi pada template ini.</p>
                  )}
                </section>

                <button disabled={busy} onClick={generate} className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#173f35] px-5 py-3.5 text-sm font-bold text-white hover:bg-[#0e3028] disabled:opacity-60"><Download size={16}/> {busy ? "Memproses…" : "Buat & unduh SK (.docx)"}</button>
              </>
            ) : (
              <div className="mt-5 rounded-xl border border-dashed border-[#ccd5cc] bg-[#fafbf9] p-6 text-center">
                <FileArchive size={28} className="mx-auto text-[#738477]"/>
                <p className="mt-3 text-sm font-bold">Template belum tersedia di browser ini</p>
                <p className="mt-1 text-xs leading-5 text-[#7b877f]">Impor ZIP SK Penyelenggara untuk menyimpan template secara lokal.</p>
              </div>
            )}
            {error && <p role="alert" className="mt-4 rounded-xl bg-[#fff0ed] px-3.5 py-3 text-sm text-[#a03b30]">{error}</p>}
            {message && <p role="status" className="mt-4 rounded-xl bg-[#edf7ef] px-3.5 py-3 text-sm text-[#28623d]">{message}</p>}
          </section>

          <aside className="space-y-5">
            <section className="rounded-2xl border border-[#e0e5dd] bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center gap-2"><FileArchive size={17}/><h2 className="text-sm font-bold">Pustaka template</h2></div>
              <p className="mt-2 text-xs leading-5 text-[#7a867e]">Impor ZIP tetap tersedia untuk menambahkan format SK baru. Template yang sudah pernah ditambahkan tersimpan di browser perangkat ini.</p>
              <label className="mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#dce2da] bg-[#fafbf9] px-4 py-3 text-xs font-bold text-[#435248] hover:bg-[#f0f3ed]">
                <FileArchive size={15}/> Tambahkan format SK (ZIP)
                <input type="file" accept=".zip,application/zip,application/x-zip-compressed" className="hidden" disabled={busy} onChange={(event)=>{void importZip(event.target.files?.[0]);event.currentTarget.value="";}}/>
              </label>
              <p className="mt-3 text-[11px] text-[#7b877f]">{templates.length} template tersedia di perangkat ini</p>
            </section>
            <section className="rounded-2xl border border-[#dce8de] bg-[#f0f6f0] p-5">
              <div className="flex items-center gap-2 text-[#315c3e]"><ShieldCheck size={17}/><h2 className="text-sm font-bold">Privasi dokumen</h2></div>
              <p className="mt-2 text-xs leading-5 text-[#59715f]">File SK asli dan data pribadi tidak diunggah ke GitHub. Impor, pemrosesan, dan pembuatan dokumen berlangsung di browser. Gunakan perangkat pribadi dan jangan hapus data situs sebelum membuat cadangan template.</p>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
