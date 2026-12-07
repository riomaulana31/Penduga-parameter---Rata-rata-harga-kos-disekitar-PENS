(function (global) {
  'use strict';

  const KOLOM_WAJIB = ['id', 'subarea', 'harga_per_bulan', 'tipe', 'fasilitas', 'jarak_kampus_m'];

  // Memecah satu baris CSV dengan menghormati tanda kutip ganda
  function pecahBarisCsv(baris, pemisah) {
    const hasil = [];
    let nilai = '';
    let dalamKutip = false;

    for (let i = 0; i < baris.length; i++) {
      const ch = baris[i];
      if (ch === '"') {
        if (dalamKutip && baris[i + 1] === '"') {
          nilai += '"';
          i++;
        } else {
          dalamKutip = !dalamKutip;
        }
      } else if (ch === pemisah && !dalamKutip) {
        hasil.push(nilai.trim());
        nilai = '';
      } else {
        nilai += ch;
      }
    }
    hasil.push(nilai.trim());
    return hasil;
  }

  // Mem-parsing dan memvalidasi teks CSV menjadi daftar objek data kos
  function parseCsvKos(teksCsv) {
    if (typeof teksCsv !== 'string' || teksCsv.trim() === '') {
      return {
        valid: false,
        pesanError: 'Berkas CSV kosong atau tidak dapat dibaca.',
        data: []
      };
    }

    const barisMentah = teksCsv
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .filter(function (b) { return b.trim() !== ''; });

    if (barisMentah.length < 2) {
      return {
        valid: false,
        pesanError: 'CSV harus berisi baris judul kolom dan minimal 1 baris data.',
        data: []
      };
    }

    const pemisah = barisMentah[0].indexOf(';') !== -1 && barisMentah[0].indexOf(',') === -1 ? ';' : ',';
    const header = pecahBarisCsv(barisMentah[0], pemisah).map(function (h) {
      return h.toLowerCase();
    });

    const kolomHilang = KOLOM_WAJIB.filter(function (k) {
      return header.indexOf(k) === -1;
    });
    if (kolomHilang.length > 0) {
      return {
        valid: false,
        pesanError: 'Kolom wajib tidak ditemukan: ' + kolomHilang.join(', ') + '.',
        data: []
      };
    }

    const indeks = {};
    for (let i = 0; i < KOLOM_WAJIB.length; i++) {
      indeks[KOLOM_WAJIB[i]] = header.indexOf(KOLOM_WAJIB[i]);
    }

    const data = [];
    for (let r = 1; r < barisMentah.length; r++) {
      const nomorBaris = r + 1;
      const sel = pecahBarisCsv(barisMentah[r], pemisah);

      if (sel.length < KOLOM_WAJIB.length) {
        return {
          valid: false,
          pesanError: 'Baris ' + nomorBaris + ': jumlah kolom kurang dari ' + KOLOM_WAJIB.length + '.',
          data: []
        };
      }

      for (let k = 0; k < KOLOM_WAJIB.length; k++) {
        const namaKolom = KOLOM_WAJIB[k];
        const nilaiSel = sel[indeks[namaKolom]];
        if (nilaiSel === undefined || nilaiSel === '') {
          return {
            valid: false,
            pesanError: 'Baris ' + nomorBaris + ', kolom "' + namaKolom + '": nilai tidak boleh kosong.',
            data: []
          };
        }
      }

      const hargaTeks = sel[indeks.harga_per_bulan].replace(/\./g, '').replace(/[^0-9-]/g, '');
      const harga = Number(hargaTeks);
      if (!Number.isFinite(harga) || harga <= 0) {
        return {
          valid: false,
          pesanError: 'Baris ' + nomorBaris + ', kolom "harga_per_bulan": harus berupa angka positif (ditemukan "' + sel[indeks.harga_per_bulan] + '").',
          data: []
        };
      }

      const jarak = Number(sel[indeks.jarak_kampus_m]);
      if (!Number.isFinite(jarak) || jarak < 0) {
        return {
          valid: false,
          pesanError: 'Baris ' + nomorBaris + ', kolom "jarak_kampus_m": harus berupa angka tidak negatif.',
          data: []
        };
      }

      const fasilitasMentah = sel[indeks.fasilitas].toLowerCase();
      let fasilitas = sel[indeks.fasilitas];
      if (fasilitasMentah === 'ac') fasilitas = 'AC';
      else if (fasilitasMentah === 'non-ac' || fasilitasMentah === 'non ac') fasilitas = 'non-AC';

      const tipe = sel[indeks.tipe].toLowerCase();

      data.push({
        id: sel[indeks.id],
        subarea: sel[indeks.subarea],
        harga_per_bulan: Math.round(harga),
        tipe: tipe,
        fasilitas: fasilitas,
        jarak_kampus_m: Math.round(jarak)
      });
    }

    return {
      valid: true,
      pesanError: '',
      data: data
    };
  }

  // Membuat isi template CSV untuk diunduh mahasiswa
  function buatTemplateCsv() {
    const baris = [
      'id,subarea,harga_per_bulan,tipe,fasilitas,jarak_kampus_m',
      '1,Keputih,750000,putra,non-AC,350',
      '2,Gebang,1200000,putri,AC,280',
      '3,Sukolilo,950000,campur,AC,620'
    ];
    return baris.join('\n');
  }

  // Mengekspor tabel hasil selang kepercayaan ke format CSV
  function eksporHasilCsv(daftarHasil, metode, tingkatPersen) {
    const baris = [
      'kelompok,metode,tingkat_kepercayaan,n,rata_rata,simpangan_baku,nilai_kritis,margin_error,batas_bawah,batas_atas'
    ];
    for (let i = 0; i < daftarHasil.length; i++) {
      const h = daftarHasil[i];
      baris.push([
        '"' + String(h.kelompok).replace(/"/g, '""') + '"',
        metode,
        tingkatPersen + '%',
        h.n,
        Math.round(h.rataRata),
        Number.isFinite(h.simpanganBaku) ? Math.round(h.simpanganBaku) : '',
        Number.isFinite(h.nilaiKritis) ? h.nilaiKritis.toFixed(4) : '',
        Number.isFinite(h.margin) ? Math.round(h.margin) : '',
        Number.isFinite(h.bawah) ? Math.round(h.bawah) : '',
        Number.isFinite(h.atas) ? Math.round(h.atas) : ''
      ].join(','));
    }
    return baris.join('\n');
  }

  global.CsvKos = {
    parseCsvKos: parseCsvKos,
    buatTemplateCsv: buatTemplateCsv,
    eksporHasilCsv: eksporHasilCsv
  };
})(window);
