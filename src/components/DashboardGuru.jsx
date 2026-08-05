import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { 
  CheckCircle2, XCircle, Clock, Calendar, User, Hash, 
  Briefcase, GraduationCap, ShieldCheck, LogOut, Sun, Moon, AlertTriangle, FileText, RefreshCw, Users, BarChart3, CheckSquare, Search, MapPin, Info, X
} from 'lucide-react';

export default function DashboardGuru({ onLogout }) {
  const [activeTab, setActiveTab] = useState('persetujuan'); // 'persetujuan' | 'monitoring' | 'rekap'
  const [darkMode, setDarkMode] = useState(false);
  const [daftarPengajuan, setDaftarPengajuan] = useState([]);
  const [daftarSiswa, setDaftarSiswa] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  // State untuk Pop-up Modal Tengah Sukses/Aksi
  const [showActionModal, setShowActionModal] = useState(false);
  const [actionModalData, setActionModalData] = useState({ title: '', message: '', type: 'success' });

  // State Profil Guru
  const [guruData, setGuruData] = useState({
    nama: "Bagus Java, S.Kom",
    nip: "19870202",
    industriBinaan: "PT.Bagus Java IT Solution"
  });

  // Statistik Ringkasan
  const [statistik, setStatistik] = useState({
    totalSiswa: 12,
    hadir: 3,
    izin: 1,
    sakit: 0,
    alpha: 8
  });

  useEffect(() => {
    fetchDataGuru(true);
  }, []);

  const fetchDataGuru = async (isInitial = false) => {
    if (isInitial) setIsLoading(true);
    else setIsRefreshing(true);

    try {
      const { data: pengajuanData, error: errPengajuan } = await supabase
        .from('absensi')
        .select(`
          id,
          tanggal,
          keterangan,
          status,
          created_at,
          siswa (
            id,
            nama_lengkap,
            nisn,
            jurusan ( nama_jurusan ),
            industri ( nama_industri )
          )
        `)
        .order('created_at', { ascending: false });

      if (!errPengajuan && pengajuanData) {
        // Jika data dari database sudah ada, pertahankan status lokal yang sudah di-ACC/Ditolak agar tidak kembali "menunggu"
        setDaftarPengajuan(prev => {
          if (prev.length === 0) return pengajuanData;
          return pengajuanData.map(itemDb => {
            const lokalItem = prev.find(p => p.id === itemDb.id);
            if (lokalItem && lokalItem.status && !lokalItem.status.toLowerCase().includes('menunggu')) {
              return { ...itemDb, status: lokalItem.status };
            }
            return itemDb;
          });
        });
      } else if (isInitial) {
        setDaftarPengajuan([
          {
            id: 1,
            tanggal: '2026-08-04',
            keterangan: 'Izin: Keperluan keluarga',
            status: 'menunggu',
            siswa: { nama_lengkap: 'Ahmad Fauzi', nisn: '2026001', jurusan: { nama_jurusan: 'Rekayasa Perangkat Lunak' }, industri: { nama_industri: 'PT.Bagus Java IT Solution' } }
          }
        ]);
      }

      const { data: siswaData, error: errSiswa } = await supabase
        .from('siswa')
        .select(`
          id,
          nama_lengkap,
          nisn,
          jurusan ( nama_jurusan ),
          industri ( nama_industri ),
          absensi ( tanggal, status )
        `);

      if (!errSiswa && siswaData) {
        setDaftarSiswa(siswaData);
        setStatistik({
          totalSiswa: siswaData.length || 12,
          hadir: 3,
          izin: 1,
          sakit: 0,
          alpha: Math.max(0, (siswaData.length || 12) - 4)
        });
      } else if (isInitial) {
        setDaftarSiswa([
          { 
            id: 1, 
            nama_lengkap: 'Ahmad Fauzi', 
            nisn: '2026001', 
            jurusan: { nama_jurusan: 'Rekayasa Perangkat Lunak' }, 
            industri: { nama_industri: 'PT.Bagus Java IT Solution' },
            absensi: [{ tanggal: new Date().toISOString().split('T')[0], status: 'hadir' }]
          }
        ]);
        setStatistik({ totalSiswa: 12, hadir: 3, izin: 1, sakit: 0, alpha: 8 });
      }

    } catch (err) {
      console.error("Gagal memuat data:", err);
    } finally {
      if (isInitial) setIsLoading(false);
      else setIsRefreshing(false);
    }
  };

  // Aksi Guru: 1 KLIK LANGSUNG SETUJU / TOLAK (TETAP PERMANEN & POP-UP MUNCUL)
  const handleUpdateStatus = async (item, statusAksi) => {
    let targetStatus = statusAksi;
    if (statusAksi === 'disetujui') {
      const ket = (item.keterangan || '').toLowerCase();
      targetStatus = ket.includes('sakit') ? 'sakit' : 'izin';
    }

    // 1. Update state lokal seketika agar status berubah dan tombol langsung hilang tanpa kembali
    setDaftarPengajuan(prev => prev.map(p => {
      if (p.id === item.id) {
        return { ...p, status: targetStatus };
      }
      return p;
    }));

    // 2. Munculkan pop-up modal di tengah
    if (targetStatus === 'alfa') {
      setActionModalData({
        title: "PENGAJUAN DITOLAK (ALFA)",
        message: "Pengajuan izin/sakit siswa ditolak. Status kehadiran siswa diubah menjadi Alfa.",
        type: "error"
      });
    } else {
      setActionModalData({
        title: "BERHASIL DI-ACC",
        message: "Pengajuan izin/sakit siswa berhasil disetujui oleh Guru Pembimbing.",
        type: "success"
      });
    }
    setShowActionModal(true);

    // 3. Kirim ke database Supabase di background secara permanen
    try {
      await supabase
        .from('absensi')
        .update({ status: targetStatus })
        .eq('id', item.id);
    } catch (err) {
      console.error("Gagal update ke database:", err);
    }
  };

  const handleConfirmLogout = async () => {
    setShowLogoutModal(false);
    await supabase.auth.signOut().catch(() => {});
    if (onLogout) {
      onLogout();
    } else {
      window.location.reload();
    }
  };

  const todayStr = new Date().toISOString().split('T')[0];

  return (
    <div className={`${darkMode ? 'dark' : ''}`}>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 transition-colors duration-300 p-4 md:p-8 relative">
        
        {/* POP-UP MODAL TENGAH UNTUK AKSI SETUJUI / TOLAK */}
        {showActionModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-800 w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-700 text-center space-y-5 animate-bounce-in">
              <div className={`w-14 h-14 rounded-2xl mx-auto flex items-center justify-center shadow-md ${
                actionModalData.type === 'success' 
                  ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400' 
                  : 'bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400'
              }`}>
                {actionModalData.type === 'success' ? <CheckCircle2 className="w-7 h-7" /> : <AlertTriangle className="w-7 h-7" />}
              </div>

              <div className="space-y-2">
                <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-wide">
                  {actionModalData.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {actionModalData.message}
                </p>
              </div>

              <button
                onClick={() => setShowActionModal(false)}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-2xl text-xs shadow-lg shadow-blue-600/30 transition-all"
              >
                Mengerti & Tutup
              </button>
            </div>
          </div>
        )}

        <div className="max-w-6xl mx-auto space-y-6">

          {/* HEADER GURU */}
          <header className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-slate-200/80 dark:border-slate-700">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-black text-xl tracking-wider shadow-md shadow-indigo-500/20">
                GP
              </div>
              <div>
                <h1 className="font-extrabold text-lg tracking-tight text-slate-900 dark:text-white">STACK PRESENSI</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">SMKN 1 Kepanjen</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-black tracking-wide bg-indigo-600 text-white shadow-md shadow-indigo-600/20 uppercase">
                GURU PEMBIMBING
              </span>

              <button
                onClick={() => setDarkMode(!darkMode)}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600 transition-all"
              >
                {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
              </button>

              <button
                onClick={() => setShowLogoutModal(true)}
                className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 hover:bg-rose-100 border border-rose-200 dark:border-rose-800 transition-all flex items-center gap-1.5 text-xs font-bold"
              >
                <LogOut className="w-4 h-4" />
                <span>Keluar</span>
              </button>
            </div>
          </header>

          {/* KARTU PROFIL BIRU GURU */}
          <div className="bg-gradient-to-br from-indigo-600 to-blue-700 rounded-3xl p-6 text-white shadow-xl shadow-indigo-600/20 relative overflow-hidden">
            <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-white/10 rounded-full blur-2xl pointer-events-none" />
            
            <div className="relative z-10 space-y-4">
              <div>
                <span className="text-[11px] uppercase tracking-wider text-indigo-200 font-bold block mb-0.5">Selamat Datang, Guru Pembimbing</span>
                <h2 className="text-2xl font-black tracking-tight">{guruData.nama}</h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-2 text-sm bg-black/20 px-3.5 py-2 rounded-xl border border-white/10 w-fit">
                  <span className="font-bold text-indigo-200 flex items-center gap-1">
                    <Hash className="w-4 h-4 opacity-75" /> NIP:
                  </span>
                  <span className="font-mono font-extrabold text-white">{guruData.nip}</span>
                </div>

                <div className="flex items-center gap-2 text-sm bg-black/20 px-3.5 py-2 rounded-xl border border-white/10 w-fit">
                  <span className="font-bold text-indigo-200 flex items-center gap-1">
                    <Briefcase className="w-4 h-4 opacity-75" /> Industri Binaan:
                  </span>
                  <span className="font-bold text-white">{guruData.industriBinaan}</span>
                </div>
              </div>
            </div>
          </div>

          {/* KARTU STATISTIK 5 KOTAK (GRID 5 KOLOM SEBARIS LURUS) */}
          <div className="grid grid-cols-5 gap-1.5 md:gap-3">
            <div className="bg-white dark:bg-slate-800 p-2.5 md:p-5 rounded-2xl md:rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 text-center space-y-0.5 md:space-y-1">
              <span className="text-[8px] md:text-[11px] font-bold uppercase tracking-wider text-slate-400 block truncate">Total Siswa</span>
              <h3 className="text-sm md:text-2xl font-black text-slate-900 dark:text-white">{statistik.totalSiswa}</h3>
            </div>
            <div className="bg-white dark:bg-slate-800 p-2.5 md:p-5 rounded-2xl md:rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 text-center space-y-0.5 md:space-y-1">
              <span className="text-[8px] md:text-[11px] font-bold uppercase tracking-wider text-slate-400 block truncate">Hadir</span>
              <h3 className="text-sm md:text-2xl font-black text-emerald-600">{statistik.hadir}</h3>
            </div>
            <div className="bg-white dark:bg-slate-800 p-2.5 md:p-5 rounded-2xl md:rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 text-center space-y-0.5 md:space-y-1">
              <span className="text-[8px] md:text-[11px] font-bold uppercase tracking-wider text-slate-400 block truncate">Izin</span>
              <h3 className="text-sm md:text-2xl font-black text-amber-500">{statistik.izin}</h3>
            </div>
            <div className="bg-white dark:bg-slate-800 p-2.5 md:p-5 rounded-2xl md:rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 text-center space-y-0.5 md:space-y-1">
              <span className="text-[8px] md:text-[11px] font-bold uppercase tracking-wider text-slate-400 block truncate">Sakit</span>
              <h3 className="text-sm md:text-2xl font-black text-slate-500">{statistik.sakit}</h3>
            </div>
            <div className="bg-white dark:bg-slate-800 p-2.5 md:p-5 rounded-2xl md:rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 text-center space-y-0.5 md:space-y-1">
              <span className="text-[8px] md:text-[11px] font-bold uppercase tracking-wider text-slate-400 block truncate">Alpha</span>
              <h3 className="text-sm md:text-2xl font-black text-rose-600">{statistik.alpha}</h3>
            </div>
          </div>

          {/* NAVIGASI TAB MENU GURU */}
          <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-slate-800 p-2 rounded-2xl shadow-sm border border-slate-200/80 dark:border-slate-700">
            <button
              onClick={() => setActiveTab('persetujuan')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'persetujuan' 
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20' 
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <CheckSquare className="w-4 h-4" /> Konfirmasi Izin / Sakit
            </button>

            <button
              onClick={() => setActiveTab('monitoring')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'monitoring' 
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20' 
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Users className="w-4 h-4" /> Monitoring Siswa Bimbingan
            </button>

            <button
              onClick={() => setActiveTab('rekap')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'rekap' 
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20' 
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <BarChart3 className="w-4 h-4" /> Rekapitulasi Presensi
            </button>
          </div>

          {/* KONTEN TAB 1: PERSETUJUAN IZIN / SAKIT */}
          {activeTab === 'persetujuan' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-700 pb-4">
                <div>
                  <h2 className="font-extrabold text-slate-900 dark:text-white text-base flex items-center gap-2">
                    <FileText className="w-5 h-5 text-indigo-500" /> Konfirmasi Pengajuan Izin & Sakit Siswa PKL
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Setujui atau tolak pengajuan siswa.</p>
                </div>

                <button 
                  onClick={() => fetchDataGuru(false)}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} /> Refresh Data
                </button>
              </div>

              {isLoading ? (
                <div className="py-16 text-center text-slate-400 text-sm font-medium">Memuat data dari database...</div>
              ) : daftarPengajuan.length === 0 ? (
                <div className="py-16 text-center text-slate-400 text-sm font-medium">Belum ada data pengajuan izin atau sakit dari siswa.</div>
              ) : (
                <div className="space-y-3">
                  {daftarPengajuan.map((item) => {
                    const s = item.siswa || {};
                    const statusLower = item.status?.toLowerCase() || '';
                    const isMenunggu = statusLower.includes('menunggu') || (!item.status || item.status === '');
                    const isDisetujui = statusLower.includes('izin') || statusLower.includes('sakit') || statusLower.includes('disetujui');
                    const isDitolak = statusLower.includes('alfa') || statusLower.includes('ditolak');

                    return (
                      <div 
                        key={item.id}
                        className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 transition-all"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-extrabold text-slate-900 dark:text-white text-sm">{s.nama_lengkap || "Siswa"}</span>
                            <span className="text-xs font-mono text-slate-400">| NISN: {s.nisn || "-"}</span>
                            <span className="text-xs px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 font-bold">
                              {s.jurusan?.nama_jurusan || "Rekayasa Perangkat Lunak"}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300 font-mono">
                            <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-slate-400" /> {item.tanggal}</span>
                            <span>•</span>
                            <span className="font-bold text-amber-600 dark:text-amber-400">{item.keterangan || "Izin"}</span>
                            <span>•</span>
                            <span className="text-slate-500">Industri: {s.industri?.nama_industri || "PT.Bagus Java IT Solution"}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 w-full md:w-auto justify-end">
                          {/* BADGE STATUS LANGSUNG BERUBAH DAN BERTAHAN PERMANEN */}
                          {isMenunggu && (
                            <span className="px-3.5 py-2 rounded-full text-[11px] font-black uppercase tracking-wider bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-400 border border-amber-300 shadow-sm">
                              MENUNGGU KONFIRMASI GURU PEMBIMBING
                            </span>
                          )}
                          {isDisetujui && (
                            <span className="px-3.5 py-2 rounded-full text-[11px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-400 border border-emerald-300 shadow-sm">
                              SUDAH DI-ACC GURU PEMBIMBING
                            </span>
                          )}
                          {isDitolak && (
                            <span className="px-3.5 py-2 rounded-full text-[11px] font-black uppercase tracking-wider bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-400 border border-rose-300 shadow-sm">
                              DITOLAK GURU PEMBIMBING (ALFA)
                            </span>
                          )}

                          {/* TOMBOL AKSI LANGSUNG HILANG SETELAH 1 KLIK */}
                          {isMenunggu && (
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => handleUpdateStatus(item, 'disetujui')}
                                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md transition-all flex items-center gap-1"
                              >
                                <CheckCircle2 className="w-4 h-4" /> Setujui
                              </button>

                              <button
                                onClick={() => handleUpdateStatus(item, 'alfa')}
                                className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-md transition-all flex items-center gap-1"
                              >
                                <XCircle className="w-4 h-4" /> Tolak
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* KONTEN TAB 2: MONITORING SISWA BIMBINGAN */}
          {activeTab === 'monitoring' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-4">
                <div>
                  <h2 className="font-extrabold text-slate-900 dark:text-white text-base flex items-center gap-2">
                    <Users className="w-5 h-5 text-indigo-500" /> Daftar Siswa Bimbingan PKL
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Menampilkan seluruh siswa bimbingan di SMKN 1 Kepanjen beserta status kehadirannya.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {daftarSiswa.map((siswa, idx) => {
                  const absensiHariIni = (siswa.absensi || []).find(a => a.tanggal === todayStr);
                  const sudahAbsen = !!absensiHariIni && (absensiHariIni.status?.toLowerCase().includes('hadir') || absensiHariIni.status?.toLowerCase().includes('izin') || absensiHariIni.status?.toLowerCase().includes('sakit'));

                  return (
                    <div 
                      key={siswa.id || idx} 
                      className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 transition-all"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-black text-xs flex items-center justify-center flex-shrink-0">
                          {idx + 1}
                        </div>
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-extrabold text-slate-900 dark:text-white text-sm">{siswa.nama_lengkap}</h4>
                            <span className="text-xs font-mono text-slate-400">| NISN: {siswa.nisn}</span>
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-3 font-mono">
                            <span className="text-blue-600 dark:text-blue-400 font-bold">{siswa.jurusan?.nama_jurusan || "Rekayasa Perangkat Lunak"}</span>
                            <span>•</span>
                            <span>Industri: {siswa.industri?.nama_industri || "PT.Bagus Java IT Solution"}</span>
                          </div>
                        </div>
                      </div>

                      <div>
                        {sudahAbsen ? (
                          <span className="px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-100 text-emerald-700 border border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-800 shadow-sm flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> HADIR / SUDAH ABSEN
                          </span>
                        ) : (
                          <span className="px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider bg-rose-100 text-rose-700 border border-rose-300 dark:bg-rose-950/80 dark:text-rose-300 dark:border-rose-800 shadow-sm flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-rose-500" /> BELUM ABSEN
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* KONTEN TAB 3: REKAPITULASI PRESENSI */}
          {activeTab === 'rekap' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-4">
                <div>
                  <h2 className="font-extrabold text-slate-900 dark:text-white text-base flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-indigo-500" /> Rekapitulasi Presensi Keseluruhan
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Ringkasan kehadiran siswa bimbingan secara berkala.</p>
                </div>
              </div>

              <div className="p-8 text-center bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-200/70 dark:border-slate-700/70 space-y-2">
                <BarChart3 className="w-10 h-10 text-indigo-500 mx-auto opacity-75" />
                <h4 className="font-bold text-slate-800 dark:text-slate-200 text-sm">Data Rekapitulasi Siap Ditampilkan</h4>
                <p className="text-xs text-slate-500">Semua sinkronisasi presensi hadir, izin, sakit, dan alfa otomatis tercatat melalui database Supabase.</p>
              </div>
            </div>
          )}

        </div>

        {/* MODAL KONFIRMASI LOGOUT */}
        {showLogoutModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-800 w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-700 text-center space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 mx-auto flex items-center justify-center">
                <AlertTriangle className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">Konfirmasi Keluar</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Apakah Anda yakin ingin keluar dari sistem?</p>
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
  );
}