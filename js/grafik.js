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
    if (teks !== undefined) {
      el.textContent = teks;
    }
    return el;
  }

  function formatSumbuRupiah(nilai) {
    if (nilai >= 1000000) {
      const juta = nilai / 1000000;
      return 'Rp' + (Number.isInteger(juta) ? juta : juta.toFixed(1).replace('.', ',')) + ' jt';
    }
    return 'Rp' + Math.round(nilai / 1000) + ' rb';
  }

  function pasangInteraksiTooltip(el, tooltipEl, wadahEl, isiHtml) {
    function tampilkan(e) {
      if (!tooltipEl || !wadahEl) return;
      tooltipEl.innerHTML = isiHtml;
      tooltipEl.hidden = false;

      const rectWadah = wadahEl.getBoundingClientRect();
      const rectEl = el.getBoundingClientRect();
      let kiri = (e && e.clientX ? e.clientX : rectEl.left + rectEl.width / 2) - rectWadah.left + 12;
      let atas = (e && e.clientY ? e.clientY : rectEl.top) - rectWadah.top - 12;

      const maksKiri = rectWadah.width - tooltipEl.offsetWidth - 8;
      if (kiri > maksKiri) kiri = Math.max(8, maksKiri);
      if (kiri < 8) kiri = 8;
      if (atas < 8) atas = rectEl.bottom - rectWadah.top + 8;

      tooltipEl.style.left = kiri + 'px';
      tooltipEl.style.top = atas + 'px';
    }

    function sembunyikan() {
      if (tooltipEl) tooltipEl.hidden = true;
    }

    el.addEventListener('mouseenter', tampilkan);
    el.addEventListener('mousemove', tampilkan);
    el.addEventListener('mouseleave', sembunyikan);
    el.addEventListener('focus', function () { tampilkan(null); });
    el.addEventListener('blur', sembunyikan);
    el.addEventListener('click', tampilkan);
  }

  // Menggambar grafik selang kepercayaan semua kelompok pada satu sumbu horizontal
  function gambarGrafikSelang(svgEl, opsi) {
    const daftar = opsi.daftar || [];
    const tooltipEl = opsi.tooltipEl;
    const wadahEl = opsi.wadahEl;
    const sorotBagian = opsi.sorotBagian || '';
    const kelompokSorot = opsi.kelompokSorot || '';

    svgEl.innerHTML = '';

    const valid = daftar.filter(function (d) {
      return Number.isFinite(d.bawah) && Number.isFinite(d.atas);
    });

    if (valid.length === 0) {
      svgEl.setAttribute('viewBox', '0 0 720 140');
      svgEl.appendChild(buatSvg('text', {
        x: 360, y: 74, 'text-anchor': 'middle', fill: '#3D4B68', 'font-size': 14
      }, 'Tidak ada kelompok dengan data cukup untuk digambar.'));
      return;
    }

    const lebar = 760;
    const tinggiBaris = 58;
    const padAtas = 28;
    const padBawah = 48;
    const padKiri = 135;
    const padKanan = 36;
    const tinggi = padAtas + valid.length * tinggiBaris + padBawah;
    const lebarPlot = lebar - padKiri - padKanan;

    svgEl.setAttribute('viewBox', '0 0 ' + lebar + ' ' + tinggi);

    let minX = Infinity;
    let maxX = -Infinity;
    for (let i = 0; i < valid.length; i++) {
      if (valid[i].bawah < minX) minX = valid[i].bawah;
      if (valid[i].atas > maxX) maxX = valid[i].atas;
    }
    const rentang = Math.max(100000, maxX - minX);
    const domainMin = Math.max(0, minX - rentang * 0.14);
    const domainMax = maxX + rentang * 0.14;

    function skalaX(v) {
      return padKiri + ((v - domainMin) / (domainMax - domainMin)) * lebarPlot;
    }

    // Garis kisi vertikal dan label sumbu X
    const jumlahTick = 5;
    for (let t = 0; t <= jumlahTick; t++) {
      const nilai = domainMin + ((domainMax - domainMin) * t) / jumlahTick;
      const x = skalaX(nilai);
      svgEl.appendChild(buatSvg('line', {
        x1: x, y1: padAtas - 6, x2: x, y2: tinggi - padBawah,
        stroke: '#E6E1D6', 'stroke-width': 1
      }));
      svgEl.appendChild(buatSvg('text', {
        x: x, y: tinggi - padBawah + 20, 'text-anchor': 'middle',
        fill: '#3D4B68', 'font-size': 11, class: 'teks-angka-svg'
      }, formatSumbuRupiah(nilai)));
    }

    // Sumbu X utama
    svgEl.appendChild(buatSvg('line', {
      x1: padKiri, y1: tinggi - padBawah, x2: lebar - padKanan, y2: tinggi - padBawah,
      stroke: '#687792', 'stroke-width': 1.5
    }));

    // Gambar tiap kelompok
    for (let i = 0; i < valid.length; i++) {
      const d = valid[i];
      const y = padAtas + i * tinggiBaris + tinggiBaris / 2;
      const xBawah = skalaX(d.bawah);
      const xAtas = skalaX(d.atas);
      const xMean = skalaX(d.rataRata);
      const sedangDisorot = !kelompokSorot || kelompokSorot === d.kelompok;

      const grup = buatSvg('g', {
        class: 'item-selang',
        tabindex: '0',
        role: 'button',
        'aria-label': d.kelompok + ': rata-rata ' + global.Estimasi.formatRupiah(d.rataRata) +
          ', selang ' + global.Estimasi.formatRupiah(d.bawah) + ' sampai ' + global.Estimasi.formatRupiah(d.atas)
      });

      // Area sentuh/klik transparan agar mudah diarahkan di ponsel dan desktop
      grup.appendChild(buatSvg('rect', {
        x: padKiri, y: y - 22, width: lebarPlot, height: 44,
        fill: 'transparent'
      }));

      // Label kelompok di kiri
      grup.appendChild(buatSvg('text', {
        x: padKiri - 14, y: y + 4, 'text-anchor': 'end',
        fill: '#0B1F4B', 'font-size': 13, 'font-weight': '600'
      }, d.kelompok + ' (n=' + d.n + ')'));

      const warnaUtama = sedangDisorot && sorotBagian ? '#0B1F4B' : '#0B1F4B';
      const warnaGaris = (sedangDisorot && sorotBagian === 'margin') ? '#F2C200' : warnaUtama;

      // Garis selang [bawah, atas]
      grup.appendChild(buatSvg('line', {
        x1: xBawah, y1: y, x2: xAtas, y2: y,
        stroke: warnaGaris,
        'stroke-width': (sedangDisorot && sorotBagian === 'margin') ? 5 : 3,
        class: 'transisi-selang'
      }));

      // Penutup ujung batas bawah dan batas atas
      const warnaBatas = (sedangDisorot && sorotBagian === 'batas') ? '#F2C200' : '#0B1F4B';
      const tebalBatas = (sedangDisorot && sorotBagian === 'batas') ? 4 : 2.5;
      grup.appendChild(buatSvg('line', {
        x1: xBawah, y1: y - 9, x2: xBawah, y2: y + 9,
        stroke: warnaBatas, 'stroke-width': tebalBatas, class: 'transisi-selang'
      }));
      grup.appendChild(buatSvg('line', {
        x1: xAtas, y1: y - 9, x2: xAtas, y2: y + 9,
        stroke: warnaBatas, 'stroke-width': tebalBatas, class: 'transisi-selang'
      }));

      // Titik penduga x̄
      const sorotMean = sedangDisorot && sorotBagian === 'xBar';
      grup.appendChild(buatSvg('circle', {
        cx: xMean, cy: y, r: sorotMean ? 8 : 6,
        fill: '#F2C200', stroke: '#0B1F4B', 'stroke-width': sorotMean ? 3 : 2,
        class: 'transisi-selang'
      }));

      // Label nilai di atas titik jika tidak tumpang tindih
      grup.appendChild(buatSvg('text', {
        x: xMean, y: y - 14, 'text-anchor': 'middle',
        fill: '#3D4B68', 'font-size': 11, class: 'teks-angka-svg'
      }, global.Estimasi.formatRupiah(d.rataRata)));

      const E = global.Estimasi;
      const htmlTooltip =
        '<strong>' + d.kelompok + '</strong><br>' +
        'n = ' + d.n + '<br>' +
        'x&#772; = ' + E.formatRupiah(d.rataRata) + '<br>' +
        's = ' + (Number.isFinite(d.simpanganBaku) ? E.formatRupiah(d.simpanganBaku) : '-') + '<br>' +
        'Batas bawah = ' + E.formatRupiah(d.bawah) + '<br>' +
        'Batas atas = ' + E.formatRupiah(d.atas);

      pasangInteraksiTooltip(grup, tooltipEl, wadahEl, htmlTooltip);
      svgEl.appendChild(grup);
    }
  }

  // Menggambar histogram interaktif dengan lebar kelas (bin) yang bisa diubah
  function gambarHistogram(svgEl, opsi) {
    const hargaList = opsi.hargaList || [];
    const lebarKelas = opsi.lebarKelas || 200000;
    const tooltipEl = opsi.tooltipEl;
    const wadahEl = opsi.wadahEl;

    svgEl.innerHTML = '';
    const lebar = 760;
    const tinggi = 300;
    svgEl.setAttribute('viewBox', '0 0 ' + lebar + ' ' + tinggi);

    if (hargaList.length === 0) {
      svgEl.appendChild(buatSvg('text', {
        x: lebar / 2, y: tinggi / 2, 'text-anchor': 'middle', fill: '#3D4B68', 'font-size': 14
      }, 'Tidak ada data untuk menampilkan histogram.'));
      return;
    }

    const minHarga = Math.min.apply(null, hargaList);
    const maxHarga = Math.max.apply(null, hargaList);
    const awal = Math.floor(minHarga / lebarKelas) * lebarKelas;
    const akhir = Math.ceil((maxHarga + 1) / lebarKelas) * lebarKelas;

    const kelas = [];
    for (let b = awal; b < akhir; b += lebarKelas) {
      kelas.push({ dari: b, sampai: b + lebarKelas, jumlah: 0 });
    }
    for (let i = 0; i < hargaList.length; i++) {
      const idx = Math.min(
        kelas.length - 1,
        Math.floor((hargaList[i] - awal) / lebarKelas)
      );
      if (idx >= 0) kelas[idx].jumlah++;
    }

    const padKiri = 54;
    const padKanan = 24;
    const padAtas = 20;
    const padBawah = 54;
    const lebarPlot = lebar - padKiri - padKanan;
    const tinggiPlot = tinggi - padAtas - padBawah;
    const maksJumlah = Math.max(1, Math.max.apply(null, kelas.map(function (k) { return k.jumlah; })));
    const lebarBatang = lebarPlot / kelas.length;

    // Garis kisi horizontal
    for (let g = 0; g <= 4; g++) {
      const nilai = (maksJumlah * g) / 4;
      const y = padAtas + tinggiPlot - (nilai / maksJumlah) * tinggiPlot;
      svgEl.appendChild(buatSvg('line', {
        x1: padKiri, y1: y, x2: lebar - padKanan, y2: y,
        stroke: '#E6E1D6', 'stroke-width': 1
      }));
      svgEl.appendChild(buatSvg('text', {
        x: padKiri - 8, y: y + 4, 'text-anchor': 'end',
        fill: '#3D4B68', 'font-size': 11, class: 'teks-angka-svg'
      }, Math.round(nilai)));
    }

    // Batang histogram
    for (let i = 0; i < kelas.length; i++) {
      const k = kelas[i];
      const x = padKiri + i * lebarBatang + 2;
      const w = Math.max(4, lebarBatang - 4);
      const h = (k.jumlah / maksJumlah) * tinggiPlot;
      const y = padAtas + tinggiPlot - h;

      const batang = buatSvg('rect', {
        x: x, y: y, width: w, height: Math.max(1, h),
        fill: '#0B1F4B', rx: 2,
        class: 'batang-histogram',
        tabindex: '0',
        role: 'button',
        'aria-label': global.Estimasi.formatRupiah(k.dari) + ' sampai ' +
          global.Estimasi.formatRupiah(k.sampai) + ': ' + k.jumlah + ' kos'
      });

      const E = global.Estimasi;
      pasangInteraksiTooltip(
        batang,
        tooltipEl,
        wadahEl,
        '<strong>' + E.formatRupiah(k.dari) + ' - ' + E.formatRupiah(k.sampai) + '</strong><br>' +
        'Jumlah: ' + k.jumlah + ' kos'
      );
      svgEl.appendChild(batang);

      if (kelas.length <= 10 || i % 2 === 0) {
        svgEl.appendChild(buatSvg('text', {
          x: x + w / 2, y: tinggi - padBawah + 18, 'text-anchor': 'middle',
          fill: '#3D4B68', 'font-size': 10, class: 'teks-angka-svg'
        }, formatSumbuRupiah(k.dari)));
      }
    }

    svgEl.appendChild(buatSvg('line', {
      x1: padKiri, y1: padAtas + tinggiPlot, x2: lebar - padKanan, y2: padAtas + tinggiPlot,
      stroke: '#687792', 'stroke-width': 1.5
    }));
  }

  // Menghitung kuartil untuk boxplot
  function hitungLimaAngka(arr) {
    const urut = arr.slice().sort(function (a, b) { return a - b; });
    const n = urut.length;
    function kuartil(p) {
      const pos = (n - 1) * p;
      const bawah = Math.floor(pos);
      const sisa = pos - bawah;
      if (urut[bawah + 1] !== undefined) {
        return urut[bawah] + sisa * (urut[bawah + 1] - urut[bawah]);
      }
      return urut[bawah];
    }
    return {
      min: urut[0],
      q1: kuartil(0.25),
      median: kuartil(0.5),
      q3: kuartil(0.75),
      max: urut[n - 1]
    };
  }

  // Menggambar boxplot horizontal per kelompok
  function gambarBoxplot(svgEl, opsi) {
    const kelompokMap = opsi.kelompokMap || [];
    const tooltipEl = opsi.tooltipEl;
    const wadahEl = opsi.wadahEl;

    svgEl.innerHTML = '';
    if (kelompokMap.length === 0) {
      svgEl.setAttribute('viewBox', '0 0 760 140');
      svgEl.appendChild(buatSvg('text', {
        x: 380, y: 74, 'text-anchor': 'middle', fill: '#3D4B68', 'font-size': 14
      }, 'Tidak ada data untuk menampilkan boxplot.'));
      return;
    }

    const lebar = 760;
    const tinggiBaris = 56;
    const padAtas = 20;
    const padBawah = 44;
    const padKiri = 120;
    const padKanan = 30;
    const tinggi = padAtas + kelompokMap.length * tinggiBaris + padBawah;
    const lebarPlot = lebar - padKiri - padKanan;
    svgEl.setAttribute('viewBox', '0 0 ' + lebar + ' ' + tinggi);

    let minGlobal = Infinity;
    let maxGlobal = -Infinity;
    const ringkasan = kelompokMap.map(function (k) {
      const lima = hitungLimaAngka(k.nilai);
      if (lima.min < minGlobal) minGlobal = lima.min;
      if (lima.max > maxGlobal) maxGlobal = lima.max;
      return { nama: k.nama, n: k.nilai.length, lima: lima };
    });

    const rentang = Math.max(100000, maxGlobal - minGlobal);
    const domainMin = Math.max(0, minGlobal - rentang * 0.08);
    const domainMax = maxGlobal + rentang * 0.08;

    function skalaX(v) {
      return padKiri + ((v - domainMin) / (domainMax - domainMin)) * lebarPlot;
    }

    for (let t = 0; t <= 4; t++) {
      const nilai = domainMin + ((domainMax - domainMin) * t) / 4;
      const x = skalaX(nilai);
      svgEl.appendChild(buatSvg('line', {
        x1: x, y1: padAtas, x2: x, y2: tinggi - padBawah,
        stroke: '#E6E1D6', 'stroke-width': 1
      }));
      svgEl.appendChild(buatSvg('text', {
        x: x, y: tinggi - padBawah + 20, 'text-anchor': 'middle',
        fill: '#3D4B68', 'font-size': 11, class: 'teks-angka-svg'
      }, formatSumbuRupiah(nilai)));
    }

    for (let i = 0; i < ringkasan.length; i++) {
      const r = ringkasan[i];
      const y = padAtas + i * tinggiBaris + tinggiBaris / 2;
      const xMin = skalaX(r.lima.min);
      const xQ1 = skalaX(r.lima.q1);
      const xMed = skalaX(r.lima.median);
      const xQ3 = skalaX(r.lima.q3);
      const xMax = skalaX(r.lima.max);

      const grup = buatSvg('g', {
        class: 'item-selang',
        tabindex: '0',
        role: 'button',
        'aria-label': 'Boxplot ' + r.nama + ', median ' + global.Estimasi.formatRupiah(r.lima.median)
      });

      grup.appendChild(buatSvg('rect', {
        x: padKiri, y: y - 20, width: lebarPlot, height: 40, fill: 'transparent'
      }));
      grup.appendChild(buatSvg('text', {
        x: padKiri - 12, y: y + 4, 'text-anchor': 'end',
        fill: '#0B1F4B', 'font-size': 13, 'font-weight': '600'
      }, r.nama));

      // Garis whisker min - max
      grup.appendChild(buatSvg('line', {
        x1: xMin, y1: y, x2: xMax, y2: y, stroke: '#3D4B68', 'stroke-width': 1.8
      }));
      grup.appendChild(buatSvg('line', {
        x1: xMin, y1: y - 7, x2: xMin, y2: y + 7, stroke: '#3D4B68', 'stroke-width': 1.8
      }));
      grup.appendChild(buatSvg('line', {
        x1: xMax, y1: y - 7, x2: xMax, y2: y + 7, stroke: '#3D4B68', 'stroke-width': 1.8
      }));

      // Kotak Q1 - Q3
      grup.appendChild(buatSvg('rect', {
        x: xQ1, y: y - 12, width: Math.max(4, xQ3 - xQ1), height: 24,
        fill: '#F2EFE8', stroke: '#0B1F4B', 'stroke-width': 2, rx: 2
      }));

      // Garis median
      grup.appendChild(buatSvg('line', {
        x1: xMed, y1: y - 12, x2: xMed, y2: y + 12,
        stroke: '#F2C200', 'stroke-width': 3.5
      }));

      const E = global.Estimasi;
      pasangInteraksiTooltip(
        grup,
        tooltipEl,
        wadahEl,
        '<strong>' + r.nama + ' (n=' + r.n + ')</strong><br>' +
        'Min: ' + E.formatRupiah(r.lima.min) + '<br>' +
        'Q1: ' + E.formatRupiah(r.lima.q1) + '<br>' +
        'Median: ' + E.formatRupiah(r.lima.median) + '<br>' +
        'Q3: ' + E.formatRupiah(r.lima.q3) + '<br>' +
        'Maks: ' + E.formatRupiah(r.lima.max)
      );
      svgEl.appendChild(grup);
    }
  }

  // Menggambar kurva distribusi Normal Baku vs t-Student dengan arsiran area kepercayaan
  function gambarKurvaDistribusi(svgEl, opsi) {
    const E = global.Estimasi;
    const derajatBebas = opsi.derajatBebas || 10;
    const tingkat = opsi.tingkat || 0.95;
    const metode = opsi.metode || 't';

    svgEl.innerHTML = '';
    const lebar = 760;
    const tinggi = 270;
    const padKiri = 40;
    const padKanan = 40;
    const padAtas = 22;
    const padBawah = 44;
    const lebarPlot = lebar - padKiri - padKanan;
    const tinggiPlot = tinggi - padAtas - padBawah;

    svgEl.setAttribute('viewBox', '0 0 ' + lebar + ' ' + tinggi);

    const minX = -4.2;
    const maxX = 4.2;
    const maxY = 0.43;

    function skalaX(x) {
      return padKiri + ((x - minX) / (maxX - minX)) * lebarPlot;
    }
    function skalaY(y) {
      return padAtas + tinggiPlot - (y / maxY) * tinggiPlot;
    }

    const kritis = metode === 'Z' ? E.nilaiZ(tingkat) : E.nilaiT(tingkat, derajatBebas);
    const kritisTerbatas = Math.min(maxX, kritis);

    // Arsiran area kepercayaan [-kritis, +kritis] di bawah kurva aktif
    let pathArsir = 'M ' + skalaX(-kritisTerbatas) + ' ' + skalaY(0);
    const langkah = 120;
    for (let i = 0; i <= langkah; i++) {
      const x = -kritisTerbatas + (2 * kritisTerbatas * i) / langkah;
      const y = metode === 'Z' ? E.pdfNormal(x) : E.pdfT(x, derajatBebas);
      pathArsir += ' L ' + skalaX(x).toFixed(2) + ' ' + skalaY(y).toFixed(2);
    }
    pathArsir += ' L ' + skalaX(kritisTerbatas) + ' ' + skalaY(0) + ' Z';
    svgEl.appendChild(buatSvg('path', {
      d: pathArsir, fill: 'rgba(242, 194, 0, 0.28)'
    }));

    // Kurva Normal Baku N(0,1) sebagai pembanding (garis putus-putus)
    let pathNormal = '';
    for (let i = 0; i <= 160; i++) {
      const x = minX + ((maxX - minX) * i) / 160;
      const y = E.pdfNormal(x);
      pathNormal += (i === 0 ? 'M ' : ' L ') + skalaX(x).toFixed(2) + ' ' + skalaY(y).toFixed(2);
    }
    svgEl.appendChild(buatSvg('path', {
      d: pathNormal, fill: 'none', stroke: '#687792',
      'stroke-width': 1.8, 'stroke-dasharray': '5 4'
    }));

    // Kurva t-Student (garis solid biru tua)
    let pathT = '';
    for (let i = 0; i <= 160; i++) {
      const x = minX + ((maxX - minX) * i) / 160;
      const y = E.pdfT(x, derajatBebas);
      pathT += (i === 0 ? 'M ' : ' L ') + skalaX(x).toFixed(2) + ' ' + skalaY(y).toFixed(2);
    }
    svgEl.appendChild(buatSvg('path', {
      d: pathT, fill: 'none', stroke: '#0B1F4B', 'stroke-width': 2.4
    }));

    // Garis batas kritis -k dan +k
    [-kritisTerbatas, kritisTerbatas].forEach(function (k, idx) {
      const x = skalaX(k);
      svgEl.appendChild(buatSvg('line', {
        x1: x, y1: padAtas + 8, x2: x, y2: skalaY(0),
        stroke: '#B42318', 'stroke-width': 1.5, 'stroke-dasharray': '3 3'
      }));
      svgEl.appendChild(buatSvg('text', {
        x: x, y: skalaY(0) + 18, 'text-anchor': 'middle',
        fill: '#B42318', 'font-size': 11, class: 'teks-angka-svg'
      }, (idx === 0 ? '-' : '+') + kritis.toFixed(3)));
    });

    // Sumbu dasar & label 0
    svgEl.appendChild(buatSvg('line', {
      x1: padKiri, y1: skalaY(0), x2: lebar - padKanan, y2: skalaY(0),
      stroke: '#687792', 'stroke-width': 1.5
    }));
    svgEl.appendChild(buatSvg('text', {
      x: skalaX(0), y: skalaY(0) + 18, 'text-anchor': 'middle',
      fill: '#0B1F4B', 'font-size': 11, class: 'teks-angka-svg'
    }, '0'));
  }

  global.GrafikKos = {
    gambarGrafikSelang: gambarGrafikSelang,
    gambarHistogram: gambarHistogram,
    gambarBoxplot: gambarBoxplot,
    gambarKurvaDistribusi: gambarKurvaDistribusi
  };
})(window);
