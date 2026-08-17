import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { 
  LogOut, Users, Search, Eye, X, MapPin, Building2, 
  RefreshCw, CheckCircle2, XCircle, Calendar, FileText, UserCheck, Printer, Clock
} from 'lucide-react';

// HELPER WARNA JURUSAN DINAMIS SESUAI PANDUAN
const getJurusanColorClass = (jurusan) => {
  if (!jurusan) return 'text-purple-600 dark:text-purple-400';
  const j = String(jurusan).toUpperCase();
  if (j.includes('TEI') || j.includes('ELEKTRONIKA')) return 'text-red-500 dark:text-red-400';
  if (j.includes('TKJ') || j.includes('KOMPUTER') || j.includes('JARINGAN')) return 'text-orange-500 dark:text-orange-400';
  if (j.includes('TKR') || j.includes('KENDARAAN')) return 'text-blue-600 dark:text-blue-400';
  if (j.includes('RPL') || j.includes('REKAYASA') || j.includes('PERANGKAT LUNAK')) return 'text-amber-500 dark:text-amber-400';
  if (j.includes('TSM') || j.includes('SEPEDA MOTOR')) return 'text-emerald-500 dark:text-emerald-400';
  return 'text-purple-600 dark:text-purple-400';
};

export default function DashboardGuru({ session, onLogout }) {
  const [activeTab, setActiveTab] = useState('monitoring');
  const [guruDetail, setGuruDetail] = useState({
    nip: session?.nip || '-',
    nama: session?.nama || '-'
  });

  // State Data Master & Presensi Hari Ini
  const [siswaList, setSiswaList] = useState([]);
  const [filteredSiswa, setFilteredSiswa] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState({ type: '', text: '' });

  // State List Izin / Sakit yang Membutuhkan ACC Guru
  const [izinPendingList, setIzinPendingList] = useState([]);

  // State Tab Rekapitulasi Presensi (Filter Tanggal & Status)
  const todayStr = new Date().toISOString().split('T')[0];
  const [rekapTanggal, setRekapTanggal] = useState(todayStr);
  const [rekapStatus, setRekapStatus] = useState('SEMUA');
  const [rekapSearch, setRekapSearch] = useState('');
  const [rekapList, setRekapList] = useState([]);
  const [loadingRekap, setLoadingRekap] = useState(false);

  // State Ringkasan Statistik
  const [stats, setStats] = useState({
    totalSiswa: 0,
    hadirHariIni: 0,
    belumAbsen: 0,
    izinHariIni: 0,
    sakitHariIni: 0
  });

  // State Modal Detail Presensi & Logout
  const [selectedSiswa, setSelectedSiswa] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  // ================= FETCH DATA AWAL =================
  useEffect(() => {
    if (session?.id) {
      fetchGuruProfile();
      fetchMonitoringSiswa();
      fetchIzinPending();
    }
  }, [session?.id]);

  useEffect(() => {
    if (activeTab === 'rekap') {
      fetchRekapPresensi();
    }
  }, [activeTab, rekapTanggal]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredSiswa(siswaList);
    } else {
      const q = searchQuery.toLowerCase();
      setFilteredSiswa(
        siswaList.filter(item => 
          (item.nama && item.nama.toLowerCase().includes(q)) || 
          (item.nisn && item.nisn.toLowerCase().includes(q)) ||
          (item.industri && item.industri.toLowerCase().includes(q)) ||
          (item.jurusan && item.jurusan.toLowerCase().includes(q)) ||
          (item.kelas && item.kelas.toLowerCase().includes(q))
        )
      );
    }
  }, [searchQuery, siswaList]);

  // 1. FETCH PROFIL GURU
  const fetchGuruProfile = async () => {
    try {
      const { data, error } = await supabase
        .from('tb_guru')
        .select('nip, nama_lengkap')
        .eq('id', session.id)
        .maybeSingle();

      if (!error && data) {
        setGuruDetail({
          nip: data.nip || session?.nip || '-',
          nama: data.nama_lengkap || session?.nama || '-'
        });
      }
    } catch (err) {
      console.error("Fetch profile guru error:", err);
    }
  };

  // 2. FETCH SISWA & MONITORING PRESENSI HARI INI
  const fetchMonitoringSiswa = async () => {
    setLoading(true);
    try {
      const { data: allSiswa, error: siswaErr } = await supabase
        .from('tb_siswa')
        .select('*, tb_kelas(nama_kelas)');

      if (siswaErr) throw siswaErr;

      if (!allSiswa || allSiswa.length === 0) {
        setSiswaList([]);
        setFilteredSiswa([]);
        setStats({ totalSiswa: 0, hadirHariIni: 0, belumAbsen: 0, izinHariIni: 0, sakitHariIni: 0 });
        setLoading(false);
        return;
      }

      const { data: jurusanData } = await supabase.from('tb_jurusan').select('*');
      const { data: industriData } = await supabase.from('tb_industri').select('*');

      const jurusanMap = {};
      if (jurusanData) jurusanData.forEach(j => jurusanMap[j.id] = j.nama_jurusan);

      const industriMap = {};
      if (industriData) industriData.forEach(i => industriMap[i.id] = i.nama_industri);

      const studentIds = allSiswa.map(s => s.id);
      const { data: absensiData } = await supabase
        .from('tb_absensi_siswa')
        .select('*')
        .in('id_siswa', studentIds)
        .eq('tanggal', todayStr);

      const absensiMap = {};
      if (absensiData) {
        absensiData.forEach(item => {
          absensiMap[item.id_siswa] = item;
        });
      }

      let countHadir = 0;
      let countIzin = 0;
      let countSakit = 0;
      let countBelum = 0;

      const combinedList = allSiswa.map(s => {
        const ab = absensiMap[s.id];
        let statusKey = 'belum';

        if (ab) {
          const st = String(ab.status || '').toLowerCase();
          const isDitolak = (ab.status_konfirmasi === 'DITOLAK' || ab.status_approval === 'DITOLAK');
          
          if (isDitolak) {
            statusKey = 'alpha';
          } else if (st === 'hadir') {
            statusKey = 'hadir';
            countHadir++;
          } else if (st === 'izin') {
            statusKey = 'izin';
            countIzin++;
          } else if (st === 'sakit') {
            statusKey = 'sakit';
            countSakit++;
          } else if (st === 'alpha' || st === 'alpa') {
            statusKey = 'alpha';
          }
        } else {
          countBelum++;
        }

        const kelasRaw = s.tb_kelas;
        const kelasNama = Array.isArray(kelasRaw) ? kelasRaw[0]?.nama_kelas : kelasRaw?.nama_kelas;

        return {
          idSiswa: s.id,
          nisn: s.nisn || '-',
          nama: s.nama_lengkap || 'Tanpa Nama',
          kelas: kelasNama || 'XI RPL 1',
          jurusan: jurusanMap[s.id_jurusan] || 'Rekayasa Perangkat Lunak',
          industri: industriMap[s.id_industri] || 'PT. Bagus Java IT Next Gen',
          absensiHariIni: ab || null,
          statusKehadiran: statusKey
        };
      });

      setStats({
        totalSiswa: combinedList.length,
        hadirHariIni: countHadir,
        belumAbsen: countBelum,
        izinHariIni: countIzin,
        sakitHariIni: countSakit
      });

      setSiswaList(combinedList);
      setFilteredSiswa(combinedList);

    } catch (err) {
      console.error("Error monitoring siswa:", err);
    } finally {
      setLoading(false);
    }
  };

  // 3. FETCH PENGAJUAN IZIN / SAKIT
  const fetchIzinPending = async () => {
    try {
      const { data, error } = await supabase
        .from('tb_absensi_siswa')
        .select(`
          *,
          tb_siswa ( 
            nama_lengkap, 
            nisn,
            tb_kelas ( nama_kelas ),
            tb_jurusan ( nama_jurusan ),
            tb_industri ( nama_industri )
          )
        `)
        .in('status', ['izin', 'sakit'])
        .order('tanggal', { ascending: false })
        .limit(20);

      if (!error && data) {
        setIzinPendingList(data);
      }
    } catch (err) {
      console.error("Error fetch izin pending:", err);
    }
  };

  // 4. FETCH REKAPITULASI PRESENSI
  const fetchRekapPresensi = async () => {
    setLoadingRekap(true);
    try {
      const { data: allSiswa, error: siswaErr } = await supabase
        .from('tb_siswa')
        .select('*, tb_kelas(nama_kelas)');

      if (siswaErr) throw siswaErr;
      if (!allSiswa || allSiswa.length === 0) {
        setRekapList([]);
        setLoadingRekap(false);
        return;
      }

      const { data: jurusanData } = await supabase.from('tb_jurusan').select('*');
      const { data: industriData } = await supabase.from('tb_industri').select('*');

      const jurusanMap = {};
      if (jurusanData) jurusanData.forEach(j => jurusanMap[j.id] = j.nama_jurusan);

      const industriMap = {};
      if (industriData) industriData.forEach(i => industriMap[i.id] = i.nama_industri);

      const studentIds = allSiswa.map(s => s.id);
      const { data: absensiData } = await supabase
        .from('tb_absensi_siswa')
        .select('*')
        .in('id_siswa', studentIds)
        .eq('tanggal', rekapTanggal);

      const absensiMap = {};
      if (absensiData) {
        absensiData.forEach(item => {
          absensiMap[item.id_siswa] = item;
        });
      }

      const list = allSiswa.map(s => {
        const ab = absensiMap[s.id];
        const kelasRaw = s.tb_kelas;
        const kelasNama = Array.isArray(kelasRaw) ? kelasRaw[0]?.nama_kelas : kelasRaw?.nama_kelas;
        
        let statusStr = ab ? String(ab.status || '').toUpperCase() : 'BELUM ABSEN';
        if (ab && (ab.status_konfirmasi === 'DITOLAK' || ab.status_approval === 'DITOLAK')) {
          statusStr = 'ALPHA';
        }

        const waktuStr = ab?.waktu_masuk || ab?.waktu || (ab?.created_at ? ab.created_at.split('T')[1]?.substring(0, 8) : '-');

        return {
          idSiswa: s.id,
          nisn: s.nisn || '-',
          nama: s.nama_lengkap || 'Tanpa Nama',
          kelas: kelasNama || 'XI RPL 1',
          jurusan: jurusanMap[s.id_jurusan] || 'Rekayasa Perangkat Lunak',
          industri: industriMap[s.id_industri] || 'PT. Bagus Java IT Next Gen',
          tanggal: rekapTanggal,
          waktuMasuk: waktuStr,
          status: statusStr,
          absensiHariIni: ab || null
        };
      });

      setRekapList(list);
    } catch (err) {
      console.error("Fetch Rekap Error:", err);
    } finally {
      setLoadingRekap(false);
    }
  };

  // HANDLER ACC / TOLAK IZIN SISWA
  const handleUpdateStatusIzin = async (idAbsensi, statusKonfirmasi) => {
    try {
      setMsg({ type: '', text: '' });
      const { error } = await supabase
        .from('tb_absensi_siswa')
        .update({ status_konfirmasi: statusKonfirmasi })
        .eq('id', idAbsensi);

      if (error) throw error;

      setMsg({ 
        type: 'success', 
        text: `Pengajuan berhasil di-${statusKonfirmasi === 'DISETUJUI' ? 'Disetujui' : 'Tolak (Menjadi ALPHA)'}!` 
      });

      fetchIzinPending();
      fetchMonitoringSiswa();
      if (activeTab === 'rekap') fetchRekapPresensi();
    } catch (err) {
      console.error("Error ACC Izin:", err);
      setMsg({ type: 'error', text: 'Gagal memperbarui status konfirmasi.' });
    }
  };

  // OPEN MODAL DETAIL PRESENSI (TERMASUK FIX LOGIKA AUTO-DISETUJUI UNTUK HADIR)
  const openDetailModal = (item) => {
    const ab = item.absensiHariIni || item.absensi || item;
    
    let rawStatus = String(ab?.status || item.status || 'HADIR').toUpperCase();
    let statusPersetujuan = String(ab?.status_konfirmasi || ab?.status_approval || item.statusPersetujuan || 'MENUNGGU').toUpperCase();

    // ==========================================
    // FIX: LOGIKA AUTO-APPROVE UNTUK STATUS HADIR
    // Jika siswa absen HADIR, otomatis status konfirmasi menjadi DISETUJUI, tidak perlu MENUNGGU.
    // ==========================================
    if (rawStatus === 'HADIR') {
      statusPersetujuan = 'DISETUJUI';
    } else if (statusPersetujuan === 'DITOLAK') {
      rawStatus = 'ALPHA'; // Override UI menjadi ALPHA jika pengajuan ditolak
    }

    const waktuStr = ab?.waktu_masuk || ab?.waktu || item.waktuMasuk || '07:00:00';

    const formattedItem = {
      nama: item.nama || item.nama_lengkap || 'Tanpa Nama',
      nisn: item.nisn || '-',
      kelas: item.kelas || 'XI RPL 1',
      jurusan: item.jurusan || 'Rekayasa Perangkat Lunak',
      industri: item.industri || 'PT. Bagus Java IT Next Gen',
      tanggal: ab?.tanggal || item.tanggal || todayStr,
      waktuMasuk: waktuStr,
      status: rawStatus,
      modeKerja: ab?.mode_kerja || 'WFO',
      statusPersetujuan: statusPersetujuan,
      latitude: ab?.latitude || '-8.05231',
      longitude: ab?.longitude || '112.600234',
      foto: ab?.foto_masuk || ab?.foto_pulang || ab?.foto_izin || ab?.foto || ab?.lampiran || null,
      keterangan: ab?.keterangan || null
    };

    setSelectedSiswa(formattedItem);
    setShowDetailModal(true);
  };

  // Filter List Rekapitulasi
  const filteredRekapList = rekapList.filter(item => {
    if (rekapStatus !== 'SEMUA' && item.status !== rekapStatus) return false;
    if (rekapSearch.trim()) {
      const q = rekapSearch.toLowerCase();
      return (
        item.nama.toLowerCase().includes(q) ||
        item.nisn.toLowerCase().includes(q) ||
        item.kelas.toLowerCase().includes(q) ||
        item.industri.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-sans pb-12 transition-colors duration-300 print:bg-white print:p-0">
      
      {/* NAVBAR */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30 px-4 py-3 shadow-sm print:hidden">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-md font-black shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white leading-tight">
                DASHBOARD GURU PEMBIMBING
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                Selamat Datang, <span className="font-bold text-indigo-600 dark:text-indigo-400">{guruDetail.nama}</span>
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowLogoutModal(true)}
            className="p-2.5 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50 rounded-xl hover:bg-rose-600 hover:text-white transition-all active:scale-95 flex items-center gap-1.5 text-xs font-bold"
            title="Keluar Aplikasi"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main className="max-w-7xl mx-auto p-3 sm:p-6 space-y-5">

        {/* PROFIL GURU & 5 KOTAK STATISTIK */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 print:hidden">
          
          {/* KARTU PROFIL */}
          <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm space-y-2 text-left flex flex-col justify-center">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase text-indigo-600 dark:text-indigo-400 tracking-wider">
                PROFIL PEMBIMBING
              </span>
              <span className="font-mono text-[11px] font-bold text-slate-400">{guruDetail.nip}</span>
            </div>
            <div className="font-extrabold text-slate-900 dark:text-white text-base sm:text-lg">
              {guruDetail.nama}
            </div>
            <div className="text-xs font-semibold text-slate-500 flex items-center gap-1">
              <span>👨‍🏫 Guru Pembimbing PKL SMKN 1 Kepanjen</span>
            </div>
          </div>

          {/* 5 KOTAK STATISTIK */}
          <div className="lg:col-span-8 grid grid-cols-5 gap-1.5 sm:gap-3">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-2 sm:p-4 text-center shadow-sm flex flex-col justify-center min-w-0">
              <div className="text-[8px] sm:text-[10px] font-black uppercase text-slate-400 tracking-tight sm:tracking-wider truncate">TOTAL SISWA</div>
              <div className="text-lg sm:text-3xl font-black text-slate-900 dark:text-white font-mono">{stats.totalSiswa}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-2 sm:p-4 text-center shadow-sm flex flex-col justify-center min-w-0">
              <div className="text-[8px] sm:text-[10px] font-black uppercase text-slate-400 tracking-tight sm:tracking-wider truncate">HADIR INI</div>
              <div className="text-lg sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 font-mono">{stats.hadirHariIni}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-2 sm:p-4 text-center shadow-sm flex flex-col justify-center min-w-0">
              <div className="text-[8px] sm:text-[10px] font-black uppercase text-slate-400 tracking-tight sm:tracking-wider truncate">BELUM ABSEN</div>
              <div className="text-lg sm:text-3xl font-black text-rose-600 dark:text-rose-400 font-mono">{stats.belumAbsen}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-2 sm:p-4 text-center shadow-sm flex flex-col justify-center min-w-0">
              <div className="text-[8px] sm:text-[10px] font-black uppercase text-slate-400 tracking-tight sm:tracking-wider truncate">IZIN</div>
              <div className="text-lg sm:text-3xl font-black text-amber-500 font-mono">{stats.izinHariIni}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-2 sm:p-4 text-center shadow-sm flex flex-col justify-center min-w-0">
              <div className="text-[8px] sm:text-[10px] font-black uppercase text-slate-400 tracking-tight sm:tracking-wider truncate">SAKIT</div>
              <div className="text-lg sm:text-3xl font-black text-pink-500 dark:text-pink-400 font-mono">{stats.sakitHariIni}</div>
            </div>
          </div>
        </div>

        {/* NOTIFIKASI PESAN */}
        {msg.text && (
          <div className={`p-4 rounded-2xl border flex items-center justify-between text-xs font-bold transition-all print:hidden ${
            msg.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 text-rose-700 dark:text-rose-300'
          }`}>
            <span>{msg.text}</span>
            <button onClick={() => setMsg({ type: '', text: '' })}><X className="w-4 h-4" /></button>
          </div>
        )}

        {/* TAB NAVIGASI MENU */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-2 shadow-sm text-xs font-bold w-full print:hidden">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              onClick={() => setActiveTab('monitoring')}
              className={`py-3 px-4 rounded-xl transition-all flex items-center justify-center gap-2 ${
                activeTab === 'monitoring' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Users className="w-4 h-4" /> <span>Monitoring Siswa</span>
            </button>
            <button
              onClick={() => setActiveTab('persetujuan')}
              className={`py-3 px-4 rounded-xl transition-all flex items-center justify-center gap-2 ${
                activeTab === 'persetujuan' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <FileText className="w-4 h-4" /> <span>Konfirmasi Siswa Izin / Sakit</span>
            </button>
            <button
              onClick={() => setActiveTab('rekap')}
              className={`py-3 px-4 rounded-xl transition-all flex items-center justify-center gap-2 ${
                activeTab === 'rekap' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Calendar className="w-4 h-4" /> <span>Rekapitulasi Presensi</span>
            </button>
          </div>
        </div>

        {/* ---------------- TAB 1: MONITORING SISWA BIMBINGAN (HARI INI) ---------------- */}
        {activeTab === 'monitoring' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-5 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-indigo-600" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                  MONITORING SISWA BIMBINGAN HARI INI ({filteredSiswa.length})
                </h2>
              </div>
              <button 
                onClick={fetchMonitoringSiswa}
                className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" /> <span>Refresh Data</span>
              </button>
            </div>

            <div className="relative max-w-lg">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama siswa, NISN, kelas, atau industri..."
                className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl pl-10 pr-4 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 placeholder-slate-400"
              />
            </div>

            {loading ? (
              <div className="py-12 text-center text-xs text-slate-400 space-y-2">
                <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
                <p>Memuat data siswa bimbingan...</p>
              </div>
            ) : filteredSiswa.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                <p className="font-bold">Tidak ada data siswa ditemukan.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse min-w-[750px]">
                  <thead>
                    <tr className="border-b-2 border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase text-slate-400">
                      <th className="py-3 px-3">NAMA & SISWA</th>
                      <th className="py-3 px-3">TEMPAT INDUSTRI</th>
                      <th className="py-3 px-3">STATUS</th>
                      <th className="py-3 px-3 text-center">FOTO ABSEN</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredSiswa.map((siswa, idx) => {
                      const ab = siswa.absensiHariIni;
                      const modeStr = ab?.mode_kerja || 'WFO';
                      const hasAbsenLog = !!ab;
                      
                      return (
                        <tr key={siswa.idSiswa || idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3.5 px-3 space-y-0.5">
                            <div className="font-black text-slate-900 dark:text-white text-xs sm:text-sm">{siswa.nama}</div>
                            <div className="font-mono text-[11px] font-bold text-slate-500 dark:text-slate-400">
                              {siswa.nisn} <span className="text-slate-300 dark:text-slate-600 mx-1">|</span> {siswa.kelas}
                            </div>
                            <div className={`text-[10px] font-semibold ${getJurusanColorClass(siswa.jurusan)}`}>{siswa.jurusan}</div>
                          </td>
                          <td className="py-3.5 px-3 font-semibold text-blue-600 dark:text-blue-400">{siswa.industri}</td>
                          
                          <td className="py-3.5 px-3">
                            <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-wide border inline-block ${
                              siswa.statusKehadiran === 'hadir'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-800'
                                : siswa.statusKehadiran === 'izin'
                                ? 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/80 dark:text-amber-300 dark:border-amber-800'
                                : siswa.statusKehadiran === 'sakit'
                                ? 'bg-orange-50 text-orange-700 border-orange-300 dark:bg-orange-950/80 dark:text-orange-300 dark:border-orange-800'
                                : siswa.statusKehadiran === 'alpha'
                                ? 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                                : 'bg-slate-100 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                            }`}>
                              {siswa.statusKehadiran === 'hadir' ? `HADIR (${modeStr})` :
                               siswa.statusKehadiran === 'izin' ? 'IZIN' :
                               siswa.statusKehadiran === 'sakit' ? 'SAKIT' :
                               siswa.statusKehadiran === 'alpha' ? 'ALPHA' : 'BELUM ABSEN'}
                            </span>
                          </td>

                          <td className="py-3.5 px-3 text-center">
                            {hasAbsenLog ? (
                              <button 
                                onClick={() => openDetailModal(siswa)} 
                                className="text-purple-600 dark:text-purple-400 font-extrabold text-[11px] hover:underline flex items-center justify-center gap-1 mx-auto transition-all"
                              >
                                <Eye className="w-3.5 h-3.5" /> Lihat Detail
                              </button>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-600 font-mono text-[10px]">-</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ---------------- TAB 2: PERSETUJUAN IZIN & SAKIT ---------------- */}
        {activeTab === 'persetujuan' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-5 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-amber-500" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
                  PERSETUJUAN IZIN & SAKIT SISWA ({izinPendingList.length})
                </h2>
              </div>
              <button 
                onClick={fetchIzinPending}
                className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-amber-50 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" /> <span>Refresh Izin</span>
              </button>
            </div>

            {izinPendingList.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                <p className="font-bold">Tidak ada pengajuan izin/sakit terbaru.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse min-w-[850px]">
                  <thead>
                    <tr className="border-b-2 border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase text-slate-400">
                      <th className="py-3 px-3">TANGGAL & JENIS</th>
                      <th className="py-3 px-3">NAMA & SISWA</th>
                      <th className="py-3 px-3">TEMPAT INDUSTRI</th>
                      <th className="py-3 px-3">ALASAN / KETERANGAN</th>
                      <th className="py-3 px-3 text-center">STATUS & AKSI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {izinPendingList.map((item) => {
                      const statusKonf = item.status_konfirmasi || 'MENUNGGU';
                      const namaSiswa = item.tb_siswa?.nama_lengkap || 'Siswa';
                      const nisnSiswa = item.tb_siswa?.nisn || '-';
                      
                      const kelasRaw = item.tb_siswa?.tb_kelas;
                      const kelasSiswa = Array.isArray(kelasRaw) ? kelasRaw[0]?.nama_kelas : kelasRaw?.nama_kelas || 'XI RPL 1';
                      
                      const jurusanRaw = item.tb_siswa?.tb_jurusan;
                      const jurusanSiswa = Array.isArray(jurusanRaw) ? jurusanRaw[0]?.nama_jurusan : jurusanRaw?.nama_jurusan || 'Rekayasa Perangkat Lunak';
                      
                      const industriRaw = item.tb_siswa?.tb_industri;
                      const industriSiswa = Array.isArray(industriRaw) ? industriRaw[0]?.nama_industri : industriRaw?.nama_industri || 'PT. Bagus Java IT Next Gen';
                      
                      const jenisAbsen = String(item.status || 'IZIN').toUpperCase();
                      const waktuIzinStr = item.waktu_masuk || item.waktu || (item.created_at ? item.created_at.split('T')[1]?.substring(0, 8) : '07:00:00');

                      return (
                        <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          
                          <td className="py-3.5 px-3 space-y-1">
                            <div className="font-mono font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                              <span>{item.tanggal}</span>
                            </div>

                            <div className="font-mono text-[11px] font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5 pl-0.5">
                              <Clock className="w-3 h-3 text-indigo-500 shrink-0" />
                              <span>{waktuIzinStr} WIB</span>
                            </div>
                            
                            <div className="pt-0.5">
                              {jenisAbsen === 'IZIN' ? (
                                <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border-2 bg-amber-100 text-amber-900 border-amber-400 dark:bg-amber-950 dark:text-amber-200 dark:border-amber-600 shadow-sm inline-block">
                                  IZIN
                                </span>
                              ) : (
                                <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border-2 bg-pink-100 text-pink-900 border-pink-400 dark:bg-pink-950 dark:text-pink-200 dark:border-pink-600 shadow-sm inline-block">
                                  SAKIT
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-3 space-y-0.5">
                            <div className="font-black text-slate-900 dark:text-white text-xs sm:text-sm">{namaSiswa}</div>
                            <div className="font-mono text-[11px] font-bold text-slate-500 dark:text-slate-400">
                              {nisnSiswa} <span className="text-slate-300 dark:text-slate-600 mx-1">|</span> {kelasSiswa}
                            </div>
                            <div className={`text-[10px] font-semibold ${getJurusanColorClass(jurusanSiswa)}`}>{jurusanSiswa}</div>
                          </td>

                          <td className="py-3.5 px-3 font-semibold text-blue-600 dark:text-blue-400">{industriSiswa}</td>

                          <td className="py-3.5 px-3 max-w-xs">
                            <p className="italic text-slate-700 dark:text-slate-300 bg-amber-50/70 dark:bg-amber-950/30 p-2.5 rounded-xl border border-amber-200/60 text-[11px]">
                              "{item.keterangan || 'Tidak ada keterangan'}"
                            </p>
                            {item.latitude && (
                              <div className="text-[9px] font-mono text-emerald-600 font-bold flex items-center gap-1 mt-1">
                                <MapPin className="w-3 h-3" /> Geotag: {item.latitude}, {item.longitude}
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-3 text-center">
                            {statusKonf === 'DISETUJUI' ? (
                              <span className="px-3 py-1.5 bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 rounded-full font-black text-[10px] uppercase inline-flex items-center gap-1 shadow-sm">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> STATUS: DISETUJUI
                              </span>
                            ) : statusKonf === 'DITOLAK' ? (
                              <span className="px-3 py-1.5 bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 rounded-full font-black text-[10px] uppercase inline-flex items-center gap-1 shadow-sm">
                                <XCircle className="w-3.5 h-3.5 text-rose-600" /> STATUS: DITOLAK
                              </span>
                            ) : (
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  onClick={() => handleUpdateStatusIzin(item.id, 'DITOLAK')}
                                  className="px-3 py-1.5 bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-600 rounded-xl text-xs font-bold transition-all border border-rose-200"
                                >
                                  Tolak
                                </button>
                                <button
                                  onClick={() => handleUpdateStatusIzin(item.id, 'DISETUJUI')}
                                  className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black shadow-md transition-all active:scale-95"
                                >
                                  Setujui
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ---------------- TAB 3: REKAPITULASI PRESENSI ---------------- */}
        {activeTab === 'rekap' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-5 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3 print:hidden">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-indigo-600" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                  REKAPITULASI PRESENSI SISWA ({filteredRekapList.length})
                </h2>
              </div>
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-extrabold flex items-center gap-2 shadow-md transition-all self-start sm:self-auto"
              >
                <Printer className="w-4 h-4" /> <span>Cetak Rekap PDF</span>
              </button>
            </div>

            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-3 gap-3 print:hidden">
              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-indigo-600 dark:text-indigo-400">PILIH TANGGAL REKAP</label>
                <input
                  type="date"
                  value={rekapTanggal}
                  onChange={(e) => setRekapTanggal(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-slate-400">FILTER STATUS</label>
                <select
                  value={rekapStatus}
                  onChange={(e) => setRekapStatus(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold"
                >
                  <option value="SEMUA">Semua Status Absen</option>
                  <option value="HADIR">HADIR</option>
                  <option value="IZIN">IZIN</option>
                  <option value="SAKIT">SAKIT</option>
                  <option value="ALPHA">ALPHA</option>
                  <option value="BELUM ABSEN">BELUM ABSEN</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black uppercase text-slate-400">CARI SISWA / DUDI</label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={rekapSearch}
                    onChange={(e) => setRekapSearch(e.target.value)}
                    placeholder="Ketik kata kunci..."
                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs font-semibold"
                  />
                </div>
              </div>
            </div>

            <div className="hidden print:block text-center space-y-1 pb-4">
              <h3 className="text-base font-black uppercase">LAPORAN REKAPITULASI PRESENSI SISWA BIMBINGAN PKL</h3>
              <p className="text-xs font-bold text-slate-600">
                TANGGAL: {rekapTanggal} • GURU PEMBIMBING: {guruDetail.nama} ({guruDetail.nip})
              </p>
            </div>

            {loadingRekap ? (
              <div className="py-12 text-center text-xs text-slate-400 space-y-2">
                <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
                <p>Memuat rekapitulasi presensi tanggal {rekapTanggal}...</p>
              </div>
            ) : filteredRekapList.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                <p className="font-bold">Tidak ada data presensi siswa pada tanggal {rekapTanggal}.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse min-w-[750px]">
                  <thead>
                    <tr className="border-b-2 border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase text-slate-400">
                      <th className="py-3 px-3">TANGGAL & JAM</th>
                      <th className="py-3 px-3">NAMA & SISWA</th>
                      <th className="py-3 px-3">TEMPAT INDUSTRI</th>
                      <th className="py-3 px-3">STATUS ABSEN</th>
                      <th className="py-3 px-3 text-center print:hidden">FOTO / DETAIL</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredRekapList.map((item, idx) => {
                      const ab = item.absensiHariIni;
                      const modeStr = ab?.mode_kerja || 'WFO';
                      const hasAbsenLog = !!ab;

                      return (
                        <tr key={item.idSiswa || idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          
                          <td className="py-3.5 px-3 space-y-1">
                            <div className="font-mono font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                              <span>{item.tanggal}</span>
                            </div>
                            {item.waktuMasuk && item.waktuMasuk !== '-' && (
                              <div className="font-mono text-[11px] font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                                <Clock className="w-3 h-3 text-indigo-500 shrink-0" />
                                <span>{item.waktuMasuk} WIB</span>
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-3 space-y-0.5">
                            <div className="font-black text-slate-900 dark:text-white text-xs">{item.nama}</div>
                            <div className="font-mono text-[11px] font-bold text-slate-500 dark:text-slate-400">
                              {item.nisn} <span className="text-slate-300 dark:text-slate-600 mx-1">|</span> {item.kelas}
                            </div>
                            <div className={`text-[10px] font-semibold ${getJurusanColorClass(item.jurusan)}`}>{item.jurusan}</div>
                          </td>

                          <td className="py-3.5 px-3 font-semibold text-blue-600 dark:text-blue-400">{item.industri}</td>
                          
                          <td className="py-3.5 px-3">
                            <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase border inline-block ${
                              item.status === 'HADIR'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-800'
                                : item.status === 'IZIN'
                                ? 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/80 dark:text-amber-300 dark:border-amber-800'
                                : item.status === 'SAKIT'
                                ? 'bg-orange-50 text-orange-700 border-orange-300 dark:bg-orange-950/80 dark:text-orange-300 dark:border-orange-800'
                                : item.status === 'ALPHA'
                                ? 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                                : 'bg-slate-100 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                            }`}>
                              {item.status === 'HADIR' ? `HADIR (${modeStr})` : item.status}
                            </span>
                          </td>

                          <td className="py-3.5 px-3 text-center print:hidden">
                            {hasAbsenLog ? (
                              <button 
                                onClick={() => openDetailModal(item)} 
                                className="text-purple-600 dark:text-purple-400 font-extrabold text-[11px] hover:underline flex items-center justify-center gap-1 mx-auto transition-all"
                              >
                                <Eye className="w-3.5 h-3.5" /> Lihat Detail
                              </button>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-600 font-mono text-[10px]">-</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

      </main>

      {/* ================= MODAL DETAIL PRESENSI SISWA (DI SINI PERBAIKAN LOGIKA STATUS MENUNGGU/DISETUJUI) ================= */}
      {showDetailModal && selectedSiswa && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-left relative max-h-[90vh] overflow-y-auto">
            <button 
              onClick={() => setShowDetailModal(false)} 
              className="absolute top-4 right-4 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-extrabold text-xs">
                <Building2 className="w-4 h-4 shrink-0" />
                <span className="uppercase tracking-wider">{selectedSiswa.industri}</span>
              </div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white leading-tight">{selectedSiswa.nama}</h3>
              <p className="text-xs font-mono font-bold text-slate-400">NISN: {selectedSiswa.nisn}</p>
              <p className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                <span>{selectedSiswa.kelas}</span><span>•</span>
                <span className={getJurusanColorClass(selectedSiswa.jurusan)}>{selectedSiswa.jurusan}</span>
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center gap-2 font-extrabold text-slate-800 dark:text-slate-200 text-xs">
                <Calendar className="w-4 h-4 shrink-0 text-amber-600" />
                <span>
                  {selectedSiswa.tanggal} {selectedSiswa.waktuMasuk && selectedSiswa.waktuMasuk !== '-' ? `(${selectedSiswa.waktuMasuk} WIB)` : ''} •{' '}
                  <span className={selectedSiswa.status === 'ALPHA' ? 'text-slate-600 dark:text-slate-400' : 'text-emerald-600 dark:text-emerald-400'}>
                    {selectedSiswa.status === 'HADIR' ? `${selectedSiswa.status}: ${selectedSiswa.modeKerja}` : selectedSiswa.status}
                  </span>
                </span>
              </div>

              <div>
                {/* TAMPILAN BADGE DENGAN LOGIKA MENUNGGU / DISETUJUI YANG SUDAH DIPERBAIKI */}
                {selectedSiswa.statusPersetujuan === 'DITOLAK' ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-rose-50 text-rose-700 border border-rose-300 dark:bg-rose-950/80 dark:text-rose-300 dark:border-rose-800 rounded-full font-black text-[10px]">
                    <XCircle className="w-3.5 h-3.5 text-rose-600" />
                    <span>STATUS: DITOLAK</span>
                  </span>
                ) : selectedSiswa.statusPersetujuan === 'MENUNGGU' ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 text-amber-700 border border-amber-300 dark:bg-amber-950/80 dark:text-amber-300 dark:border-amber-800 rounded-full font-black text-[10px]">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    <span>STATUS: MENUNGGU</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-800 rounded-full font-black text-[10px]">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>STATUS: {selectedSiswa.statusPersetujuan || 'DISETUJUI'}</span>
                  </span>
                )}
              </div>

              {(selectedSiswa.status === 'IZIN' || selectedSiswa.status === 'SAKIT' || selectedSiswa.status === 'ALPHA' || selectedSiswa.keterangan) && (
                <div className="p-3.5 bg-amber-50/80 dark:bg-amber-950/40 border border-amber-300/80 dark:border-amber-800 rounded-2xl">
                  <p className="italic font-bold text-amber-900 dark:text-amber-200 text-xs">
                    "{selectedSiswa.keterangan || 'keperluan keluarga'}"
                  </p>
                </div>
              )}

              <div className="p-3 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 rounded-2xl">
                <div className="font-extrabold flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-300">
                  <MapPin className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>Geotag: {selectedSiswa.latitude}, {selectedSiswa.longitude}</span>
                </div>
              </div>

              {selectedSiswa.foto && (
                <div className="space-y-2 pt-1">
                  <span className="text-xs font-extrabold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    📸 Lampiran Bukti Foto Presensi:
                  </span>
                  <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 aspect-video bg-black shadow-inner">
                    <img src={selectedSiswa.foto} alt="Lampiran Presensi" className="w-full h-full object-cover" />
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => setShowDetailModal(false)}
              className="w-full py-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-2xl text-xs font-extrabold transition-all active:scale-95 mt-2"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* ================= MODAL KONFIRMASI LOGOUT ================= */}
      {showLogoutModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-5 text-center relative">
            <button onClick={() => setShowLogoutModal(false)} className="absolute top-4 right-4 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white">
              <X className="w-5 h-5" />
            </button>
            <div className="w-12 h-12 bg-rose-100 dark:bg-rose-950/50 text-rose-600 rounded-2xl flex items-center justify-center mx-auto text-xl font-bold">
              <LogOut className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Konfirmasi Keluar</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Apakah Anda yakin ingin keluar dari aplikasi presensi?</p>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <button onClick={() => setShowLogoutModal(false)} className="py-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-all">
                Batal
              </button>
              <button onClick={() => { setShowLogoutModal(false); onLogout(); }} className="py-3 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-extrabold shadow-md shadow-rose-600/30 transition-all active:scale-95">
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}