// src/utils/attendanceHelper.js

// Ambil konfigurasi sistem dari localStorage
export function getSystemConfig() {
  const saved = localStorage.getItem('stack_presensi_config');
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch (e) {}
  }
  // Default konfigurasi aman jika belum disetting
  return {
    attendanceStart: "06:00",
    attendanceEnd: "09:00",
    photoWindow1Start: "06:00",
    photoWindow1End: "18:00",
  };
}

// Simpan konfigurasi sistem & trigger event agar komponen lain langsung update
export function saveSystemConfig(newConfig) {
  localStorage.setItem('stack_presensi_config', JSON.stringify(newConfig));
  // Kirim event kustom agar Dashboard tahu ada perubahan setting jam
  window.dispatchEvent(new Event('systemConfigChanged'));
}

// Fungsi konversi string jam (misal "07:00") ke total menit dari tengah malam
function timeToMinutes(timeStr) {
  if (!timeStr) return 0;
  const [h, m] = String(timeStr).split(':').map(num => parseInt(num, 10) || 0);
  return h * 60 + m;
}

// Validasi apakah jam sekarang masuk dalam rentang jam absensi siswa
export function validateAttendanceTime() {
  const config = getSystemConfig();
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const startMin = timeToMinutes(config.attendanceStart || "06:00");
  const endMin = timeToMinutes(config.attendanceEnd || "09:00");

  let isOpen = false;
  if (startMin <= endMin) {
    isOpen = currentMinutes >= startMin && currentMinutes <= endMin;
  } else {
    isOpen = currentMinutes >= startMin || currentMinutes <= endMin;
  }

  return {
    allowed: isOpen,
    message: isOpen ? "Absensi dibuka" : `Absensi hanya dapat dilakukan pukul ${config.attendanceStart} - ${config.attendanceEnd} WIB`
  };
}

// Alias fungsi yang dipanggil oleh Dashboard Siswa
export function validateStudentAttendanceWindow() {
  return validateAttendanceTime();
}

// Validasi rentang jam akses lihat foto detail (untuk Guru, Admin, & SuperAdmin)
export function validatePhotoViewAccess() {
  const config = getSystemConfig();
  const startStr = config.photoWindow1Start || "06:00";
  const endStr = config.photoWindow1End || "18:00";

  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const startMin = timeToMinutes(startStr);
  const endMin = timeToMinutes(endStr);

  let isAllowed = false;
  if (startMin <= endMin) {
    isAllowed = currentMinutes >= startMin && currentMinutes <= endMin;
  } else {
    isAllowed = currentMinutes >= startMin || currentMinutes <= endMin;
  }

  return {
    allowed: isAllowed,
    message: isAllowed ? "Akses foto diizinkan." : `Akses foto detail dikunci. Waktu akses yang diizinkan: ${startStr} - ${endStr} WIB.`
  };
}

// Alias fungsi pendukung lainnya
export function validatePhotoAccessWindow() {
  return validatePhotoViewAccess();
}