(function (global) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';

  function buatSvg(tag, attrs, teks) {
    const el = document.createElementNS(NS, tag);
    if (attrs) {
      const keys = Object.keys(attrs);
      for (let i = 0; i < keys.length; i++) {
        el.setAttribute(keys[i], String(attrs[keys[i]]));
      }
    }
    if (teks !== undefined) el.textContent = teks;
    return el;
  }

  // Membangkitkan satu pasang bilangan normal baku menggunakan transformasi Box-Muller
  function normalBakuAcak() {
    let u1 = 0;
    let u2 = 0;
    while (u1 === 0) u1 = Math.random();
    while (u2 === 0) u2 = Math.random();
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  }

  // Membangkitkan sampel berukuran n dari populasi Normal(mu, sigma^2)
  function bangkitkanSampelNormal(mu, sigma, n) {
    const sampel = [];
    for (let i = 0; i < n; i++) {
      sampel.push(mu + sigma * normalBakuAcak());
    }
    return sampel;
  }

  // Menjalankan 100 atau 1000 ulangan simulasi selang kepercayaan t-Student
  function jalankanSimulasi(mu, sigma, n, tingkat, jumlahUlangan) {
    const E = global.Estimasi;
    const hasil = [];
    let memuat = 0;

    for (let i = 0; i < jumlahUlangan; i++) {
      const sampel = bangkitkanSampelNormal(mu, sigma, n);
      const titik = E.pendugaTitik(sampel);
      const selang = E.selangT(titik.rataRata, titik.simpanganBaku, n, tingkat);
      const kena = selang.bawah <= mu && mu <= selang.atas;
      if (kena) memuat++;
      hasil.push({
        indeks: i + 1,
        rataRata: titik.rataRata,
        simpanganBaku: titik.simpanganBaku,
        bawah: selang.bawah,
        atas: selang.atas,
        memuatMu: kena
      });
    }
    return { hasil: hasil, memuat: memuat, total: jumlahUlangan };
  }

  // Menggambar dan menganimasikan 100 selang secara berurutan pada SVG
  function gambarSimulasi100(svgEl, opsi) {
    const E = global.Estimasi;
    const hasil = opsi.hasil || [];
    const mu = opsi.mu;
    const onProgres = opsi.onProgres;
    const onPilihSelang = opsi.onPilihSelang;
    const hormatiGerak = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;

    svgEl.innerHTML = '';
    const lebar = 760;
    const tinggi = 380;
    const padKiri = 40;
    const padKanan = 40;
    const padAtas = 24;
    const padBawah = 34;
    const lebarPlot = lebar - padKiri - padKanan;
    const tinggiPlot = tinggi - padAtas - padBawah;

    svgEl.setAttribute('viewBox', '0 0 ' + lebar + ' ' + tinggi);

    let minX = mu;
    let maxX = mu;
    for (let i = 0; i < hasil.length; i++) {
      if (hasil[i].bawah < minX) minX = hasil[i].bawah;
      if (hasil[i].atas > maxX) maxX = hasil[i].atas;
    }
    const rentang = Math.max(100000, maxX - minX);
    const domainMin = minX - rentang * 0.08;
    const domainMax = maxX + rentang * 0.08;

    function skalaX(v) {
      return padKiri + ((v - domainMin) / (domainMax - domainMin)) * lebarPlot;
    }

    // Garis vertikal parameter populasi μ
    const xMu = skalaX(mu);
    svgEl.appendChild(buatSvg('line', {
      x1: xMu, y1: padAtas - 4, x2: xMu, y2: padAtas + tinggiPlot,
      stroke: '#0B1F4B', 'stroke-width': 2, 'stroke-dasharray': '5 3'
    }));
    svgEl.appendChild(buatSvg('text', {
      x: xMu, y: padAtas - 8, 'text-anchor': 'middle',
      fill: '#0B1F4B', 'font-size': 12, 'font-weight': '700'
    }, 'μ = ' + E.formatRupiah(mu)));

    const stepY = tinggiPlot / Math.max(1, hasil.length);
    let idx = 0;
    let memuatBerjalan = 0;
    let timerId = null;

    function gambarSatu(item, urutan) {
      const y = padAtas + urutan * stepY + stepY / 2;
      const x1 = skalaX(item.bawah);
      const x2 = skalaX(item.atas);
      const xm = skalaX(item.rataRata);
      const warna = item.memuatMu ? '#136F43' : '#B42318';

      const grup = buatSvg('g', {
        class: item.memuatMu ? 'sim-selang-kena' : 'sim-selang-meleset',
        tabindex: '0',
        role: 'button',
        'aria-label': 'Sampel #' + item.indeks + (item.memuatMu ? ' memuat μ' : ' tidak memuat μ')
      });

      grup.appendChild(buatSvg('line', {
        x1: x1, y1: y, x2: x2, y2: y,
        stroke: warna, 'stroke-width': item.memuatMu ? 1.8 : 2.6
      }));
      grup.appendChild(buatSvg('circle', {
        cx: xm, cy: y, r: item.memuatMu ? 2 : 2.8,
        fill: warna
      }));

      grup.addEventListener('click', function () {
        if (onPilihSelang) onPilihSelang(item);
      });
      grup.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (onPilihSelang) onPilihSelang(item);
        }
      });

      svgEl.appendChild(grup);
    }

    if (hormatiGerak) {
      for (let i = 0; i < hasil.length; i++) {
        gambarSatu(hasil[i], i);
        if (hasil[i].memuatMu) memuatBerjalan++;
      }
      if (onProgres) onProgres(memuatBerjalan, hasil.length);
      return function () {};
    }

    function langkahAnimasi() {
      if (idx >= hasil.length) return;
      const batch = 2;
      for (let b = 0; b < batch && idx < hasil.length; b++) {
        const item = hasil[idx];
        gambarSatu(item, idx);
        if (item.memuatMu) memuatBerjalan++;
        idx++;
      }
      if (onProgres) onProgres(memuatBerjalan, idx);
      if (idx < hasil.length) {
        timerId = global.setTimeout(langkahAnimasi, 24);
      }
    }

    langkahAnimasi();
    return function batalAnimasi() {
      if (timerId !== null) global.clearTimeout(timerId);
    };
  }

  global.SimulatorKos = {
    jalankanSimulasi: jalankanSimulasi,
    gambarSimulasi100: gambarSimulasi100
  };
})(window);
