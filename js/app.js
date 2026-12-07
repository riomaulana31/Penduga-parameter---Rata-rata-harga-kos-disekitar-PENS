(function () {
  'use strict';

  const E = window.Estimasi;
  const G = window.GrafikKos;
  const C = window.CsvKos;
  const S = window.SimulatorKos;

  const KUNCI_SIMPAN = 'pens_kos_pengaturan_v1';

  const state = {
    dataAktif: window.DATA_KOS_DUMMY.slice(),
    pakaiDummy: true,
    tingkat: 0.95,
    kelompokBy: 'fasilitas',
    metode: 't',
    sigmaManual: 250000,
    tabAktif: 'selang',
    tampilLangkah: false,
    kelompokLangkah: '',
    sorotBagian: '',
    lebarKelasHistogram: 200000,
    urutKolom: 'id',
    urutArah: 'asc',
    batalAnimasiSim: null
  };

  function hormatiGerak() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function animasiMasukPanel(panelEl) {
    if (!window.gsap || hormatiGerak() || !panelEl) return;
    const kartu = panelEl.querySelectorAll('.kartu-grafik, .kartu-panel, .kartu-metrik, .bilah-kontrol-utama, .bilah-kontrol');
    if (kartu.length === 0) return;
    window.gsap.killTweensOf(kartu);
    window.gsap.fromTo(
      kartu,
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.24, stagger: 0.04, ease: 'power2.out', clearProps: 'transform,opacity' }
    );
  }

  function inisialisasiLenis() {
    if (!window.Lenis || hormatiGerak()) return;
    const lenis = new window.Lenis({
      lerp: 0.12,
      smoothWheel: true
    });
    function raf(time) {
      lenis.raf(time);
      window.requestAnimationFrame(raf);
    }
    window.requestAnimationFrame(raf);
  }

  function sinkronSegmen() {
    document.querySelectorAll('#segmen-tingkat .tombol-segmen').forEach(function (btn) {
      const cocok = Number(btn.getAttribute('data-tingkat')) === state.tingkat;
      btn.classList.toggle('aktif', cocok);
      btn.setAttribute('aria-pressed', cocok ? 'true' : 'false');
    });
    document.querySelectorAll('#segmen-metode .tombol-segmen').forEach(function (btn) {
      const cocok = btn.getAttribute('data-metode') === state.metode;
      btn.classList.toggle('aktif', cocok);
      btn.setAttribute('aria-pressed', cocok ? 'true' : 'false');
    });
  }

  function muatPengaturan() {
    try {
      const mentah = window.localStorage.getItem(KUNCI_SIMPAN);
      if (!mentah) return;
      const obj = JSON.parse(mentah);
      if (obj && typeof obj === 'object') {
        if ([0.9, 0.95, 0.99].indexOf(obj.tingkat) !== -1) state.tingkat = obj.tingkat;
        if (['fasilitas', 'subarea', 'tipe'].indexOf(obj.kelompokBy) !== -1) state.kelompokBy = obj.kelompokBy;
        if (['t', 'Z'].indexOf(obj.metode) !== -1) state.metode = obj.metode;
        if (typeof obj.sigmaManual === 'number' && obj.sigmaManual > 0) state.sigmaManual = obj.sigmaManual;
      }
    } catch (e) {
      // Abaikan jika penyimpanan lokal diblokir oleh peramban
    }
  }

  function simpanPengaturan() {
    try {
      window.localStorage.setItem(KUNCI_SIMPAN, JSON.stringify({
        tingkat: state.tingkat,
        kelompokBy: state.kelompokBy,
        metode: state.metode,
        sigmaManual: state.sigmaManual
      }));
    } catch (e) {
      // Abaikan jika kuota habis atau akses penyimpanan diblokir
    }
  }

  function kelompokkanData(data, kolom) {
    const peta = {};
    for (let i = 0; i < data.length; i++) {
      const kunci = String(data[i][kolom]);
      if (!peta[kunci]) peta[kunci] = [];
      peta[kunci].push(data[i].harga_per_bulan);
    }
    return Object.keys(peta).sort().map(function (nama) {
      return { nama: nama, nilai: peta[nama] };
    });
  }

  function hitungHasilSelang() {
    const daftarKelompok = kelompokkanData(state.dataAktif, state.kelompokBy);
    const hasil = [];

    for (let i = 0; i < daftarKelompok.length; i++) {
      const k = daftarKelompok[i];
      const titik = E.pendugaTitik(k.nilai);
      let selang;

      if (state.metode === 'Z') {
        selang = E.selangZ(titik.rataRata, state.sigmaManual, titik.n, state.tingkat);
        hasil.push({
          kelompok: k.nama,
          n: titik.n,
          rataRata: titik.rataRata,
          simpanganBaku: titik.simpanganBaku,
          sigmaPakai: state.sigmaManual,
          nilaiKritis: selang.nilaiKritis,
          margin: selang.margin,
          bawah: selang.bawah,
          atas: selang.atas,
          derajatBebas: null,
          cukup: titik.n >= 1
        });
      } else {
        selang = E.selangT(titik.rataRata, titik.simpanganBaku, titik.n, state.tingkat);
        hasil.push({
          kelompok: k.nama,
          n: titik.n,
          rataRata: titik.rataRata,
          simpanganBaku: titik.simpanganBaku,
          sigmaPakai: null,
          nilaiKritis: selang.nilaiKritis,
          margin: selang.margin,
          bawah: selang.bawah,
          atas: selang.atas,
          derajatBebas: selang.derajatBebas,
          cukup: titik.n >= 2
        });
      }
    }
    return hasil;
  }

  function renderLangkahHitungan(daftarHasil) {
    const panel = document.getElementById('panel-langkah-hitungan');
    const pilih = document.getElementById('pilih-kelompok-langkah');
    const daftarEl = document.getElementById('daftar-langkah-hitungan');

    panel.hidden = !state.tampilLangkah;
    if (!state.tampilLangkah) return;

    const valid = daftarHasil.filter(function (h) { return h.cukup; });
    if (valid.length === 0) {
      pilih.innerHTML = '';
      daftarEl.innerHTML = '<li>Data kelompok belum mencukupi untuk menghitung langkah.</li>';
      return;
    }

    if (!valid.some(function (h) { return h.kelompok === state.kelompokLangkah; })) {
      state.kelompokLangkah = valid[0].kelompok;
    }

    pilih.innerHTML = valid.map(function (h) {
      return '<option value="' + h.kelompok + '"' +
        (h.kelompok === state.kelompokLangkah ? ' selected' : '') + '>' +
        h.kelompok + '</option>';
    }).join('');

    const h = valid.find(function (item) { return item.kelompok === state.kelompokLangkah; }) || valid[0];
    const pembagi = state.metode === 'Z' ? h.sigmaPakai : h.simpanganBaku;
    const galatBaku = pembagi / Math.sqrt(h.n);
    const labelSimp = state.metode === 'Z' ? 'σ' : 's';
    const labelKritis = state.metode === 'Z' ? 'Z(α/2)' : 't(α/2, v=' + h.derajatBebas + ')';

    const langkah = [
      {
        bagian: 'xBar',
        teks: 'Hitung rata-rata sampel: x̄ = ' + E.formatRupiah(h.rataRata) + ' (dari n = ' + h.n + ' kos).'
      },
      {
        bagian: 'margin',
        teks: 'Hitung galat baku: ' + labelSimp + '/√n = ' + E.formatRupiah(pembagi) + ' / √' + h.n + ' = ' + E.formatRupiah(galatBaku) + '.'
      },
      {
        bagian: 'margin',
        teks: 'Tentukan nilai kritis ' + labelKritis + ' = ' + h.nilaiKritis.toFixed(4) + '.'
      },
      {
        bagian: 'margin',
        teks: 'Hitung margin error: E = ' + h.nilaiKritis.toFixed(4) + ' × ' + E.formatRupiah(galatBaku) + ' = ' + E.formatRupiah(h.margin) + '.'
      },
      {
        bagian: 'batas',
        teks: 'Bentuk selang: [' + E.formatRupiah(h.rataRata) + ' - ' + E.formatRupiah(h.margin) + ', ' +
          E.formatRupiah(h.rataRata) + ' + ' + E.formatRupiah(h.margin) + '] = [' +
          E.formatRupiah(h.bawah) + ', ' + E.formatRupiah(h.atas) + '].'
      }
    ];

    daftarEl.innerHTML = '';
    for (let i = 0; i < langkah.length; i++) {
      const li = document.createElement('li');
      li.className = 'item-langkah';
      li.tabIndex = 0;
      li.textContent = langkah[i].teks;

      (function (bagian) {
        function aktifkanSorot() {
          state.sorotBagian = bagian;
          gambarUlangGrafikSelang(daftarHasil);
        }
        function matikanSorot() {
          state.sorotBagian = '';
          gambarUlangGrafikSelang(daftarHasil);
        }
        li.addEventListener('mouseenter', aktifkanSorot);
        li.addEventListener('mouseleave', matikanSorot);
        li.addEventListener('focus', aktifkanSorot);
        li.addEventListener('blur', matikanSorot);
      })(langkah[i].bagian);

      daftarEl.appendChild(li);
    }

    if (window.gsap && !hormatiGerak()) {
      window.gsap.fromTo(
        daftarEl.children,
        { opacity: 0, x: -6 },
        { opacity: 1, x: 0, duration: 0.2, stagger: 0.035, ease: 'power2.out', clearProps: 'transform,opacity' }
      );
    }
  }

  function gambarUlangGrafikSelang(daftarHasil) {
    G.gambarGrafikSelang(document.getElementById('svg-grafik-selang'), {
      daftar: daftarHasil.filter(function (h) { return h.cukup; }),
      tooltipEl: document.getElementById('tooltip-selang'),
      wadahEl: document.getElementById('wadah-grafik-selang'),
      sorotBagian: state.sorotBagian,
      kelompokSorot: state.tampilLangkah ? state.kelompokLangkah : ''
    });
  }

  function renderTabSelang() {
    const errorEl = document.getElementById('pesan-selang-error');
    const warningEl = document.getElementById('peringatan-sampel-kecil');
    const wadahSigma = document.getElementById('wadah-sigma-manual');

    wadahSigma.hidden = state.metode !== 'Z';

    if (state.metode === 'Z' && (!Number.isFinite(state.sigmaManual) || state.sigmaManual <= 0)) {
      errorEl.hidden = false;
      errorEl.textContent = 'Nilai σ populasi harus berupa angka positif lebih dari 0.';
      return;
    }
    errorEl.hidden = true;

    const daftarHasil = hitungHasilSelang();
    const kelompokKecil = daftarHasil.filter(function (h) { return h.n < 30; });
    if (kelompokKecil.length > 0) {
      warningEl.hidden = false;
      warningEl.textContent = 'Peringatan: kelompok ' +
        kelompokKecil.map(function (k) { return k.kelompok + ' (n=' + k.n + ')'; }).join(', ') +
        ' memiliki jumlah sampel kurang dari 30. Keakuratan selang bergantung pada asumsi kenormalan sebaran data.';
    } else {
      warningEl.hidden = true;
    }

    gambarUlangGrafikSelang(daftarHasil);
    renderLangkahHitungan(daftarHasil);

    const tbody = document.getElementById('tabel-hasil-selang');
    tbody.innerHTML = '';
    for (let i = 0; i < daftarHasil.length; i++) {
      const h = daftarHasil[i];
      const tr = document.createElement('tr');
      if (!h.cukup) {
        tr.innerHTML =
          '<td>' + h.kelompok + '</td>' +
          '<td class="angka">' + h.n + '</td>' +
          '<td colspan="6">Jumlah sampel kurang dari 2, selang t tidak dapat dihitung.</td>';
      } else {
        tr.innerHTML =
          '<td>' + h.kelompok + '</td>' +
          '<td class="angka">' + h.n + '</td>' +
          '<td class="angka">' + E.formatRupiah(h.rataRata) + '</td>' +
          '<td class="angka">' + (Number.isFinite(h.simpanganBaku) ? E.formatRupiah(h.simpanganBaku) : '-') + '</td>' +
          '<td class="angka">' + h.nilaiKritis.toFixed(3) + '</td>' +
          '<td class="angka">' + E.formatRupiah(h.margin) + '</td>' +
          '<td class="angka">' + E.formatRupiah(h.bawah) + '</td>' +
          '<td class="angka">' + E.formatRupiah(h.atas) + '</td>';
      }
      tbody.appendChild(tr);
    }

    const wadahInterp = document.getElementById('daftar-interpretasi');
    wadahInterp.innerHTML = '';
    const valid = daftarHasil.filter(function (h) { return h.cukup; });
    for (let i = 0; i < valid.length; i++) {
      const div = document.createElement('div');
      div.className = 'kartu-interpretasi';
      div.textContent = E.buatInterpretasi(valid[i].kelompok, state.tingkat, valid[i].bawah, valid[i].atas);
      wadahInterp.appendChild(div);
    }

    const bandingEl = document.getElementById('indikasi-perbandingan');
    if (valid.length >= 2) {
      let adaTerpisah = false;
      for (let i = 0; i < valid.length; i++) {
        for (let j = i + 1; j < valid.length; j++) {
          if (valid[i].atas < valid[j].bawah || valid[j].atas < valid[i].bawah) {
            adaTerpisah = true;
          }
        }
      }
      bandingEl.innerHTML =
        '<strong>' +
        (adaTerpisah
          ? 'Ada indikasi perbedaan rata-rata harga antar kelompok (terdapat selang yang tidak tumpang tindih).'
          : 'Belum ada indikasi kuat perbedaan rata-rata harga (selang masih tumpang tindih).') +
        '</strong><br><span class="keterangan-kecil">Catatan: pemeriksaan tumpang tindih selang merupakan indikasi kasar, bukan uji hipotesis formal.</span>';
    } else {
      bandingEl.textContent = 'Minimal diperlukan dua kelompok dengan data cukup untuk melihat perbandingan.';
    }
  }

  function renderTabRingkasan() {
    const hargaList = state.dataAktif.map(function (d) { return d.harga_per_bulan; });
    const titik = E.pendugaTitik(hargaList);

    document.getElementById('metrik-n').textContent = String(titik.n);
    document.getElementById('metrik-rata').textContent = E.formatRupiah(titik.rataRata);
    document.getElementById('metrik-s').textContent = E.formatRupiah(titik.simpanganBaku);

    if (hargaList.length > 0) {
      const minH = Math.min.apply(null, hargaList);
      const maxH = Math.max.apply(null, hargaList);
      document.getElementById('metrik-rentang').textContent =
        E.formatRupiah(minH) + ' - ' + E.formatRupiah(maxH);
    } else {
      document.getElementById('metrik-rentang').textContent = '-';
    }

    const skew = E.hitungKemencengan(hargaList);
    const catatanEl = document.getElementById('catatan-kemencengan');
    if (Number.isFinite(skew) && skew > 0.25) {
      catatanEl.hidden = false;
      catatanEl.textContent = 'Catatan distribusi: sebaran harga miring ke kanan (koefisien kemencengan ' +
        skew.toFixed(2) + '). Sebagian kecil kos berharga tinggi menarik rata-rata lebih besar dari median.';
    } else {
      catatanEl.hidden = true;
    }

    document.getElementById('label-lebar-kelas').textContent = E.formatRupiah(state.lebarKelasHistogram);
    G.gambarHistogram(document.getElementById('svg-histogram'), {
      hargaList: hargaList,
      lebarKelas: state.lebarKelasHistogram,
      tooltipEl: document.getElementById('tooltip-histogram'),
      wadahEl: document.getElementById('wadah-histogram')
    });
  }

  function isiOpsiFilter() {
    function isiSelect(id, kolom, labelSemua) {
      const sel = document.getElementById(id);
      const nilaiLama = sel.value;
      const unik = [];
      for (let i = 0; i < state.dataAktif.length; i++) {
        const v = String(state.dataAktif[i][kolom]);
        if (unik.indexOf(v) === -1) unik.push(v);
      }
      unik.sort();
      sel.innerHTML = '<option value="semua">' + labelSemua + '</option>' +
        unik.map(function (v) { return '<option value="' + v + '">' + v + '</option>'; }).join('');
      if (unik.indexOf(nilaiLama) !== -1) sel.value = nilaiLama;
    }

    isiSelect('filter-subarea', 'subarea', 'Semua subarea');
    isiSelect('filter-tipe', 'tipe', 'Semua tipe');
    isiSelect('filter-fasilitas', 'fasilitas', 'Semua fasilitas');
  }

  function renderTabData() {
    const subarea = document.getElementById('filter-subarea').value;
    const tipe = document.getElementById('filter-tipe').value;
    const fasilitas = document.getElementById('filter-fasilitas').value;

    const tersaring = state.dataAktif.filter(function (d) {
      if (subarea !== 'semua' && d.subarea !== subarea) return false;
      if (tipe !== 'semua' && d.tipe !== tipe) return false;
      if (fasilitas !== 'semua' && d.fasilitas !== fasilitas) return false;
      return true;
    });

    tersaring.sort(function (a, b) {
      const va = a[state.urutKolom];
      const vb = b[state.urutKolom];
      let hasil = 0;
      if (typeof va === 'number' && typeof vb === 'number') {
        hasil = va - vb;
      } else {
        hasil = String(va).localeCompare(String(vb));
      }
      return state.urutArah === 'asc' ? hasil : -hasil;
    });

    document.getElementById('jumlah-baris-filter').textContent =
      'Menampilkan ' + tersaring.length + ' dari ' + state.dataAktif.length + ' baris data.';
    document.getElementById('pesan-data-kosong').hidden = tersaring.length > 0;

    const tbody = document.getElementById('tabel-isi-data');
    tbody.innerHTML = '';
    for (let i = 0; i < tersaring.length; i++) {
      const d = tersaring[i];
      const tr = document.createElement('tr');
      tr.innerHTML =
        '<td class="angka">' + d.id + '</td>' +
        '<td>' + d.subarea + '</td>' +
        '<td class="angka">' + E.formatRupiah(d.harga_per_bulan) + '</td>' +
        '<td>' + d.tipe + '</td>' +
        '<td>' + d.fasilitas + '</td>' +
        '<td class="angka">' + d.jarak_kampus_m + '</td>';
      tbody.appendChild(tr);
    }
  }

  function jalankanSimulasi100() {
    if (state.batalAnimasiSim) state.batalAnimasiSim();

    const mu = Number(document.getElementById('sim-mu').value);
    const sigma = Number(document.getElementById('sim-sigma').value);
    const n = Number(document.getElementById('sim-n').value);
    const tingkat = Number(document.getElementById('sim-tingkat').value) / 100;

    if (!Number.isFinite(mu) || !Number.isFinite(sigma) || sigma <= 0 || n < 2) return;

    const sim = S.jalankanSimulasi(mu, sigma, n, tingkat, 100);
    const penghitung = document.getElementById('penghitung-sim-live');
    const detailEl = document.getElementById('detail-selang-sim');
    detailEl.textContent = 'Klik atau tekan Enter pada salah satu garis selang untuk melihat rincian sampelnya.';

    state.batalAnimasiSim = S.gambarSimulasi100(document.getElementById('svg-simulator'), {
      hasil: sim.hasil,
      mu: mu,
      onProgres: function (memuat, total) {
        penghitung.textContent = memuat + ' dari ' + total + ' memuat μ';
      },
      onPilihSelang: function (item) {
        detailEl.innerHTML =
          '<strong>Sampel #' + item.indeks + '</strong> (' +
          (item.memuatMu ? 'Memuat μ' : 'Meleset dari μ') + ')<br>' +
          'x&#772; = ' + E.formatRupiah(item.rataRata) + ', s = ' + E.formatRupiah(item.simpanganBaku) + '<br>' +
          'Selang: [' + E.formatRupiah(item.bawah) + ', ' + E.formatRupiah(item.atas) + ']';
      }
    });
  }

  function aktifkanTab(namaTab) {
    state.tabAktif = namaTab;
    const semuaTab = document.querySelectorAll('.tombol-tab');
    const semuaPanel = document.querySelectorAll('.panel-tab');

    semuaTab.forEach(function (btn) {
      const cocok = btn.id === 'tab-' + namaTab;
      btn.classList.toggle('aktif', cocok);
      btn.setAttribute('aria-selected', cocok ? 'true' : 'false');
      btn.tabIndex = cocok ? 0 : -1;
    });

    semuaPanel.forEach(function (panel) {
      panel.hidden = panel.id !== 'panel-' + namaTab;
    });

    if (namaTab === 'selang') renderTabSelang();
    if (namaTab === 'ringkasan') renderTabRingkasan();
    if (namaTab === 'data') renderTabData();
    if (namaTab === 'simulator') jalankanSimulasi100();

    const panelAktif = document.getElementById('panel-' + namaTab);
    animasiMasukPanel(panelAktif);
  }

  function unduhTeks(namaBerkas, isi, tipeMime) {
    const blob = new Blob([isi], { type: tipeMime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = namaBerkas;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function prosesBerkasCsv(file) {
    const statusEl = document.getElementById('status-unggah-csv');
    statusEl.hidden = false;
    statusEl.className = 'kotak-status status-info';
    statusEl.textContent = 'Memuat berkas ' + file.name + '...';

    const reader = new FileReader();
    reader.onload = function (ev) {
      const hasil = C.parseCsvKos(String(ev.target.result || ''));
      if (!hasil.valid) {
        statusEl.className = 'kotak-status status-error';
        statusEl.textContent = 'Gagal memuat CSV: ' + hasil.pesanError;
        return;
      }

      state.dataAktif = hasil.data;
      state.pakaiDummy = false;
      document.getElementById('banner-sumber-data').innerHTML =
        '<span class="label-sumber">Sumber data aktif</span>' +
        '<strong>' + file.name + ' (' + hasil.data.length + ' kos)</strong>' +
        '<span class="sub-sumber">Data survei unggahan pengguna.</span>';
      statusEl.className = 'kotak-status status-berhasil';
      statusEl.textContent = 'Berhasil memuat ' + hasil.data.length + ' baris data dari ' + file.name + '.';

      isiOpsiFilter();
      renderTabData();
      renderTabSelang();
      renderTabRingkasan();
    };
    reader.onerror = function () {
      statusEl.className = 'kotak-status status-error';
      statusEl.textContent = 'Berkas gagal dibaca oleh peramban.';
    };
    reader.readAsText(file);
  }

  function pasangEvent() {
    // Navigasi tab klik & keyboard (ArrowLeft, ArrowRight, Home, End)
    const daftarTab = Array.prototype.slice.call(document.querySelectorAll('.tombol-tab'));
    daftarTab.forEach(function (btn, idx) {
      btn.addEventListener('click', function () {
        aktifkanTab(btn.id.replace('tab-', ''));
      });
      btn.addEventListener('keydown', function (e) {
        let targetIdx = idx;
        if (e.key === 'ArrowRight') targetIdx = (idx + 1) % daftarTab.length;
        else if (e.key === 'ArrowLeft') targetIdx = (idx - 1 + daftarTab.length) % daftarTab.length;
        else if (e.key === 'Home') targetIdx = 0;
        else if (e.key === 'End') targetIdx = daftarTab.length - 1;
        else return;

        e.preventDefault();
        daftarTab[targetIdx].focus();
        aktifkanTab(daftarTab[targetIdx].id.replace('tab-', ''));
      });
    });

    // Kontrol tab Selang Kepercayaan (segmen & pilihan)
    document.querySelectorAll('#segmen-tingkat .tombol-segmen').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.tingkat = Number(this.getAttribute('data-tingkat'));
        sinkronSegmen();
        simpanPengaturan();
        renderTabSelang();
      });
    });
    document.getElementById('pilih-kelompok').addEventListener('change', function (e) {
      state.kelompokBy = e.target.value;
      simpanPengaturan();
      renderTabSelang();
    });
    document.querySelectorAll('#segmen-metode .tombol-segmen').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.metode = this.getAttribute('data-metode');
        sinkronSegmen();
        simpanPengaturan();
        renderTabSelang();
      });
    });
    document.getElementById('input-sigma-manual').addEventListener('input', function (e) {
      state.sigmaManual = Number(e.target.value);
      simpanPengaturan();
      renderTabSelang();
    });

    document.getElementById('tombol-langkah').addEventListener('click', function () {
      state.tampilLangkah = !state.tampilLangkah;
      this.setAttribute('aria-expanded', state.tampilLangkah ? 'true' : 'false');
      renderTabSelang();
    });
    document.getElementById('pilih-kelompok-langkah').addEventListener('change', function (e) {
      state.kelompokLangkah = e.target.value;
      renderTabSelang();
    });

    document.getElementById('tombol-unduh-hasil').addEventListener('click', function () {
      const hasil = hitungHasilSelang().filter(function (h) { return h.cukup; });
      const csv = C.eksporHasilCsv(hasil, state.metode, Math.round(state.tingkat * 100));
      unduhTeks('hasil-selang-kepercayaan.csv', csv, 'text/csv;charset=utf-8');
    });

    // Kontrol tab Ringkasan
    document.getElementById('slider-lebar-kelas').addEventListener('input', function (e) {
      state.lebarKelasHistogram = Number(e.target.value);
      renderTabRingkasan();
    });

    // Kontrol tab Data
    ['filter-subarea', 'filter-tipe', 'filter-fasilitas'].forEach(function (id) {
      document.getElementById(id).addEventListener('change', renderTabData);
    });
    document.querySelectorAll('.tombol-urut').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const kol = this.getAttribute('data-kolom');
        if (state.urutKolom === kol) {
          state.urutArah = state.urutArah === 'asc' ? 'desc' : 'asc';
        } else {
          state.urutKolom = kol;
          state.urutArah = 'asc';
        }
        renderTabData();
      });
    });

    document.getElementById('tombol-unduh-template').addEventListener('click', function () {
      unduhTeks('template-data-kos-pens.csv', C.buatTemplateCsv(), 'text/csv;charset=utf-8');
    });
    document.getElementById('tombol-reset-dummy').addEventListener('click', function () {
      state.dataAktif = window.DATA_KOS_DUMMY.slice();
      state.pakaiDummy = true;
      document.getElementById('banner-sumber-data').innerHTML =
        '<span class="label-sumber">Sumber data aktif</span>' +
        '<strong>Data contoh (dummy, 90 kos)</strong>' +
        '<span class="sub-sumber">Ganti dengan data survei melalui unggah CSV di tab Data.</span>';
      const statusEl = document.getElementById('status-unggah-csv');
      statusEl.hidden = false;
      statusEl.className = 'kotak-status status-info';
      statusEl.textContent = 'Data dikembalikan ke data contoh (' + state.dataAktif.length + ' baris).';
      isiOpsiFilter();
      renderTabData();
      renderTabSelang();
    });

    const inputCsv = document.getElementById('input-file-csv');
    inputCsv.addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) prosesBerkasCsv(e.target.files[0]);
    });

    const zonaUnggah = document.getElementById('zona-unggah-csv');
    zonaUnggah.addEventListener('dragover', function (e) {
      e.preventDefault();
      zonaUnggah.classList.add('seret-aktif');
    });
    zonaUnggah.addEventListener('dragleave', function () {
      zonaUnggah.classList.remove('seret-aktif');
    });
    zonaUnggah.addEventListener('drop', function (e) {
      e.preventDefault();
      zonaUnggah.classList.remove('seret-aktif');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        prosesBerkasCsv(e.dataTransfer.files[0]);
      }
    });

    // Kontrol tab Simulator
    document.getElementById('sim-n').addEventListener('input', function (e) {
      document.getElementById('label-sim-n').textContent = e.target.value;
    });
    document.getElementById('sim-tingkat').addEventListener('input', function (e) {
      document.getElementById('label-sim-tingkat').textContent = e.target.value + '%';
    });
    document.getElementById('tombol-sim-ulang').addEventListener('click', jalankanSimulasi100);
  }

  function inisialisasi() {
    muatPengaturan();
    sinkronSegmen();
    document.getElementById('pilih-kelompok').value = state.kelompokBy;
    document.getElementById('input-sigma-manual').value = String(state.sigmaManual);

    isiOpsiFilter();
    pasangEvent();
    inisialisasiLenis();
    aktifkanTab('selang');
  }

  inisialisasi();
})();
