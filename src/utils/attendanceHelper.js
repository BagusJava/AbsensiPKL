import { supabase } from '../lib/supabaseClient';

/**
 * 1. Validasi Rentang Jam Absen Siswa (Default: 07.00 - 17.00)
 */
export function validateStudentAttendanceWindow(startTime = '07:00', endTime = '17:00') {
  const now = new Date();
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  
  const currentTimeInMinutes = currentHour * 60 + currentMinute;
  const [startH, startM] = startTime.split(':').map(Number);
  const [endH, endM] = endTime.split(':').map(Number);
  const startTimeInMinutes = startH * 60 + startM;
  const endTimeInMinutes = endH * 60 + endM;

  if (currentTimeInMinutes < startTimeInMinutes) {
    return { canAbsen: false, message: `Absensi belum dibuka. Dibuka pukul ${startTime} WIB.` };
  }
  
  if (currentTimeInMinutes > endTimeInMinutes) {
    return { canAbsen: false, message: 'Waktu absensi hari ini telah ditutup. Anda dianggap ALPHA.' };
  }

  return { canAbsen: true, message: 'Silakan lakukan verifikasi wajah.' };
}

/**
 * 2. Pembatasan Jam Akses Guru / Admin / Super Admin Melihat Detail Foto
 * Hanya boleh diakses pukul 11.00-12.00 DAN 18.00-05.00 pagi.
 */
export function validatePhotoViewAccess() {
  const now = new Date();
  const hour = now.getHours();

  const isLunchTime = hour >= 11 && hour < 12;
  const isNightTime = hour >= 18 || hour < 5;

  if (isLunchTime || isNightTime) {
    return { allowed: true, message: 'Akses foto diizinkan.' };
  }

  return { 
    allowed: false, 
    message: 'Akses ditolak! Detail foto siswa hanya dapat dilihat pukul 11.00-12.00 dan 18.00-05.00.' 
  };
}

/**
 * 3. Menyimpan Data Presensi Lengkap dengan Metadata GPS & Foto ke Supabase
 */
export async function submitPresensiSiswa({ nisn, nama, industri, latitude, longitude, alamat, fotoBlob }) {
  const fileName = `presensi_${nisn}_${Date.now()}.jpg`;
  
  // Upload foto ke Supabase Storage (pastikan bucket bernama 'foto_presensi' sudah dibuat di Supabase)
  const { error: uploadError } = await supabase.storage
    .from('foto_presensi')
    .upload(fileName, fotoBlob);

  if (uploadError) {
    return { success: false, message: 'Gagal mengunggah foto presensi: ' + uploadError.message };
  }

  // Ambil URL publik foto
  const { data: publicUrlData } = supabase.storage
    .from('foto_presensi')
    .getPublicUrl(fileName);

  const fotoUrl = publicUrlData.publicUrl;
  const currentTime = new Date().toTimeString().split(' ')[0];
  const currentDate = new Date().toISOString().split('T')[0];

  // Simpan record ke tabel 'absensi'
  const { error: insertError } = await supabase
    .from('absensi')
    .insert([
      {
        nisn: nisn,
        nama_siswa: nama,
        nama_industri: industri,
        latitude: latitude,
        longitude: longitude,
        alamat_lokasi: alamat,
        foto_url: fotoUrl,
        status: 'HADIR',
        jam_masuk: currentTime,
        tanggal: currentDate
      }
    ]);

  if (insertError) {
    return { success: false, message: 'Gagal menyimpan data absensi ke database.' };
  }

  return { success: true, message: 'Presensi berhasil disimpan dengan metadata lengkap!' };
}