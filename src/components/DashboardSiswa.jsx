import React from 'react';

export default function DashboardSiswa() {
  return (
    <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl">
      <h2 className="text-xl font-bold mb-4 text-emerald-400">Dashboard Siswa (Mobile First)</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
          <h3 className="font-semibold text-white mb-2">Menu Hadir (WFO / WFA)</h3>
          <p className="text-sm text-slate-400 mb-4">Aktifkan GPS & Kamera wajah untuk absensi harian.</p>
          <button className="w-full bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition">
            Buka Menu Hadir
          </button>
        </div>
        <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
          <h3 className="font-semibold text-white mb-2">Menu Ijin (Sakit / Keperluan)</h3>
          <p className="text-sm text-slate-400 mb-4">Pengajuan izin sakit atau keperluan mendesak.</p>
          <button className="w-full bg-amber-600 hover:bg-amber-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition">
            Buka Menu Ijin
          </button>
        </div>
      </div>
    </div>
  )
}