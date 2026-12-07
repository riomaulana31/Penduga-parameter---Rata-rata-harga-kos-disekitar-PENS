(function (global) {
  'use strict';

  function normalisasiTingkat(tingkatKepercayaan) {
    if (typeof tingkatKepercayaan !== 'number' || !Number.isFinite(tingkatKepercayaan)) {
      return NaN;
    }
    const t = tingkatKepercayaan > 1 ? tingkatKepercayaan / 100 : tingkatKepercayaan;
    if (t <= 0 || t >= 1) return NaN;
    return t;
  }

  // Menghitung rata-rata sampel: x̄ = (1 / n) * Σ x_i
  function hitungRataRata(data) {
    if (!Array.isArray(data) || data.length === 0) return NaN;
    let jumlah = 0;
    for (let i = 0; i < data.length; i++) {
      jumlah += data[i];
    }
    return jumlah / data.length;
  }

  // Menghitung ragam sampel (pembagi n - 1): s² = Σ (x_i - x̄)² / (n - 1)
  function hitungRagam(data) {
    if (!Array.isArray(data) || data.length < 2) return NaN;
    const rata = hitungRataRata(data);
    let jumlahKuadrat = 0;
    for (let i = 0; i < data.length; i++) {
      const selisih = data[i] - rata;
      jumlahKuadrat += selisih * selisih;
    }
    return jumlahKuadrat / (data.length - 1);
  }

  // Menghitung simpangan baku sampel: s = √(s²)
  function hitungSimpanganBaku(data) {
    const ragam = hitungRagam(data);
    return Number.isNaN(ragam) ? NaN : Math.sqrt(ragam);
  }

  // Menghasilkan ringkasan penduga titik sampel: { n, rataRata, ragam, simpanganBaku }
  function pendugaTitik(data) {
    if (!Array.isArray(data) || data.length === 0) {
      return { n: 0, rataRata: NaN, ragam: NaN, simpanganBaku: NaN };
    }
    const n = data.length;
    const rataRata = hitungRataRata(data);
    const ragam = hitungRagam(data);
    const simpanganBaku = Number.isNaN(ragam) ? NaN : Math.sqrt(ragam);
    return { n, rataRata, ragam, simpanganBaku };
  }

  // Menghitung kemencengan sampel (skewness) untuk deteksi distribusi miring ke kanan
  function hitungKemencengan(data) {
    if (!Array.isArray(data) || data.length < 3) return NaN;
    const n = data.length;
    const rata = hitungRataRata(data);
    const s = hitungSimpanganBaku(data);
    if (s === 0 || Number.isNaN(s)) return 0;
    let jumlahPangkat3 = 0;
    for (let i = 0; i < n; i++) {
      const z = (data[i] - rata) / s;
      jumlahPangkat3 += z * z * z;
    }
    return (n / ((n - 1) * (n - 2))) * jumlahPangkat3;
  }

  // Invers CDF normal baku Φ⁻¹(p) menggunakan aproksimasi rasional Peter Acklam
  function inversNormalBaku(p) {
    if (p <= 0 || p >= 1 || Number.isNaN(p)) return NaN;

    const a = [
      -3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2,
      1.383577518672690e2, -3.066479806614716e1, 2.506628277459239e0
    ];
    const b = [
      -5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2,
      6.680131188771972e1, -1.328068155288572e1
    ];
    const c = [
      -7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838e0,
      -2.549732539343734e0, 4.374664141464968e0, 2.938163982698783e0
    ];
    const d = [
      7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996e0,
      3.754408661907416e0
    ];

    const pLow = 0.02425;
    const pHigh = 1 - pLow;

    if (p < pLow) {
      const q = Math.sqrt(-2 * Math.log(p));
      return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
        ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    if (p <= pHigh) {
      const q = p - 0.5;
      const r = q * q;
      return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
        (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
    }
    const q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }

  // Menghitung nilai kritis Z(α/2) untuk tingkat kepercayaan tertentu
  function nilaiZ(tingkatKepercayaan) {
    const t = normalisasiTingkat(tingkatKepercayaan);
    if (Number.isNaN(t)) return NaN;
    const p = (1 + t) / 2;
    return inversNormalBaku(p);
  }

  // Aproksimasi logaritma fungsi Gamma ln(Γ(z)) dengan deret Lanczos
  function logGamma(z) {
    const g = 7;
    const koef = [
      0.99999999999980993,
      676.5203681218851,
      -1259.1392167224028,
      771.32342877765313,
      -176.61502916214059,
      12.507343278686905,
      -0.13857109526572012,
      9.9843695780195716e-6,
      1.5056327351493116e-7
    ];
    if (z < 0.5) {
      return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
    }
    const zm1 = z - 1;
    let x = koef[0];
    for (let i = 1; i < koef.length; i++) {
      x += koef[i] / (zm1 + i);
    }
    const t = zm1 + g + 0.5;
    return 0.5 * Math.log(2 * Math.PI) + (zm1 + 0.5) * Math.log(t) - t + Math.log(x);
  }

  // Evaluasi pecahan kontinu (continued fraction) untuk fungsi beta tak lengkap I_x(a, b)
  function pecahanKontinuBeta(x, a, b) {
    const maksIterasi = 200;
    const eps = 3e-12;
    const fpMin = 1e-30;

    const qab = a + b;
    const qap = a + 1;
    const qam = a - 1;
    let c = 1;
    let d = 1 - (qab * x) / qap;
    if (Math.abs(d) < fpMin) d = fpMin;
    d = 1 / d;
    let h = d;

    for (let m = 1; m <= maksIterasi; m++) {
      const m2 = 2 * m;
      let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
      d = 1 + aa * d;
      if (Math.abs(d) < fpMin) d = fpMin;
      c = 1 + aa / c;
      if (Math.abs(c) < fpMin) c = fpMin;
      d = 1 / d;
      h *= d * c;

      aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
      d = 1 + aa * d;
      if (Math.abs(d) < fpMin) d = fpMin;
      c = 1 + aa / c;
      if (Math.abs(c) < fpMin) c = fpMin;
      d = 1 / d;
      const delta = d * c;
      h *= delta;
      if (Math.abs(delta - 1) < eps) break;
    }
    return h;
  }

  // Fungsi beta tak lengkap terregularisasi I_x(a, b)
  function betaTakLengkap(x, a, b) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const bt = Math.exp(
      logGamma(a + b) - logGamma(a) - logGamma(b) +
      a * Math.log(x) + b * Math.log(1 - x)
    );
    if (x < (a + 1) / (a + b + 2)) {
      return (bt * pecahanKontinuBeta(x, a, b)) / a;
    }
    return 1 - (bt * pecahanKontinuBeta(1 - x, b, a)) / b;
  }

  // CDF dua sisi distribusi t-Student: P(|T| <= t) = 1 - I_{v/(v+t²)}(v/2, 1/2)
  function peluangDuaSisiT(tAbs, derajatBebas) {
    const x = derajatBebas / (derajatBebas + tAbs * tAbs);
    return 1 - betaTakLengkap(x, derajatBebas / 2, 0.5);
  }

  // Menghitung nilai kritis t(α/2, v) dengan metode bagi dua (bisection) pada CDF t-Student
  function nilaiT(tingkatKepercayaan, derajatBebas) {
    const t = normalisasiTingkat(tingkatKepercayaan);
    if (Number.isNaN(t) || typeof derajatBebas !== 'number' || derajatBebas < 1) {
      return NaN;
    }

    let bawah = 0;
    let atas = Math.max(5, nilaiZ(t) * 2);
    while (peluangDuaSisiT(atas, derajatBebas) < t && atas < 1e6) {
      atas *= 2;
    }

    for (let i = 0; i < 80; i++) {
      const tengah = (bawah + atas) / 2;
      const p = peluangDuaSisiT(tengah, derajatBebas);
      if (p < t) {
        bawah = tengah;
      } else {
        atas = tengah;
      }
      if (atas - bawah < 1e-10) break;
    }
    return (bawah + atas) / 2;
  }

  // Fungsi kepadatan peluang (PDF) normal baku untuk menggambar kurva
  function pdfNormal(z) {
    return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);
  }

  // Fungsi kepadatan peluang (PDF) distribusi t-Student untuk menggambar kurva
  function pdfT(t, derajatBebas) {
    const atas = logGamma((derajatBebas + 1) / 2);
    const bawah = Math.log(Math.sqrt(derajatBebas * Math.PI)) + logGamma(derajatBebas / 2);
    return Math.exp(atas - bawah) * Math.pow(1 + (t * t) / derajatBebas, -(derajatBebas + 1) / 2);
  }

  // Selang kepercayaan rata-rata dengan σ diketahui: x̄ ± Z(α/2) * σ / √n
  function selangZ(xBar, sigma, n, tingkat) {
    const z = nilaiZ(tingkat);
    if (Number.isNaN(z) || !Number.isFinite(xBar) || !Number.isFinite(sigma) || sigma < 0 || n < 1) {
      return { bawah: NaN, atas: NaN, margin: NaN, nilaiKritis: NaN };
    }
    const galatBaku = sigma / Math.sqrt(n);
    const margin = z * galatBaku;
    return {
      bawah: xBar - margin,
      atas: xBar + margin,
      margin: margin,
      nilaiKritis: z
    };
  }

  // Selang kepercayaan rata-rata dengan σ tidak diketahui: x̄ ± t(α/2, v) * s / √n, v = n - 1
  function selangT(xBar, s, n, tingkat) {
    if (!Number.isFinite(xBar) || !Number.isFinite(s) || s < 0 || n < 2) {
      return { bawah: NaN, atas: NaN, margin: NaN, nilaiKritis: NaN, derajatBebas: NaN };
    }
    const v = n - 1;
    const tKritis = nilaiT(tingkat, v);
    const galatBaku = s / Math.sqrt(n);
    const margin = tKritis * galatBaku;
    return {
      bawah: xBar - margin,
      atas: xBar + margin,
      margin: margin,
      nilaiKritis: tKritis,
      derajatBebas: v
    };
  }

  // Selang kepercayaan proporsi: p̂ ± Z(α/2) * √(p̂(1 - p̂) / n), dibatasi ke [0, 1]
  function selangProporsi(x, n, tingkat) {
    const z = nilaiZ(tingkat);
    if (Number.isNaN(z) || n < 1 || x < 0 || x > n) {
      return { pHat: NaN, bawah: NaN, atas: NaN, margin: NaN, nilaiKritis: NaN };
    }
    const pHat = x / n;
    const galatBaku = Math.sqrt((pHat * (1 - pHat)) / n);
    const margin = z * galatBaku;
    return {
      pHat: pHat,
      bawah: Math.max(0, pHat - margin),
      atas: Math.min(1, pHat + margin),
      margin: margin,
      nilaiKritis: z
    };
  }

  // Memformat angka rupiah menjadi bentuk "Rp1.050.000"
  function formatRupiah(angka) {
    if (typeof angka !== 'number' || !Number.isFinite(angka)) return '-';
    const bulat = Math.round(angka);
    const tanda = bulat < 0 ? '-' : '';
    const teks = Math.abs(bulat).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return tanda + 'Rp' + teks;
  }

  // Menyusun kalimat interpretasi selang kepercayaan dalam Bahasa Indonesia
  function buatInterpretasi(namaKelompok, tingkat, bawah, atas, satuan) {
    const persen = Math.round((normalisasiTingkat(tingkat) || 0) * 100);
    const akhir = satuan ? ' ' + satuan : ' per bulan';
    return (
      'Dengan tingkat kepercayaan ' + persen + '%, rata-rata harga kos ' +
      namaKelompok + ' berada antara ' + formatRupiah(bawah) +
      ' dan ' + formatRupiah(atas) + akhir + '.'
    );
  }

  const Estimasi = {
    hitungRataRata: hitungRataRata,
    hitungRagam: hitungRagam,
    hitungSimpanganBaku: hitungSimpanganBaku,
    pendugaTitik: pendugaTitik,
    hitungKemencengan: hitungKemencengan,
    nilaiZ: nilaiZ,
    nilaiT: nilaiT,
    pdfNormal: pdfNormal,
    pdfT: pdfT,
    selangZ: selangZ,
    selangT: selangT,
    selangProporsi: selangProporsi,
    formatRupiah: formatRupiah,
    buatInterpretasi: buatInterpretasi
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Estimasi;
  } else {
    global.Estimasi = Estimasi;
  }
})(typeof window !== 'undefined' ? window : globalThis);
