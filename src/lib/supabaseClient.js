import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://ifwzmpinwemiotkjmcwp.supabase.co';
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_me5-Fx2J-A_5MRH5SJv1gQ_VUiTOpeD';

export const supabase = createClient(supabaseUrl, supabaseKey);

/**
 * 1. Menghasilkan username dari nama depan (Untuk Guru, Admin, Superadmin)
 * Contoh: "Drs. Budi Santoso, M.Pd." -> "budi"
 */
export function generateUsername(namaLengkap) {
  if (!namaLengkap) return '';
  const cleanName = namaLengkap.replace(/^(Drs\.|Dr\.|Ir\.|S\.Kom\.|S\.Pd\.|M\.Pd\.)\s*/gi, '').trim();
  const namaDepan = cleanName.split(' ')[0];
  return namaDepan ? namaDepan.toLowerCase() : '';
}

/**
 * 2. Menghasilkan password kombinasi otomatis sesuai aturan:
 * - 5 digit NISN terakhir dibaca dari belakang (kanan ke kiri)
 * - Ditambah 2 huruf pertama nama depan (huruf kapital)
 */
export function generateDefaultPassword(nisn, namaLengkap) {
  if (!nisn || !namaLengkap) return 'smkn1kepanjen2026';
  
  const cleanNisn = String(nisn).trim();
  const last5 = cleanNisn.slice(-5);
  const reversedLast5 = last5.split('').reverse().join('');
  
  const namaDepan = namaLengkap.trim().split(' ')[0] || '';
  const duaHurufDepan = namaDepan.slice(0, 2).toUpperCase();
  
  return `${reversedLast5}${duaHurufDepan}`;
}