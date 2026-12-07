# Panduan Mahasiswa: Memahami Kode, Rumus, dan Publikasi

Panduan ini disusun agar mahasiswa dapat membaca alur kode dengan mudah, menjelaskan perhitungan ke dosen saat presentasi, mengganti data contoh dengan data survei asli, dan memublikasikan situs ke internet.

---

## 1. Peta Berkas dan Fungsi

Aplikasi berjalan sepenuhnya di sisi klien dengan urutan tag `<script>` pada `index.html`:

1. `js/estimasi.js` (inti matematika, tidak menyentuh DOM):
   - `hitungRataRata(data)`: menghitung rata-rata sampel.
   - `hitungSimpanganBaku(data)`: menghitung simpangan baku sampel dengan pembagi `n - 1`.
   - `pendugaTitik(data)`: mengembalikan `{ n, rataRata, ragam, simpanganBaku }`.
   - `nilaiZ(tingkatKepercayaan)`: menghitung nilai kritis `Z(α/2)` memakai aproksimasi invers normal baku Acklam.
   - `nilaiT(tingkatKepercayaan, derajatBebas)`: menghitung nilai kritis `t(α/2, v)` memakai metode bagi dua (bisection) pada CDF distribusi t.
   - `selangZ(xBar, sigma, n, tingkat)`: menghitung selang kepercayaan saat σ diketahui.
   - `selangT(xBar, s, n, tingkat)`: menghitung selang kepercayaan saat σ tidak diketahui.
   - `selangProporsi(x, n, tingkat)`: menghitung selang kepercayaan proporsi.
   - `formatRupiah(angka)` & `buatInterpretasi(...)`: memformat angka rupiah dan menyusun kalimat kesimpulan.
2. `js/data.js`: menyimpan array `DATA_KOS_DUMMY` berisi 90 baris data contoh (42 AC, 48 non-AC).
3. `js/csv.js`: fungsi `parseCsvKos` untuk membaca dan memvalidasi unggahan CSV, `buatTemplateCsv`, dan `eksporHasilCsv`.
4. `js/grafik.js`: menggambar 4 grafik SVG secara langsung (`gambarGrafikSelang`, `gambarHistogram`, `gambarBoxplot`, `gambarKurvaDistribusi`).
5. `js/simulator.js`: membangkitkan sampel acak berdistribusi normal (Box-Muller) dan menganimasikan 100 selang serta menghitung cakupan 1.000 ulangan.
6. `js/app.js`: menghubungkan kontrol input, tab, filter tabel, tooltip grafik, dan `localStorage`.

---

## 2. Penjelasan Tiap Rumus dengan Contoh Angka

### A. Penduga Titik
Misalkan diambil 5 data harga kos non-AC (dalam ribu rupiah): `500, 600, 650, 700, 800`.
- Rata-rata sampel (`x̄`): `(500 + 600 + 650 + 700 + 800) / 5 = 650` (Rp650.000).
- Simpangan baku sampel (`s`):
  `s = √[((500-650)² + (600-650)² + (650-650)² + (700-650)² + (800-650)²) / (5 - 1)]`
  `s = √[(22500 + 2500 + 0 + 2500 + 22500) / 4] = √12500 ≈ 111,8` (Rp111.803).

### B. Selang Kepercayaan Rata-rata (σ diketahui, Uji Z)
Rumus: `x̄ ± Z(α/2) · (σ / √n)`
Contoh soal slide dosen: `x̄ = 3,6`, `σ = 0,3`, `n = 36`, tingkat kepercayaan `95%` (`Z = 1,960`):
- Galat baku: `0,3 / √36 = 0,05`
- Margin error: `1,960 × 0,05 = 0,098`
- Selang kepercayaan: `3,6 - 0,098 = 3,502` sampai `3,6 + 0,098 = 3,698` (sekitar `3,50` sampai `3,70`).

### C. Selang Kepercayaan Rata-rata (σ tidak diketahui, t-Student)
Rumus: `x̄ ± t(α/2, v) · (s / √n)` dengan `v = n - 1`.
Contoh soal slide dosen: data `[9.8, 10.2, 10.4, 9.8, 10, 10.2, 9.6]` (`n = 7`, `v = 6`), tingkat kepercayaan `95%`:
- `x̄ = 10`, `s ≈ 0,2828`
- `t(0,025, 6) ≈ 2,4469`
- Margin error: `2,4469 × (0,2828 / √7) ≈ 0,2615`
- Selang kepercayaan: `10 - 0,2615 = 9,74` sampai `10 + 0,2615 = 10,26`.

### D. Selang Kepercayaan Proporsi
Rumus: `p̂ ± Z(α/2) · √(p̂(1 - p̂) / n)` dengan `p̂ = x / n`.
Contoh: dari `n = 90` kos, terdapat `x = 36` kos di bawah Rp800.000 (`p̂ = 36/90 = 0,40`), tingkat `95%` (`Z = 1,960`):
- Margin error: `1,960 × √(0,40 × 0,60 / 90) ≈ 0,101` (10,1%)
- Selang: `29,9%` sampai `50,1%`.

---

## 3. Alur Data dari Unggah CSV sampai Grafik

1. Pengguna memilih atau menyeret berkas `.csv` pada tab **Data**.
2. `FileReader` di `js/app.js` membaca isi teks berkas secara lokal di peramban.
3. `CsvKos.parseCsvKos` di `js/csv.js` memeriksa 6 kolom wajib (`id, subarea, harga_per_bulan, tipe, fasilitas, jarak_kampus_m`) serta memastikan tidak ada sel kosong atau harga bukan angka. Jika gagal, baris dan kolom yang salah langsung ditampilkan.
4. Jika valid, `state.dataAktif` diganti dengan data baru, lalu seluruh tab (`Selang Kepercayaan`, `Ringkasan`, `Data`, `Proporsi`) menghitung ulang lewat `Estimasi` dan menggambar ulang SVG lewat `GrafikKos`.

---

## 4. Cara Mengganti Data Dummy dengan Data Survei Asli

Ada dua cara:
1. **Langsung lewat antarmuka (tanpa ubah kode):** buka tab **Data**, klik **Unduh template CSV**, isi hasil survei Anda di Excel/Google Sheets, simpan sebagai `.csv` (koma atau titik koma), lalu unggah kembali.
2. **Permanen di kode:** buka `js/data.js`, lalu ganti isi array `DATA_KOS_DUMMY` dengan baris data survei Anda mengikuti format objek yang sama. Jangan lupa perbarui teks keterangan di `index.html` (`#banner-sumber-data`) bila sudah memakai data survei permanen.

---

## 5. Cara Publikasi ke Netlify dan Vercel

Karena situs ini murni HTML, CSS, dan JavaScript tanpa langkah build:

### Netlify (Drag-and-Drop)
1. Masuk ke [app.netlify.com](https://app.netlify.com).
2. Buka menu **Sites**, lalu seret seluruh folder proyek (yang berisi `index.html`, `style.css`, `js/`, dan berkas lainnya) ke kotak unggah **Drag and drop your site output folder here**.
3. Tunggu beberapa detik hingga tautan situs aktif tersedia.

### Vercel
1. Unggah folder proyek ke repositori GitHub, atau pasang Vercel CLI (`npm i -g vercel`).
2. Jika memakai dasbor Vercel: klik **Add New Project**, pilih repositori Anda, biarkan **Framework Preset** pada `Other`, kosongkan **Build Command**, biarkan **Output Directory** kosong (akar proyek), lalu klik **Deploy**.
3. Jika memakai CLI: jalankan `vercel --prod` di dalam folder proyek.
