/**
 * 1. Menghasilkan username dari nama depan (Untuk Guru, Admin, Superadmin)
 * Contoh: "Drs. Budi Santoso, M.Pd." -> "budi"
 */
export function generateUsername(namaLengkap) {
  if (!namaLengkap) return '';
  // Bersihkan gelar/spasi di awal, ambil kata pertama
  const cleanName = namaLengkap.replace(/^(Drs\.|Dr\.|Ir\.|S\.Kom\.|S\.Pd\.|M\.Pd\.)\s*/gi, '').trim();
  const namaDepan = cleanName.split(' ')[0];
  return namaDepan.toLowerCase();
}

/**
 * 2. Menghasilkan password kombinasi otomatis sesuai aturan:
 * - 5 digit NISN terakhir dibaca dari belakang (kanan ke kiri)
 * - Ditambah 2 huruf pertama nama depan (huruf kapital)
 * Contoh: NISN "0123456789", Nama "Bagus Ganteng" 
 * -> 5 digit belakang asli: "56789" -> dibaca dari kanan: "98765"
 * -> 2 huruf depan nama: "BA"
 * -> Hasil Password: "98765BA"
 */
export function generateDefaultPassword(nisn, namaLengkap) {
  if (!nisn || !namaLengkap) return '';
  
  const cleanNisn = String(nisn).trim();
  // Ambil 5 digit terakhir, lalu balik urutannya (dari kanan ke kiri)
  const last5 = cleanNisn.slice(-5);
  const reversedLast5 = last5.split('').reverse().join('');
  
  // Ambil 2 huruf pertama dari nama depan (huruf kapital)
  const namaDepan = namaLengkap.trim().split(' ')[0];
  const duaHurufDepan = namaDepan.slice(0, 2).toUpperCase();
  
  return `${reversedLast5}${duaHurufDepan}`;
}