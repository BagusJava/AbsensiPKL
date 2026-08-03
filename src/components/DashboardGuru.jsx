import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { 
  Users, MapPin, CheckCircle2, Clock, Search, 
  Sun, Moon, LogOut, AlertTriangle, ShieldCheck,
  Hash, Building2, Calendar, ChevronLeft, ChevronRight, Filter
} from 'lucide-react';

export default function DashboardGuru({ onLogout }) {
  // State Tema & Logout
  const [darkMode, setDarkMode] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  // State Data Guru
  const [guruData, setGuruData] = useState({
    nama: "Drs. Budi Santoso, M.Pd.",
    nip: "19780512 200501 1 008",
    listDudi: [
      "PT PJB Karangkates Malang",
      "CV Karya Mandiri Kepanjen",
      "Golden Tulip Hotel Batu",
      "Dinas Kominfo Kab. Malang",
      "PT Telkom Indonesia Malang",
      "Studio Animasi Malang"
    ],
    totalSiswa: 5
  });

  // State Tanggal & Filter Harian (Default Hari Ini: YYYY-MM-DD)
  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('semua'); // 'semua' | 'hadir' | 'belum' | 'izin'

  // Data Dummy Presensi Harian Siswa Bimbingan
  const [siswaBimbingan, setSiswaBimbingan] = useState([
    { id: 1, nama: "Ahmad Rayhan Pratama", nisn: "0068291029", industri: "PT PJB Karangkates Malang", tanggal: todayStr, jamMasuk: "06:48 WIB", metode: "WFO", status: "Hadir" },
    { id: 2, nama: "Ahmad Fauzi", nisn: "2026001", industri: "CV Karya Mandiri Kepanjen", tanggal: todayStr, jamMasuk: "06:55 WIB", metode: "WFO", status: "Hadir" },
    { id: 3, nama: "Joko Anwar", nisn: "2026002", industri: "Golden Tulip Hotel Batu", tanggal: todayStr, jamMasuk: "07:10 WIB", metode: "WFA", status: "Hadir" },
    { id: 4, nama: "Bagus Siswa Teladan", nisn: "2026003", industri: "PT PJB Karangkates Malang", tanggal: todayStr, jamMasuk: "-", metode: "-", status: "Belum Presensi" },
    { id: 5, nama: "Citra Dewi", nisn: "2026004", industri: "Dinas Kominfo Kab. Malang", tanggal: todayStr, jamMasuk: "-", metode: "-", status: "Izin" },
  ]);

  // Logout Handler
  const handleConfirmLogout = async () => {
    setShowLogoutModal(false);
    await supabase.auth.signOut().catch(() => {});
    if (onLogout) {
      onLogout();
    } else {
      window.location.reload();
    }
  };

  // Filter Data Berdasarkan Tanggal, Pencarian, & Status
  const filteredSiswa = siswaBimbingan.filter(siswa => {
    const matchSearch = siswa.nama.toLowerCase().includes(searchQuery.toLowerCase()) || 
                        siswa.industri.toLowerCase().includes(searchQuery.toLowerCase());
    const matchStatus = 
      selectedStatusFilter === 'semua' ? true :
      selectedStatusFilter === 'hadir' ? siswa.status === 'Hadir' :
      selectedStatusFilter === 'belum' ? siswa.status === 'Belum Presensi' :
      selectedStatusFilter === 'izin' ? (siswa.status === 'Izin' || siswa.status === 'Sakit') : true;

    return matchSearch && matchStatus;
  });

  return (
    <div className={`${darkMode ? 'dark' : ''}`}>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 transition-colors duration-300 p-4 md:p-8 relative">
        <div className="max-w-6xl mx-auto space-y-6">

          {/* HEADER DASHBOARD GURU */}
          <header className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-slate-200/80 dark:border-slate-700">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white font-black text-xl tracking-wider shadow-md shadow-blue-500/20">
                ST
              </div>
              <div>
                <h1 className="font-extrabold text-lg tracking-tight text-slate-900 dark:text-white">STACK PRESENSI</h1>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-black tracking-wide bg-emerald-600 text-white shadow-md shadow-emerald-600/20 uppercase">
                GURU
              </span>

              <button
                onClick={() => setDarkMode(!darkMode)}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600 transition-all"
                title="Ubah Tema"
              >
                {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
              </button>

              <button
                onClick={() => setShowLogoutModal(true)}
                className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200 dark:border-rose-800 transition-all flex items-center gap-1.5 text-xs font-bold"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden md:inline">Sign Out</span>
              </button>
            </div>
          </header>

          {/* GAMBAR 1 REVISI: KARTU BIRU GURU (DUDI 3 KANAN & ANGKA 5 MERAH) */}
          <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-3xl p-6 text-white shadow-xl shadow-blue-600/20 relative overflow-hidden">
            <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-white/10 rounded-full blur-2xl pointer-events-none" />
            
            <div className="relative z-10 space-y-4">
              
              {/* Nama Guru */}
              <div>
                <span className="text-[11px] uppercase tracking-wider text-blue-200 font-bold block mb-0.5">Nama Guru Pembimbing</span>
                <h2 className="text-2xl font-black tracking-tight">{guruData.nama}</h2>
              </div>

              {/* NIP Guru */}
              <div className="flex items-center gap-2 text-sm bg-black/20 px-3.5 py-2 rounded-xl border border-white/10 w-fit">
                <span className="font-bold text-blue-200 flex items-center gap-1">
                  <Hash className="w-4 h-4 opacity-75" /> NIP Guru:
                </span>
                <span className="font-mono font-extrabold text-white">{guruData.nip}</span>
              </div>

              {/* GAMBAR 1: DAFTAR DUDI DIBUAT GRID 3 KE KANAN */}
              <div className="space-y-2">
                <span className="text-[11px] uppercase tracking-wider text-blue-200 font-bold block">
                  Daftar DUDI / Industri yang Di-ampu:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {guruData.listDudi.map((dudi, idx) => (
                    <div 
                      key={idx} 
                      className="flex items-center gap-2 text-xs bg-black/20 px-3 py-2 rounded-xl border border-white/10 font-semibold truncate"
                    >
                      <Building2 className="w-3.5 h-3.5 text-blue-200 flex-shrink-0" />
                      <span className="truncate">{dudi}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* GAMBAR 1: TOTAL SISWA BIMBINGAN DENGAN ANGKA 5 WARNA MERAH */}
              <div className="flex items-center gap-2 text-sm bg-black/20 px-3.5 py-2 rounded-xl border border-white/10 w-fit">
                <span className="font-bold text-blue-200 flex items-center gap-1">
                  <Users className="w-4 h-4 opacity-75" /> Total Siswa Bimbingan:
                </span>
                <span className="font-black text-rose-400 text-base bg-black/40 px-2.5 py-0.5 rounded-lg border border-rose-500/30">
                  <span className="text-rose-500 font-extrabold text-lg mr-1">{guruData.totalSiswa}</span> Siswa
                </span>
              </div>

            </div>
          </div>

          {/* STATISTIK RINGKASAN */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center gap-3">
              <div className="p-3 bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 rounded-xl">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] text-slate-500 font-semibold uppercase">Total Bimbingan</p>
                <p className="text-lg font-black text-slate-900 dark:text-white">{guruData.totalSiswa} Siswa</p>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center gap-3">
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 rounded-xl">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] text-slate-500 font-semibold uppercase">Sudah Absen</p>
                <p className="text-lg font-black text-emerald-600 dark:text-emerald-400">3 Siswa</p>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center gap-3">
              <div className="p-3 bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400 rounded-xl">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] text-slate-500 font-semibold uppercase">Belum Absen</p>
                <p className="text-lg font-black text-amber-600 dark:text-amber-400">1 Siswa</p>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center gap-3">
              <div className="p-3 bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 rounded-xl">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] text-slate-500 font-semibold uppercase">Izin / Sakit</p>
                <p className="text-lg font-black text-blue-600 dark:text-blue-400">1 Siswa</p>
              </div>
            </div>
          </div>

          {/* GAMBAR 2 REVISI: TABEL DENGAN FILTER TANGGAL & STATUS LENGKAP HARIAN */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 space-y-4">
            
            {/* Control Panel Filter: Tanggal & Pencarian */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-700 pb-4">
              
              {/* Header Tabel & Pemilih Tanggal */}
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-900 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700">
                  <Calendar className="w-4 h-4 text-blue-500" />
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Tanggal:</span>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="bg-transparent text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Input Pencarian */}
              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Cari nama siswa / industri..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

            </div>

            {/* GAMBAR 2: FILTER STATUS LENGKAP HARIAN */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400 font-semibold mr-1 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5" /> Filter Status:
              </span>
              
              <button
                onClick={() => setSelectedStatusFilter('semua')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${selectedStatusFilter === 'semua' ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}
              >
                Semua
              </button>

              <button
                onClick={() => setSelectedStatusFilter('hadir')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${selectedStatusFilter === 'hadir' ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}
              >
                Hadir
              </button>

              <button
                onClick={() => setSelectedStatusFilter('belum')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${selectedStatusFilter === 'belum' ? 'bg-amber-600 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}
              >
                Belum Absen
              </button>

              <button
                onClick={() => setSelectedStatusFilter('izin')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${selectedStatusFilter === 'izin' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}
              >
                Izin / Sakit
              </button>
            </div>

            {/* TABEL PRESENSI HARIAN RINGKAS */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-400 uppercase text-[10px]">
                    <th className="py-3 px-2">Siswa</th>
                    <th className="py-3 px-2">Tempat Industri</th>
                    <th className="py-3 px-2">Jam Masuk</th>
                    <th className="py-3 px-2">Metode</th>
                    <th className="py-3 px-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                  {filteredSiswa.length > 0 ? (
                    filteredSiswa.map((siswa) => (
                      <tr key={siswa.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-700/30 transition-all">
                        <td className="py-3.5 px-2 font-bold text-slate-800 dark:text-slate-200">
                          {siswa.nama}
                          <span className="block text-[10px] text-slate-400 font-mono font-normal">NISN: {siswa.nisn}</span>
                        </td>
                        <td className="py-3.5 px-2 text-slate-600 dark:text-slate-300">{siswa.industri}</td>
                        <td className="py-3.5 px-2 font-mono font-semibold">{siswa.jamMasuk}</td>
                        <td className="py-3.5 px-2">
                          {siswa.metode !== '-' ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
                              {siswa.metode}
                            </span>
                          ) : '-'}
                        </td>
                        <td className="py-3.5 px-2">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                            siswa.status === 'Hadir' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' :
                            siswa.status === 'Belum Presensi' ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' :
                            'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                          }`}>
                            {siswa.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5" className="py-6 text-center text-slate-400 text-xs">
                        Tidak ada data presensi siswa yang sesuai dengan filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

          </div>

          {/* POP-UP MODAL KONFIRMASI SIGN OUT */}
          {showLogoutModal && (
            <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-800 w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-700 text-center space-y-5 animate-scale-in">
                
                <div className="w-14 h-14 rounded-2xl bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 mx-auto flex items-center justify-center">
                  <AlertTriangle className="w-7 h-7" />
                </div>

                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Konfirmasi Keluar</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Apakah Anda yakin ingin keluar dari akun sistem presensi ini?</p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setShowLogoutModal(false)}
                    className="flex-1 py-3 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-bold rounded-2xl text-xs transition-all"
                  >
                    Batal
                  </button>
                  <button
                    onClick={handleConfirmLogout}
                    className="flex-1 py-3 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-2xl text-xs shadow-lg shadow-rose-600/30 transition-all"
                  >
                    Ya, Keluar
                  </button>
                </div>

              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}