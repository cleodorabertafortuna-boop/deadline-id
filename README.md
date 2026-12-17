# Deadline.id — Pencatat Tugas dan Tenggat Sekolah

## 1. Deskripsi Project

Deadline.id merupakan aplikasi berbasis web yang dibuat untuk membantu siswa mencatat dan memantau tugas sekolah, mulai dari tenggat, prioritas, progres, sampai catatan pada setiap tugas. Setiap pengguna memiliki akun sendiri sehingga data tugasnya terpisah dari pengguna lain.

Aplikasi ini dikembangkan menggunakan Google Apps Script sebagai server dan Google Sheets sebagai database. Tampilan dibuat dengan HTML, CSS, dan JavaScript, serta dapat dipakai dengan nyaman di HP maupun laptop.

> **Demo:** [Buka Deadline.id](https://script.google.com/macros/s/AKfycbyejt5w9PEpZiNnkwZQWT0WW0L5TX_wG79-P_2ZLPZLPcR0E_heVDPxZITa8x2hDl-q/exec)

## 2. Teknologi yang Digunakan

- **Google Apps Script (`Kode.gs`):** logika server, meliputi akun, sesi, validasi, dan pengelolaan tugas.
- **Google Sheets:** penyimpanan data (database).
- **HTML (`Index.html`):** struktur halaman dan logika di sisi browser.
- **CSS (`Style.html`):** pengaturan tampilan dan tata letak responsif.
- **JavaScript:** interaksi pada halaman aplikasi.

## 3. Fitur Aplikasi

Beberapa fitur yang terdapat dalam aplikasi Deadline.id:

- Daftar dan masuk dengan email dan password.
- Data terpisah per pengguna: setiap orang hanya bisa melihat dan mengubah tugasnya sendiri.
- Tambah tugas dengan mapel, judul, deadline, dan prioritas (Rendah, Sedang, Tinggi).
- Progres 0–100% (slider, angka, atau tombol cepat) dan catatan hingga 500 karakter.
- Dashboard: Ringkasan (statistik dan tenggat terdekat), Tugas Saya, Per Mapel, dan Riwayat.
- Cari, filter, dan urutkan berdasarkan deadline, prioritas, atau mapel.
- Penanda tenggat otomatis: "Hari ini", "Besok", atau "Terlambat n hari" dengan kode warna.
- Hapus dengan Urungkan: ada waktu 5 detik untuk membatalkan penghapusan.
- Pintasan keyboard: `/` cari, `n` tugas baru, `1`–`4` pindah halaman, `Esc` menutup.
- Tampilan responsif untuk HP, tablet, dan laptop.

## 4. Yang Saya Bangun / Amati

Dalam project ini, saya membangun dan memeriksa tiga bagian utama aplikasi: logika server, interaksi di sisi browser, dan tampilan.

**A. Bagian server (`Kode.gs`)**

| Bagian | Lokasi File | Fungsi |
|---|---|---|
| Pendaftaran dan login | `Kode.gs` | Membuat akun dan memeriksa email dan password. |
| Hash password dan salt | `Kode.gs` | Menyimpan password sebagai hash SHA-256 dengan salt, bukan teks asli. |
| Sesi login | `Kode.gs` | Memberi token sesi yang berlaku 6 jam. |
| Validasi input | `Kode.gs` | Memeriksa ulang semua isian di server. |
| Pemeriksaan kepemilikan | `Kode.gs` | Mencocokkan token sesi dan email pemilik pada setiap aksi atas tugas. |
| Pengelolaan tugas | `Kode.gs` | Menambah, membaca, mengubah, dan menghapus tugas di Google Sheets. |

**B. Bagian browser (`Index.html`)**

| Bagian | Lokasi File | Fungsi |
|---|---|---|
| Halaman masuk dan daftar | `Index.html` | Formulir akun pengguna. |
| Dashboard dan pindah halaman | `Index.html` | Menampilkan Ringkasan, Tugas Saya, Per Mapel, dan Riwayat. |
| Cari, filter, urutkan | `Index.html` | Menyaring daftar tugas sesuai pilihan pengguna. |
| Progres dan catatan | `Index.html` | Mengubah progres lewat slider, angka, atau tombol cepat, serta mengisi catatan. |
| Penanda tenggat | `Index.html` | Memberi label dan warna sesuai jarak ke tenggat. |
| Hapus dengan Urungkan | `Index.html` | Memberi waktu 5 detik untuk membatalkan penghapusan. |
| Pintasan keyboard | `Index.html` | Menjalankan aksi dari tombol keyboard. |

**C. Tampilan (`Style.html`)**

| Bagian | Lokasi File | Fungsi |
|---|---|---|
| Gaya halaman dan komponen | `Style.html` | Mengatur warna, ukuran, dan tata letak (di-include ke `Index.html`). |
| Tata letak responsif | `Style.html` | Menyesuaikan tampilan untuk layar HP, tablet, dan laptop. |

## 5. Bukti Implementasi

### A. Pendaftaran, Login, dan Sesi

File: `Kode.gs`

Baris: 35–58 (hash dan sesi), 60–86 (daftar dan masuk)

Cuplikan kode:

```javascript
function hash_(salt, pw) {
  const raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + pw, Utilities.Charset.UTF_8);
  return Utilities.base64Encode(raw);
}

function buatSesi_(email, nama) {
  const token = Utilities.getUuid();
  CacheService.getScriptCache().put(token, JSON.stringify({ email: email, nama: nama }), SESI_DETIK);
  return { token: token, nama: nama };
}

function sesi_(token) {
  const v = token ? CacheService.getScriptCache().get(token) : null;
  if (!v) throw new Error('Sesi berakhir, silakan masuk lagi.');
  return JSON.parse(v);
}
```

Password tidak disimpan sebagai teks asli. Setiap pengguna memiliki salt sendiri (kolom `Salt`, dibuat dengan `Utilities.getUuid()` pada fungsi `daftar`) dan hasil hash (kolom `Hash`) di sheet `Pengguna`. Setelah login berhasil, server memberi token sesi yang disimpan di `CacheService` dan berlaku 6 jam (`SESI_DETIK = 21600`).

### B. Validasi dan Pemeriksaan Kepemilikan di Server

File: `Kode.gs`

Baris: 118–124 (validasi), 144–150 (kepemilikan)

Cuplikan kode:

```javascript
function validasiTugas_(d) {
  const mapel = String((d && d.mapel) || '').trim();
  if (mapel.length < 2 || mapel.length > 40) throw new Error('Mapel 2-40 karakter.');
  if (!d.judul || d.judul.trim().length < 3) throw new Error('Judul minimal 3 karakter.');
  if (!d.deadline) throw new Error('Deadline wajib diisi.');
  if (['Rendah', 'Sedang', 'Tinggi'].indexOf(d.prioritas) === -1) throw new Error('Prioritas tidak valid.');
}

function cariBaris_(sh, id, email) {
  const rows = sh.getRange(1, 1, sh.getLastRow(), 2).getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === String(id) && rows[i][1] === email) return i + 1;
  }
  throw new Error('Tugas tidak ditemukan.');
}
```

Semua input diperiksa ulang di server, bukan hanya di browser. Setiap aksi (lihat, ubah, hapus) memeriksa token sesi dan mencocokkan email pemilik tugas, sehingga satu pengguna tidak bisa membuka atau mengubah tugas pengguna lain. Isian mapel dan catatan disimpan sebagai teks (`setNumberFormat('@')`, baris 136 dan 175) agar tidak terbaca sebagai rumus di spreadsheet.

### C. Interaksi di Sisi Browser

File: `Index.html`

Baris: 501–518

Cuplikan kode:

```javascript
// Hapus tertunda 5 detik: ada kesempatan Urungkan sebelum benar-benar dikirim ke server
function hapusTugas(id) {
  const item = state.tugas.find(x => x.id === id);
  state.tugas = state.tugas.filter(x => x.id !== id);
  render();
  tertunda[id] = setTimeout(() => {
    delete tertunda[id];
    google.script.run
      .withFailureHandler(err => {
        if (sesiHabis(err)) return;
        state.tugas = state.tugas.concat(item); render(); toast('Gagal menghapus: ' + err.message);
      })
      .deleteTugas(state.token, id);
  }, 5000);
  toast('Tugas dihapus', 'Urungkan', () => {
    clearTimeout(tertunda[id]); delete tertunda[id];
    state.tugas = state.tugas.concat(item); render();
  }, 5000);
}
```

Interaksi seperti mengubah progres, menyaring daftar, dan menghapus tugas mengubah tampilan tanpa memuat ulang seluruh halaman. Saat tugas dihapus, tugas langsung hilang dari layar dan aplikasi memberi waktu 5 detik untuk menekan Urungkan. Permintaan hapus baru dikirim ke server setelah 5 detik berlalu. Jika server gagal menghapus, tugas dikembalikan ke daftar dan muncul pemberitahuan.

### D. Komunikasi dengan Server

File: `Index.html` dan `Kode.gs`

Baris: `Index.html` 395–405 (`isi`) dan 469–482 (`muatData`); `Kode.gs` 98–116 (`getTugas`)

Cuplikan kode:

```javascript
function muatData() {
  state.status = 'loading';
  render();
  google.script.run
    .withSuccessHandler(data => {
      state.tugas = data.map(x => Object.assign(x, { progres: x.status === 'Selesai' ? 100 : x.progres })); state.status = 'ok'; render();
      if (state.baruId) setTimeout(() => { state.baruId = null; }, 2000);
    })
    .withFailureHandler(err => {
      if (sesiHabis(err)) return;
      state.status = 'error'; state.galat = err.message; render();
    })
    .getTugas(state.token);
}
```

Halaman mengambil dan mengirim data ke server lewat `google.script.run`, dan setiap panggilan membawa token sesi. Satu variabel `state.status` menentukan tampilan fungsi `isi`:

- **Memuat:** muncul tiga baris kerangka (skeleton) yang berkilau.
- **Data kosong:** muncul pesan sesuai halaman, misalnya "Belum ada tugas. Tambahkan tugas pertamamu di atas!".
- **Galat:** muncul pesan "Gagal memuat data" beserta tombol **Coba lagi**.

Jika token sesi sudah habis, pengguna dikembalikan ke halaman masuk dengan pesan "Sesi berakhir".

### E. Tampilan Responsif

File: `Style.html`

Baris: 154–254 (bagian `/* ===== Responsif ===== */`; nomor baris bisa bergeser beberapa baris sesuai file kamu)

Cuplikan kode:

```css
/* Tablet dan ke bawah: sidebar jadi drawer */
@media (max-width: 900px) {
  .side { transform: translateX(-100%); }
  .side.buka { transform: none; box-shadow: 8px 0 30px rgba(0,0,0,.3); }
  .isi { margin-left: 0; }
  .burger { display: block; min-width: 44px; min-height: 44px; }
  .fgrid { grid-template-columns: 1fr 1fr; }
}

/* HP */
@media (max-width: 700px) {
  input, select, textarea { font-size: 16px; } /* cegah auto-zoom iOS */
  button { min-height: 44px; }
  .fgrid { grid-template-columns: 1fr; }
  .modal { align-items: flex-end; padding: 0; } /* modal jadi bottom sheet */
}
```

Aturan tampilan ada di stylesheet ini sehingga aplikasi tetap terbaca dan nyaman dipakai di HP, tablet, maupun laptop. Di layar kecil, sidebar berubah menjadi menu geser (drawer), formulir menjadi satu kolom, modal progres menjadi bottom sheet, dan ukuran tombol serta input disesuaikan untuk layar sentuh. Aplikasi juga memakai satuan `dvh` dan `env(safe-area-inset-*)` agar pas di layar HP yang memiliki notch.

## 6. Riwayat Proses Pengerjaan

Proses pengerjaan dilakukan melalui beberapa tahapan:

1. Menentukan kebutuhan aplikasi: mencatat tugas, tenggat, prioritas, progres, dan catatan per pengguna.
2. Merancang struktur data pada Google Sheets, yaitu sheet `Pengguna` dan `Tugas`.
3. Membuat logika server di Google Apps Script: akun, sesi, validasi, dan pengelolaan tugas.
4. Membuat tampilan dan interaksi di `Index.html` dan `Style.html`.
5. Menguji alur daftar, masuk, tambah tugas, ubah progres, dan hapus dengan urungkan.
6. Memperbaiki tampilan responsif: baris tugas di layar HP sempat melebar melewati layar, lalu diperbaiki dengan mengatur ulang grid dan lebar kolom di `Style.html`.
7. Menerbitkan aplikasi sebagai aplikasi web. Awalnya akses deployment masih "Hanya saya sendiri" dan dijalankan sebagai pengguna yang mengakses, sehingga akun lain tidak bisa membuka aplikasi. Setelah diubah menjadi "Jalankan sebagai: Saya" dan "Yang memiliki akses: Siapa saja", aplikasi berhasil dibuka dari jendela tamu (tanpa login Google).
8. Memperbarui versi deployment setiap kali kode berubah.

## 7. Kontribusi Saya

Kontribusi saya dalam project ini meliputi:

- Merancang alur dan tampilan aplikasi
- Menulis logika akun, sesi, dan validasi di Kode.gs
- Membuat interaksi di Index.html dan styling di Style.html
- Menguji aplikasi di berbagai ukuran layar dan memperbaiki kesalahan tampilan.
- Menerbitkan aplikasi dan mengatur akses deployment.
- Menyusun dokumentasi dan merekam video bukti.

## 8. Keputusan Teknis

**Validasi:** Semua input saya periksa dua kali. Validasi di browser (`Index.html`) memberi umpan balik cepat, misalnya "Format email tidak valid" atau "Judul minimal 3 karakter", sehingga data yang salah tidak sampai dikirim. Namun permintaan ke server bisa dibuat tanpa melewati halaman, jadi `Kode.gs` memeriksa ulang semua isian (panjang mapel, judul, deadline, prioritas, rentang progres 0–100, dan panjang catatan maksimal 500 karakter). Saya mengujinya dengan mengosongkan isian, memasukkan teks terlalu pendek atau terlalu panjang, dan memastikan pesan galat yang muncul sesuai.

**Data:** Setiap aksi atas tugas (lihat, ubah, hapus) memeriksa token sesi, lalu mencocokkan email pemilik pada fungsi `cariBaris_`. Dengan begitu, pengguna yang mengetahui ID tugas milik orang lain tetap tidak bisa membaca atau mengubahnya. Saya mengujinya dengan membuat beberapa akun berbeda dan memastikan masing-masing hanya melihat tugasnya sendiri. Hasilnya terlihat di sheet `Tugas`, di mana setiap baris terhubung ke email pemiliknya.

**Keamanan data:** Password disimpan sebagai hash SHA-256 dengan salt unik per pengguna, bukan teks asli, supaya password tidak bisa dibaca walaupun isi spreadsheet terlihat. Isian mapel, judul, dan catatan diset sebagai teks agar tidak dieksekusi sebagai rumus spreadsheet. Selain itu, semua teks yang ditampilkan di halaman melewati fungsi `esc()` agar tidak terbaca sebagai kode HTML.

**Keadaan:** Tampilan memiliki tiga keadaan yang ditangani di satu fungsi (`isi`): memuat (kerangka berkilau), galat (pesan dan tombol **Coba lagi**), dan kosong (pesan sesuai halaman). Dengan begitu pengguna selalu mendapat umpan balik yang jelas, dan semua halaman berperilaku konsisten.

**Interaksi:** Perubahan status, progres, dan penghapusan langsung tampil di layar tanpa menunggu server (optimistic update). Jika server gagal, tampilan dikembalikan seperti semula dan pengguna diberi tahu. Penghapusan ditunda 5 detik agar bisa diurungkan sebelum benar-benar dikirim.

**Responsif:** Tata letak disesuaikan dengan breakpoint untuk laptop, tablet, dan HP. Sidebar berubah menjadi menu geser, ukuran input 16px agar iPhone tidak memperbesar layar otomatis, dan modal menjadi bottom sheet di HP. Saya mengujinya di emulator DevTools dengan beberapa ukuran layar, dan menemukan baris tugas yang melebar di layar 375px, lalu memperbaikinya dengan mengatur ulang lebar kolom grid.

## 9. Penggunaan AI

AI digunakan sebagai alat bantu pada beberapa bagian: memperbaiki tampilan responsif di `Style.html`, menelusuri kendala akses deployment Google Apps Script, dan menyusun dokumentasi README. Saya sendiri yang menentukan fitur dan alur aplikasi, memasang dan menjalankan kode di Google Apps Script, menguji aplikasi dengan beberapa akun dan ukuran layar, mengatur deployment sampai bisa dibuka tanpa login Google, serta mengambil screenshot sebagai bukti. Setiap saran dari AI saya periksa dan coba sendiri, dan saya memastikan hasilnya sesuai dengan kode yang ada.


## 10. Bukti Visual Project


### A. Tampilan Aplikasi

<img width="1917" height="915" alt="image" src="https://github.com/user-attachments/assets/06dde529-6146-4aea-875f-84c9281a99f2" />

*Gambar 1. Halaman masuk dan daftar akun.*


<img width="1917" height="912" alt="image" src="https://github.com/user-attachments/assets/ac06fe91-7976-433a-8aee-b28c4f031e64" />

*Gambar 2. Dashboard Ringkasan berisi statistik dan tenggat terdekat.*


<img width="1917" height="908" alt="image" src="https://github.com/user-attachments/assets/d3f16c80-02b8-4042-ad73-6311393a1ad6" />


*Gambar 3. Halaman Tugas Saya dengan pencarian, filter, dan penanda tenggat.*


<img width="1917" height="913" alt="image" src="https://github.com/user-attachments/assets/dda34020-cd4c-4f41-88ed-e10ed88d2fad" />
<img width="1917" height="913" alt="image" src="https://github.com/user-attachments/assets/2264f20c-10bf-4eac-84e6-a70662074536" />


*Gambar 4. Halaman Per Mapel dan Riwayat.*

### B. Interaksi dan Tampilan HP


<img width="720" height="1600" alt="image" src="https://github.com/user-attachments/assets/3f5c17c5-9479-4205-8898-60249d5b8764" />


*Gambar 5. Tampilan aplikasi di layar HP.*

### C. Data di Google Sheets

<img width="1472" height="981" alt="image" src="https://github.com/user-attachments/assets/90c665e5-da1b-4e4e-beb4-eeb383c8fd51" />


*Gambar 6. Sheet `Tugas` berisi data tugas (kolom email diburamkan).*

<img width="1262" height="1027" alt="image" src="https://github.com/user-attachments/assets/c098901d-4501-439f-a2c6-bdff852d5380" />

*Gambar 10. Sheet `Pengguna` yang menyimpan salt dan hash, bukan password asli (data diburamkan).*

## 11. Kesimpulan

Melalui project Deadline.id, saya membuat aplikasi pencatat tugas sekolah yang menyimpan data per pengguna dengan aman. Server memeriksa ulang semua input dan kepemilikan data, sedangkan tampilan di browser dibuat interaktif dan responsif agar mudah dipakai di HP maupun laptop. Dengan begitu, siswa dapat memantau tenggat, prioritas, dan progres tugas dari satu tempat.

## 12. Cara Menjalankan Sendiri

1. Buat **Google Spreadsheet** baru.
2. Buka **Ekstensi → Apps Script**. Script harus dibuat dari dalam spreadsheet agar terhubung ke spreadsheet tersebut.
3. Buat tiga file dengan nama persis seperti ini lalu salin isinya dari repo:
   - `Kode.gs`
   - `Index.html`
   - `Style.html`
4. Klik **Terapkan → Deployment baru → Aplikasi web**, lalu atur:
   - **Jalankan sebagai:** Saya
   - **Yang memiliki akses:** Siapa saja
5. Setujui izin yang diminta, lalu buka URL berakhiran `/exec`.

Sheet `Pengguna` dan `Tugas` beserta headernya dibuat otomatis saat pertama kali dipakai, jadi tidak perlu disiapkan manual.

> Setiap kali kode diubah, perbarui lewat **Terapkan → Kelola deployment → ikon pensil → Versi baru** agar perubahan muncul di URL `/exec`.
>
> Bagikan URL `/exec` yang bersih (salin dari tombol **Salin** di Kelola deployment), bukan dari address bar yang memuat `/u/1/`, karena URL itu hanya berlaku di browser yang sama.

**Struktur project**

```
├── Kode.gs       # logika server: akun, sesi, validasi, CRUD tugas
├── Index.html    # tampilan dan logika sisi browser
└── Style.html    # styling (di-include ke Index.html)
```

**Struktur data**

- Sheet `Pengguna`: `Email`, `Nama`, `Salt`, `Hash`, `Dibuat`
- Sheet `Tugas`: `ID`, `Email`, `Mapel`, `Judul`, `Deadline`, `Prioritas`, `Status`, `Dibuat`, `Progres`, `Catatan`

## 13. Keamanan

- Semua input divalidasi ulang di server, bukan hanya di browser.
- Setiap aksi (lihat, ubah, hapus tugas) memeriksa token sesi dan mencocokkan email pemilik tugas.
- Password disimpan sebagai hash SHA-256 dengan salt, dan sesi login berlaku 6 jam.
- Isian mapel dan catatan diset sebagai teks agar tidak terbaca sebagai rumus spreadsheet.
- Data pengguna tersimpan di spreadsheet milik pemilik deployment, bukan di repo ini.

## 14. Kredit

Foto latar halaman masuk berasal dari [Unsplash](https://images.unsplash.com/photo-1758612215020-842383aadb9e?auto=format&fit=crop&w=1600&q=70).
