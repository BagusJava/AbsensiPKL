import { createClient } from '@supabase/supabase-js'

// Ganti URL dan KEY ini nanti dengan milik Bapak di dashboard Supabase
const SUPABASE_URL = 'https://ifwzmpinwemiotkjmcwp.supabase.co'
const SUPABASE_ANON_KEY = 'sb_publishable_me5-Fx2J-A_5MRH5SJv1gQ_VUiTOpeD'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)


import { supabase } from '../lib/supabaseClient';
import bcrypt from 'bcryptjs';
import { generateUsername, generateDefaultPassword } from './authHelper';

/**
 * CONTOH: Pendaftaran / Seed Data Siswa Baru ke Supabase
 */
export async function registerSiswaBaru(nisn, namaLengkap, industriId) {
  // 1. Buat password otomatis sesuai aturan Bapak
  const plainPassword = generateDefaultPassword(nisn, namaLengkap);
  
  // 2. Hash password sebelum disimpan ke database
  const salt = bcrypt.genSaltSync(10);
  const hashedPassword = bcrypt.hashSync(plainPassword, salt);

  // 3. Simpan ke tabel 'siswa' di Supabase
  const { data, error } = await supabase
    .from('siswa')
    .insert([
      {
        nisn: nisn,              // Login siswa wajib menggunakan NISN
        nama: namaLengkap,
        password_hash: hashedPassword, // Disimpan dalam bentuk hash
        industri_id: industriId,
        status: 'Aktif'
      }
    ]);

  if (error) {
    console.error("Gagal mendaftarkan siswa:", error.message);
    return { success: false, error: error.message };
  }

  return { success: true, defaultPassword: plainPassword }; // plainPassword bisa diberikan ke siswa saat sosialisasi
}

/**
 * CONTOH: Proses Login Pengguna (Siswa / Guru / Admin / Superadmin)
 */
export async function handleLogin(identifier, inputPassword, roleType) {
  let tableName = '';
  let queryColumn = '';

  // Tentukan tabel & kolom berdasarkan role
  if (roleType === 'siswa') {
    tableName = 'siswa';
    queryColumn = 'nisn'; // Siswa wajib pakai NISN
  } else if (roleType === 'guru') {
    tableName = 'guru';
    queryColumn = 'username'; // Guru, admin, superadmin pakai username
  } else if (roleType === 'admin' || roleType === 'superadmin') {
    tableName = 'admin';
    queryColumn = 'username';
  }

  // Ambil data user dari Supabase berdasarkan NISN atau Username
  const { data: userRecord, error } = await supabase
    .from(tableName)
    .select('*')
    .eq(queryColumn, identifier)
    .single();

  if (error || !userRecord) {
    return { success: false, message: 'Akun tidak ditemukan atau salah ID/Username!' };
  }

  // Verifikasi password yang diinput dengan password_hash di database
  const isPasswordValid = bcrypt.compareSync(inputPassword, userRecord.password_hash);

  if (!isPasswordValid) {
    return { success: false, message: 'Kata sandi salah!' };
  }

  return { success: true, user: userRecord, message: 'Login Berhasil!' };
}