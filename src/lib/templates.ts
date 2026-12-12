import type { DocumentContent } from "./document-types";

const p = (text = ""): DocumentContent => ({
  type: "paragraph",
  content: text ? [{ type: "text", text }] : undefined,
});
const h = (level: number, text: string): DocumentContent => ({
  type: "heading",
  attrs: { level },
  content: [{ type: "text", text }],
});
const bullets = (items: string[]): DocumentContent => ({
  type: "bulletList",
  content: items.map((text) => ({ type: "listItem", content: [p(text)] })),
});
const ordered = (items: string[]): DocumentContent => ({
  type: "orderedList",
  content: items.map((text) => ({ type: "listItem", content: [p(text)] })),
});
const table = (rows: string[][], header = true): DocumentContent => ({
  type: "table",
  content: rows.map((cells, rowIndex) => ({
    type: "tableRow",
    content: cells.map((text) => ({
      type: rowIndex === 0 && header ? "tableHeader" : "tableCell",
      content: [p(text)],
    })),
  })),
});
const doc = (...content: DocumentContent[]): DocumentContent => ({ type: "doc", content });

export type DocumentTemplate = {
  id: string;
  name: string;
  description: string;
  title: string;
  category: string;
  department: string;
  summary: string;
  tags: string[];
  accent: string;
  content: DocumentContent;
};

export const documentTemplates: DocumentTemplate[] = [
  {
    id: "blank",
    name: "Dokumen kosong",
    description: "Mulai dari halaman bersih dengan format A4.",
    title: "Laporan tanpa judul",
    category: "Laporan Umum",
    department: "Sekretariat",
    summary: "Dokumen laporan baru yang belum memiliki ringkasan.",
    tags: ["baru"],
    accent: "#64748b",
    content: doc(p()),
  },
  {
    id: "monthly-performance",
    name: "Laporan kinerja",
    description: "Capaian indikator, kendala, dan rencana tindak lanjut.",
    title: "Laporan Kinerja Bulanan",
    category: "Kinerja",
    department: "Perencanaan",
    summary: "Ringkasan capaian kerja, analisis indikator, dan prioritas tindak lanjut periode berjalan.",
    tags: ["kinerja", "bulanan"],
    accent: "#3157d5",
    content: doc(
      h(1, "Laporan Kinerja Bulanan"),
      p("Dokumen ini menyajikan capaian pelaksanaan program kerja dan menjadi dasar evaluasi bersama pimpinan unit."),
      table([
        ["Informasi", "Keterangan"],
        ["Periode laporan", "[Bulan dan tahun]"],
        ["Unit kerja", "[Nama unit kerja]"],
        ["Penanggung jawab", "[Nama dan jabatan]"],
      ]),
      h(2, "1. Ringkasan eksekutif"),
      p("Uraikan capaian paling penting, perubahan signifikan dibanding periode sebelumnya, serta hal yang memerlukan keputusan pimpinan."),
      h(2, "2. Capaian indikator utama"),
      table([
        ["Indikator", "Target", "Realisasi", "Status"],
        ["Penyelesaian program kerja", "100%", "[0]%", "Dalam pemantauan"],
        ["Ketepatan waktu layanan", "≥ 95%", "[0]%", "Dalam pemantauan"],
        ["Serapan anggaran", "Sesuai rencana", "[0]%", "Dalam pemantauan"],
        ["Tindak lanjut temuan", "100%", "[0]%", "Dalam pemantauan"],
      ]),
      h(2, "3. Kendala dan tindak lanjut"),
      bullets([
        "Jelaskan kendala operasional, dampaknya terhadap target, dan langkah mitigasi yang telah dilakukan.",
        "Cantumkan kebutuhan dukungan lintas unit beserta batas waktu yang diharapkan.",
        "Tambahkan risiko baru yang perlu dipantau pada periode berikutnya.",
      ]),
      h(2, "4. Prioritas periode berikutnya"),
      ordered([
        "Menuntaskan kegiatan yang belum mencapai target sesuai jadwal revisi.",
        "Memvalidasi data capaian bersama pemilik indikator.",
        "Melaporkan progres tindak lanjut melalui rapat koordinasi berikutnya.",
      ]),
      h(2, "5. Penutup"),
      p("Laporan ini disusun berdasarkan data yang tersedia hingga akhir periode pelaporan. Pemutakhiran data akan dicatat sebagai versi baru dokumen."),
    ),
  },
  {
    id: "meeting-minutes",
    name: "Notulen rapat",
    description: "Agenda, pembahasan, keputusan, dan pemilik tindakan.",
    title: "Notulen Rapat Koordinasi",
    category: "Notulen",
    department: "Sekretariat",
    summary: "Catatan resmi pembahasan, keputusan rapat, dan daftar tindak lanjut yang terukur.",
    tags: ["rapat", "tindak lanjut"],
    accent: "#8b5cf6",
    content: doc(
      h(1, "Notulen Rapat Koordinasi"),
      table([
        ["Informasi", "Keterangan"],
        ["Hari / tanggal", "[Hari, tanggal rapat]"],
        ["Waktu / tempat", "[Waktu] / [Ruang atau tautan]"],
        ["Pimpinan rapat", "[Nama pimpinan rapat]"],
        ["Peserta", "[Daftar peserta dan unit]"],
      ]),
      h(2, "Agenda"),
      ordered(["Pembukaan dan konfirmasi agenda.", "Pembahasan progres kegiatan.", "Penetapan keputusan dan tindak lanjut."]),
      h(2, "Pokok pembahasan"),
      table([
        ["Topik", "Pembahasan", "Keputusan"],
        ["Progres kegiatan", "[Uraikan data dan pembahasan utama]", "[Keputusan rapat]"],
        ["Kendala lintas unit", "[Uraikan kendala dan usulan solusi]", "[Keputusan rapat]"],
      ]),
      h(2, "Daftar tindak lanjut"),
      table([
        ["Tindakan", "Penanggung jawab", "Tenggat", "Status"],
        ["[Uraian tindakan pertama]", "[Nama / unit]", "[Tanggal]", "Belum dimulai"],
        ["[Uraian tindakan kedua]", "[Nama / unit]", "[Tanggal]", "Belum dimulai"],
        ["[Uraian tindakan ketiga]", "[Nama / unit]", "[Tanggal]", "Belum dimulai"],
      ]),
      h(2, "Penutup"),
      p("Notulen ini menjadi acuan pelaksanaan tindak lanjut. Koreksi atas catatan disampaikan paling lambat dua hari kerja setelah dokumen dibagikan."),
    ),
  },
  {
    id: "project-progress",
    name: "Progres proyek",
    description: "Milestone, anggaran, risiko, dan kebutuhan keputusan.",
    title: "Laporan Progres Proyek",
    category: "Proyek",
    department: "Manajemen Proyek",
    summary: "Pemutakhiran kemajuan proyek berbasis milestone, penggunaan anggaran, risiko, dan rencana kerja.",
    tags: ["proyek", "milestone"],
    accent: "#0f9f8f",
    content: doc(
      h(1, "Laporan Progres Proyek"),
      p("Nama proyek: [Nama proyek] · Periode pelaporan: [Periode] · Manajer proyek: [Nama]"),
      h(2, "Ringkasan status"),
      table([
        ["Aspek", "Status", "Catatan"],
        ["Jadwal", "Sesuai rencana", "[Jelaskan deviasi bila ada]"],
        ["Lingkup", "Terkendali", "[Perubahan lingkup yang disetujui]"],
        ["Anggaran", "Terkendali", "[Realisasi dibanding rencana]"],
        ["Kualitas", "Dalam verifikasi", "[Hasil pemeriksaan terakhir]"],
      ]),
      h(2, "Capaian milestone"),
      table([
        ["Milestone", "Target", "Realisasi", "Progres"],
        ["Persiapan dan desain", "[Tanggal]", "[Tanggal]", "100%"],
        ["Pelaksanaan utama", "[Tanggal]", "[Tanggal]", "[0]%"],
        ["Pengujian dan serah terima", "[Tanggal]", "[Tanggal]", "[0]%"],
      ]),
      h(2, "Risiko dan mitigasi"),
      bullets([
        "Risiko keterlambatan persetujuan — siapkan dokumen pendukung dan jadwalkan validasi lebih awal.",
        "Risiko keterbatasan sumber daya — petakan kebutuhan personel per tahapan dan siapkan sumber cadangan.",
        "Risiko perubahan kebutuhan — gunakan formulir perubahan lingkup dan dokumentasikan persetujuannya.",
      ]),
      h(2, "Rencana dua pekan berikutnya"),
      ordered(["Validasi keluaran tahap berjalan bersama pengguna.", "Pemutakhiran jadwal dan baseline biaya.", "Koordinasi penyelesaian isu berprioritas tinggi."]),
      h(2, "Keputusan yang dibutuhkan"),
      p("Tuliskan keputusan, pihak yang berwenang, serta tanggal keputusan paling lambat agar tidak memengaruhi jadwal proyek."),
    ),
  },
  {
    id: "internal-audit",
    name: "Audit internal",
    description: "Ruang lingkup, temuan, bukti, dan rekomendasi.",
    title: "Laporan Audit Internal",
    category: "Audit & Kepatuhan",
    department: "Audit Internal",
    summary: "Dokumentasi hasil pemeriksaan, tingkat risiko temuan, rekomendasi, dan komitmen tindak lanjut.",
    tags: ["audit", "kepatuhan"],
    accent: "#e36b45",
    content: doc(
      h(1, "Laporan Audit Internal"),
      table([
        ["Informasi audit", "Keterangan"],
        ["Objek / unit", "[Unit yang diperiksa]"],
        ["Periode audit", "[Tanggal mulai–selesai]"],
        ["Ketua tim", "[Nama ketua tim]"],
        ["Referensi", "[Kebijakan, SOP, atau regulasi]"],
      ]),
      h(2, "1. Tujuan dan ruang lingkup"),
      p("Audit bertujuan menilai kecukupan desain pengendalian dan efektivitas pelaksanaannya. Ruang lingkup mencakup proses, dokumen, sampel transaksi, dan periode yang diperiksa."),
      h(2, "2. Ringkasan hasil"),
      p("Secara umum pengendalian telah tersedia. Temuan dan rekomendasi berikut disusun untuk memperkuat konsistensi pelaksanaan serta ketertiban bukti pendukung."),
      h(2, "3. Rincian temuan"),
      table([
        ["Kode", "Temuan dan kriteria", "Risiko", "Rekomendasi"],
        ["A-01", "[Uraikan kondisi, kriteria, penyebab, dan bukti]", "Tinggi", "[Tindakan korektif]"],
        ["A-02", "[Uraikan kondisi, kriteria, penyebab, dan bukti]", "Sedang", "[Tindakan korektif]"],
        ["A-03", "[Uraikan kondisi, kriteria, penyebab, dan bukti]", "Rendah", "[Tindakan korektif]"],
      ]),
      h(2, "4. Rencana tindak lanjut"),
      table([
        ["Kode temuan", "Rencana auditee", "Penanggung jawab", "Target selesai"],
        ["A-01", "[Rencana tindakan]", "[Nama / jabatan]", "[Tanggal]"],
        ["A-02", "[Rencana tindakan]", "[Nama / jabatan]", "[Tanggal]"],
        ["A-03", "[Rencana tindakan]", "[Nama / jabatan]", "[Tanggal]"],
      ]),
      h(2, "5. Pernyataan penutup"),
      p("Tim audit akan melakukan pemantauan tindak lanjut dan memverifikasi bukti penyelesaian sesuai jadwal yang disepakati."),
    ),
  },
];

export function getTemplate(id?: string) {
  return documentTemplates.find((template) => template.id === id) ?? documentTemplates[0];
}
