<p align="center">
  <img src="src/app/icon.svg" alt="DompetKu" width="56" height="56" />
</p>

<h1 align="center">DompetKu</h1>

<p align="center">
  <b>Catat keuangan pribadi lewat suara, 100% offline.</b>
</p>

<p align="center">
  <a href="https://github.com/FuzeHere/Finance-Note/releases/latest">APK Terbaru</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/FuzeHere/Finance-Note/raw/main/docs/media/dompetku-intro.mp4">Video HD + Audio</a>
  &nbsp;·&nbsp;
  <a href="CHANGELOG.md">Changelog</a>
</p>

<p align="center">
  <a href="https://github.com/FuzeHere/Finance-Note/raw/main/docs/media/dompetku-intro.mp4">
    <img src="docs/media/dompetku-intro.gif" alt="Demo DompetKu" width="820" />
  </a>
</p>

---

## Kenapa dibuat

Mencatat transaksi manual di HP gampang banget kelupaan. Awalnya app ini pakai server VPS dan API AI, tapi jadi ribet pas di luar rumah tanpa akses ke server lokal.

Sekarang semuanya jalan langsung di perangkat: buka widget 1×1 di Home Screen, bicara, transaksi langsung masuk. Tanpa login, tanpa server, dan tanpa nunggu respons jaringan.

## Catat lewat suara

Ketuk widget **Catat Suara** di Home Screen Android, lalu ucapkan transaksi seperti biasa. Teksnya diproses oleh parser lokal di [localParser.ts](src/lib/ai/localParser.ts) dalam hitungan milidetik, langsung tersimpan, dan ada tombol **Batalkan** selama beberapa detik kalau ada yang kurang pas.

<details>
<summary><b>Contoh kalimat yang didukung</b></summary>

```text
40rb makan nasi goreng
-> expense · Rp 40.000 · Makanan & Minuman · Cash

makan siang 35 ribu pakai cash, terus isi bensin 50rb pakai gopay
-> 2 transaksi terpisah otomatis masuk ke dompet masing-masing

gaji masuk 5,5 juta ke bca
-> income · Rp 5.500.000 · Gaji Pokok · BCA

transfer 200rb dari bca ke dana
-> transfer · Rp 200.000 · BCA -> DANA

kemarin beli kopi ceban
-> expense · Rp 10.000 · tanggal H-1
```

</details>

Selain pencatatan suara, DompetKu tetap punya pengelolaan multi-dompet (tunai, bank, e-wallet), kategori kustom, dan laporan berkala (mingguan, bulanan, tahunan) bergaya struk digital yang bisa disimpan sebagai gambar PNG.

## Backup & pindah perangkat

Semua data tersimpan lokal di perangkat. Untuk cadangan atau pindah HP, buka menu **Backup** di pojok kanan atas:

- **Simpan / Upload ke Google Drive** membungkus semua akun, kategori, dan transaksi ke satu file `.json` lewat *Share Sheet* Android (atau unduhan langsung di web).
- **Load / Muat File Backup** memulihkan file `.json` tersebut kapan saja.

Pembaruan APK tetap bisa dicek dan dipasang langsung dari dalam aplikasi lewat [GitHub Releases](https://github.com/FuzeHere/Finance-Note/releases/latest).

## Jalankan lokal

Dibangun dengan Next.js 16 (static export), React 19, Tailwind CSS v4, dan Capacitor 8 untuk Android.

```sh
npm install
npm run dev           # jalankan di http://localhost:3100
npm test              # jalankan unit test (Vitest)
npm run build:mobile  # build static export (out/) untuk Capacitor Android
```

Source video perkenalan ada di [promo-video/](promo-video/) dan dibuat pakai [fframes](https://github.com/dmtrKovalenko/fframes).
