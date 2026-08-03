// src/utils/attendanceHelper.js

// Ambil konfigurasi sistem dari localStorage
export function getSystemConfig() {
  const saved = localStorage.getItem('stack_presensi_config');
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch (e) {
      // fallback
    }
  }
  return {
    attendanceStart: "07:00",
    attendanceEnd: "17:00",
    photoWindow1Start: "11:00",
    photoWindow1End: "12:00",
    photoWindow2Start: "18:00",
    photoWindow2End: "05:00",
  };
}

// Simpan konfigurasi sistem
export function saveSystemConfig(newConfig) {
  localStorage.setItem('stack_presensi_config', JSON.stringify(newConfig));
}

// Validasi apakah jam sekarang masuk dalam rentang jam absensi siswa
export function validateAttendanceTime() {
  const config = getSystemConfig();
  const now = new Date();
  const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  
  const isOpen = currentTime >= config.attendanceStart && currentTime <= config.attendanceEnd;
  return {
    allowed: isOpen,
    message: isOpen ? "Absensi dibuka" : `Absensi hanya dapat dilakukan pukul ${config.attendanceStart} - ${config.attendanceEnd}`
  };
}

// Validasi apakah guru/admin diizinkan melihat foto berdasarkan jam yang diatur super admin
export function validatePhotoViewAccess() {
  const config = getSystemConfig();
  const now = new Date();
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  const currentTimeMin = currentHour * 60 + currentMinute;

  const toMin = (timeStr) => {
    const [h, m] = timeStr.split(':').map(Number);
    return h * 60 + m;
  };

  const start1 = toMin(config.photoWindow1Start);
  const end1 = toMin(config.photoWindow1End);
  const start2 = toMin(config.photoWindow2Start);
  const end2 = toMin(config.photoWindow2End);

  let inWindow1 = currentTimeMin >= start1 && currentTimeMin <= end1;
  let inWindow2 = false;
  if (start2 > end2) {
    inWindow2 = currentTimeMin >= start2 || currentTimeMin <= end2;
  } else {
    inWindow2 = currentTimeMin >= start2 && currentTimeMin <= end2;
  }

  const allowed = inWindow1 || inWindow2;

  return {
    allowed,
    message: allowed 
      ? "Akses foto diizinkan." 
      : `Akses foto hanya diizinkan pada pukul ${config.photoWindow1Start} - ${config.photoWindow1End} atau ${config.photoWindow2Start} - ${config.photoWindow2End}.`
  };
}