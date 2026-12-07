# DESIGN.md : Arahan Visual Proyek Pendugaan Parameter (Neumorphism)

**Design Read:** Dashboard analitik editorial bergaya Neumorphism (Soft UI) untuk mahasiswa dan dosen mata kuliah Statistik & Probabilitas, dengan permukaan satu nada yang tenang, taktil, dan kontras teks tinggi.

**Dial Liveliness:** `Dial: ENERGY 1 / RHYTHM 2 / MOTION 2`
- **ENERGY 1 (Tenang):** Fokus pada keterbacaan data, angka, dan grafik statistik tanpa hiasan mencolok.
- **RHYTHM 2 (Terstruktur dengan variasi):** Tata letak menggabungkan kontrol segmen cekung, kartu metrik timbul, grafik utama berlebar penuh, serta bagian analisis dua kolom.
- **MOTION 2 (Terarah & Halus):** Menggunakan **GSAP** untuk transisi antar-tab, kemunculan kartu hasil, dan buka-tutup langkah hitungan, serta **Lenis** untuk gulir halus (dinonaktifkan otomatis saat `prefers-reduced-motion: reduce`).

---

## 1. Palet Warna (Terkunci & Terverifikasi WCAG AA)

- **Latar & Permukaan Satu Nada (Abu-Krem Hangat):** `#ECE9E2` — dipakai seragam pada `body`, kartu, panel kontrol, dan tombol agar efek bayangan timbul dan cekung menyatu alami (tidak memakai `#FFFFFF` sebagai latar kartu).
- **Permukaan Sekunder Halus (Header Tabel):** `#E3DFD6`
- **Teks Utama (Biru Tua):** `#0B1F4B` — kontras `13.20:1` terhadap `#ECE9E2`.
- **Teks Sekunder:** `#334366` — kontras `8.11:1` terhadap `#ECE9E2` untuk label, catatan rumus, dan keterangan sumbu.
- **Aksen Tunggal (Kuning):** `#F2C200` — dipakai hemat hanya pada garis atas tajuk, indikator tab aktif, titik penduga `x̄` pada grafik, dan tombol `Lihat langkah hitungan` (teks di atas `#F2C200` wajib `#0B1F4B`, kontras `9.52:1`).
- **Warna Makna Statistik (HANYA untuk arti statistik & galat):**
  - **Hijau (`#136F43`):** selang kepercayaan memuat parameter `μ` (`5.12:1` pada `#ECE9E2`).
  - **Merah (`#B42318`):** selang kepercayaan meleset serta pesan galat (`5.42:1` pada `#ECE9E2`).

---

## 2. Sistem Bayangan Neumorphism (Dual Shadow)

- **Tujuan (R-12):** Bayangan ganda dipakai sebagai penanda hierarki taktil (permukaan timbul untuk area baca/grafik, permukaan cekung untuk area input/pilihan), menggantikan garis batas keras.
- **Timbul (Extruded)** untuk `.kartu-grafik`, `.kartu-panel`, `.kartu-metrik`, `.bilah-kontrol-utama`, dan `.bilah-kontrol`:
  `box-shadow: 6px 6px 14px rgba(163, 158, 146, 0.45), -6px -6px 14px rgba(255, 255, 255, 0.85);`
  `border: 1px solid rgba(255, 255, 255, 0.5); border-radius: 14px;`
- **Cekung (Inset)** untuk `.kontrol-segmen`, input angka, `select`, `.zona-unggah`, dan `.rumus-math`:
  `box-shadow: inset 3px 3px 7px rgba(163, 158, 146, 0.45), inset -3px -3px 7px rgba(255, 255, 255, 0.85);`
- **Aktif / Ditekan:** Tombol aktif (`.tombol-segmen.aktif`, `.tombol-tab.aktif`, `button:active`) menampilkan status cekung atau kontras `#0B1F4B` agar posisi aktif terbaca jelas.

---

## 3. Tipografi, Aksesibilitas, & Responsivitas

- **Font Judul:** `Fraunces` (fallback: `Georgia, "Times New Roman", serif`).
- **Font Isi & Kontrol:** `Plus Jakarta Sans` (fallback: `"Segoe UI", system-ui, sans-serif`).
- **Font Angka & Rumus:** `IBM Plex Mono` (fallback: `ui-monospace, Consolas, monospace`) dengan `font-variant-numeric: tabular-nums`.
- **Aksesibilitas:** `:focus-visible` wajib memakai `outline: 3px solid #0B1F4B`, target sentuh minimal `44px`, tanpa horizontal overflow pada ponsel (`<= 640px`), tanpa emoji dan tanpa em dash (`—`).
