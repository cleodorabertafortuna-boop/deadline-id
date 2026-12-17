const SH_TUGAS = 'Tugas';
const SH_USER = 'Pengguna';
const HDR_TUGAS = ['ID', 'Email', 'Mapel', 'Judul', 'Deadline', 'Prioritas', 'Status', 'Dibuat', 'Progres', 'Catatan'];
const HDR_USER = ['Email', 'Nama', 'Salt', 'Hash', 'Dibuat'];
const SESI_DETIK = 21600; // sesi login berlaku 6 jam
// Dipakai hanya untuk menguji C4. Kembalikan ke 0 dan false sebelum merekam video akhir.
const SIMULASI = { delayMs: 0, galat: false };

function doGet() {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('Deadline.id')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover');
}

// Menyisipkan isi file HTML lain (misalnya Style) ke dalam Index
function include(nama) {
  return HtmlService.createHtmlOutputFromFile(nama).getContent();
}

function sheet_(nama, hdr) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(nama);
  if (!sh) {
    sh = ss.insertSheet(nama);
    sh.appendRow(hdr);
    sh.setFrozenRows(1);
  }
  // Sheet lama yang belum punya kolom baru ikut dilengkapi headernya
  if (sh.getLastColumn() < hdr.length) sh.getRange(1, 1, 1, hdr.length).setValues([hdr]);
  return sh;
}

// ===== Akun dan sesi =====
function hash_(salt, pw) {
  const raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + pw, Utilities.Charset.UTF_8);
  return Utilities.base64Encode(raw);
}

function cariUser_(email) {
  const rows = sheet_(SH_USER, HDR_USER).getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0] === email) return { nama: rows[i][1], salt: rows[i][2], hash: rows[i][3] };
  }
  return null;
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

function daftar(d) {
  const nama = String((d && d.nama) || '').trim();
  const email = String((d && d.email) || '').trim().toLowerCase();
  const pw = String((d && d.password) || '');
  if (nama.length < 2) throw new Error('Nama minimal 2 karakter.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Format email tidak valid.');
  if (pw.length < 6) throw new Error('Password minimal 6 karakter.');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (cariUser_(email)) throw new Error('Email sudah terdaftar. Silakan masuk.');
    const salt = Utilities.getUuid();
    sheet_(SH_USER, HDR_USER).appendRow([email, nama, salt, hash_(salt, pw), new Date()]);
  } finally {
    lock.releaseLock();
  }
  return buatSesi_(email, nama);
}

function masuk(d) {
  const email = String((d && d.email) || '').trim().toLowerCase();
  const u = cariUser_(email);
  if (!u || u.hash !== hash_(u.salt, String((d && d.password) || ''))) {
    throw new Error('Email atau password salah.');
  }
  return buatSesi_(email, u.nama);
}

function infoSesi(token) {
  return { nama: sesi_(token).nama };
}

function keluar(token) {
  if (token) CacheService.getScriptCache().remove(token);
  return true;
}

// ===== Tugas (setiap pengguna hanya melihat tugasnya sendiri) =====
function getTugas(token) {
  const s = sesi_(token);
  if (SIMULASI.delayMs) Utilities.sleep(SIMULASI.delayMs);
  if (SIMULASI.galat) throw new Error('Simulasi galat server');
  const rows = sheet_(SH_TUGAS, HDR_TUGAS).getDataRange().getValues();
  rows.shift();
  const tz = Session.getScriptTimeZone();
  return rows.filter(r => r[0] !== '' && r[1] === s.email).map(r => ({
    id: String(r[0]),
    mapel: r[2],
    judul: r[3],
    // Objek Date tidak bisa dikirim lewat google.script.run, jadi diubah jadi teks
    deadline: r[4] instanceof Date ? Utilities.formatDate(r[4], tz, 'yyyy-MM-dd') : String(r[4]),
    prioritas: r[5],
    status: r[6],
    progres: Number(r[8]) || 0,
    catatan: String(r[9] || '')
  }));
}

function validasiTugas_(d) {
  const mapel = String((d && d.mapel) || '').trim();
  if (mapel.length < 2 || mapel.length > 40) throw new Error('Mapel 2-40 karakter.');
  if (!d.judul || d.judul.trim().length < 3) throw new Error('Judul minimal 3 karakter.');
  if (!d.deadline) throw new Error('Deadline wajib diisi.');
  if (['Rendah', 'Sedang', 'Tinggi'].indexOf(d.prioritas) === -1) throw new Error('Prioritas tidak valid.');
}

function addTugas(token, d) {
  const s = sesi_(token);
  validasiTugas_(d); // validasi ulang di server, karena validasi browser bisa dilewati
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const id = Utilities.getUuid();
    // Kolom mapel dan judul diset sebagai teks agar isian berawalan = tidak dibaca sebagai rumus
    const sh = sheet_(SH_TUGAS, HDR_TUGAS);
    const baris = sh.getLastRow() + 1;
    sh.getRange(baris, 3, 1, 2).setNumberFormat('@');
    sh.getRange(baris, 1, 1, 10).setValues([[id, s.email, d.mapel.trim(), d.judul.trim(), d.deadline, d.prioritas, 'Belum', new Date(), 0, '']]);
    return { id: id };
  } finally {
    lock.releaseLock();
  }
}

function cariBaris_(sh, id, email) {
  const rows = sh.getRange(1, 1, sh.getLastRow(), 2).getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === String(id) && rows[i][1] === email) return i + 1;
  }
  throw new Error('Tugas tidak ditemukan.');
}

function updateStatus(token, id, status) {
  const s = sesi_(token);
  if (['Belum', 'Selesai'].indexOf(status) === -1) throw new Error('Status tidak valid.');
  const sh = sheet_(SH_TUGAS, HDR_TUGAS);
  const baris = cariBaris_(sh, id, s.email);
  sh.getRange(baris, 7).setValue(status);
  const sel = sh.getRange(baris, 9);
  // Selesai berarti progres 100%. Batal selesai mengembalikan progres ke 0%.
  if (status === 'Selesai') sel.setValue(100);
  else if (Number(sel.getValue()) >= 100) sel.setValue(0);
  return true;
}

function updateProgres(token, id, progres, catatan) {
  const s = sesi_(token);
  const p = Number(progres);
  if (!Number.isInteger(p) || p < 0 || p > 100) throw new Error('Progres harus angka bulat 0-100.');
  const cat = String(catatan || '').trim();
  if (cat.length > 500) throw new Error('Catatan maksimal 500 karakter.');
  const sh = sheet_(SH_TUGAS, HDR_TUGAS);
  const baris = cariBaris_(sh, id, s.email);
  sh.getRange(baris, 7).setValue(p >= 100 ? 'Selesai' : 'Belum');
  sh.getRange(baris, 9).setValue(p);
  sh.getRange(baris, 10).setNumberFormat('@').setValue(cat);
  return true;
}

function deleteTugas(token, id) {
  const s = sesi_(token);
  const sh = sheet_(SH_TUGAS, HDR_TUGAS);
  sh.deleteRow(cariBaris_(sh, id, s.email));
  return true;
}
