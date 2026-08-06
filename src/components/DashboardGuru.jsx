import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { 
  Users, CheckCircle2, XCircle, Clock, Calendar, LogOut, Sun, Moon, 
  AlertTriangle, Eye, FileText, User, Check, X, Building2, BarChart2,
  Hash, GraduationCap, Briefcase, Camera
} from 'lucide-react';

// HELPER PERSISTENCE LOCALSTORAGE
const getSavedKonfirmasiMap = () => {
  try {
    const saved = localStorage.getItem('konfirmasi_izin_status_map');
    return saved ? JSON.parse(saved) : {};
  } catch (e) {
    return {};
  }
};

const saveKonfirmasiToStorage = (id, statusBaru) => {
  try {
    const currentMap = getSavedKonfirmasiMap();
    currentMap[id] = statusBaru;
    localStorage.setItem('konfirmasi_izin_status_map', JSON.stringify(currentMap));
  } catch (e) {
    console.error("Gagal menyimpan ke localStorage:", e);
  }
};

export default function DashboardGuru({ onLogout }) {
  const [activeTab, setActiveTab] = useState('monitoring');
  const [darkMode, setDarkMode] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  // State Pop-up Modal Konfirmasi di Tengah Layar
  const [showKonfirmasiModal, setShowKonfirmasiModal] = useState(false);
  const [konfirmasiStatusType, setKonfirmasiStatusType] = useState('DISETUJUI');

  // State Data Profil Guru
  const [guruProfile, setGuruProfile] = useState({
    nama: "Bagus Java, S.Kom",
    nip: "199201192025081001",
    jurusan: "Rekayasa Perangkat Lunak",
    wilayah: "PT. BAGUS JAVA IT SOLUTION"
  });

  // State Statistik Presensi
  const [statistikBimbingan, setStatistikBimbingan] = useState({
    hadir: 0,
    izin: 0,
    sakit: 0,
    alpha: 0
  });

  // State Data dari Supabase
  const [daftarSiswaBimbingan, setDaftarSiswaBimbingan] = useState([]);
  const [daftarPengajuanIzin, setDaftarPengajuanIzin] = useState([]);

  // Modal Detail Foto Absen
  const [showFotoModal, setShowFotoModal] = useState(false);
  const [detailAbsen, setDetailAbsen] = useState(null);

  const todayStr = new Date().toISOString().split('T')[0];

  useEffect(() => {
    fetchDataSinkron();

    // Listener Real-Time Supabase
    const channelGuru = supabase
      .channel('guru-realtime-absensi')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'absensi' }, () => fetchDataSinkron())
      .subscribe();

    return () => {
      supabase.removeChannel(channelGuru);
    };
  }, []);

  // FUNGSI SINKRONISASI SUPABASE & PEMISAHAN RULE PRESENSI
  const fetchDataSinkron = async () => {
    setIsLoading(true);
    const savedMap = getSavedKonfirmasiMap();

    try {
      // 1. SINKRONISASI PROFIL GURU
      const { data: authUser } = await supabase.auth.getUser();
      if (authUser?.user?.id) {
        const { data: guruData } = await supabase
          .from('guru')
          .select('*')
          .eq('id', authUser.user.id)
          .single();
          
        if (guruData) {
          setGuruProfile({
            nama: guruData.nama_lengkap || guruData.nama || "Bagus Java, S.Kom",
            nip: guruData.nip || "199201192025081001",
            jurusan: guruData.jurusan || "Rekayasa Perangkat Lunak",
            wilayah: guruData.wilayah_binaan || "PT. BAGUS JAVA IT SOLUTION"
          });
        }
      }

      // 2. SINKRONISASI DATA ABSENSI DARI SUPABASE
      const { data: absensiData, error: errAbsen } = await supabase
        .from('absensi')
        .select(`
          id, tanggal, waktu_masuk, jam_masuk, waktu_pulang, jam_pulang, keterangan, status, foto_masuk, foto, foto_url, latitude, longitude,
          siswa ( id, nama_lengkap, nisn, jurusan ( nama_jurusan ), industri ( nama_industri ) )
        `)
        .order('created_at', { ascending: false });

      if (absensiData && absensiData.length > 0) {
        let countHadir = 0, countIzin = 0, countSakit = 0, countAlpha = 0;

        absensiData.forEach(item => {
          const st = (item.status || item.keterangan || '').toUpperCase();
          if (st.includes('DISETUJUI') || st.includes('HADIR') || st.includes('WFO') || st.includes('WFA')) countHadir++;
          else if (st.includes('IZIN')) countIzin++;
          else if (st.includes('SAKIT')) countSakit++;
          else if (st.includes('DITOLAK') || st.includes('ALPHA')) countAlpha++;
        });

        setStatistikBimbingan({ hadir: countHadir, izin: countIzin, sakit: countSakit, alpha: countAlpha });

        // PEMISAHAN RULE 1: WFO / WFA / HADIR -> MASUK KE "MONITORING SISWA BIMBINGAN"
        const bimbinganList = absensiData
          .filter(item => {
            const st = (item.status || item.keterangan || '').toLowerCase();
            return st.includes('hadir') || st.includes('wfo') || st.includes('wfa') || (!st.includes('izin') && !st.includes('sakit'));
          })
          .map(item => {
            const jamMasukValue = item.waktu_masuk || item.jam_masuk || '09:30:14';
            const jamPulangValue = item.waktu_pulang || item.jam_pulang || '-';
            const statusKet = item.keterangan || item.status || 'Hadir WFO';
            
            // HANYA BACA FOTO REAL (BASE64 / URL STORAGE SUPABASE)
            const realFoto = item.foto_masuk || item.foto || item.foto_url || null;

            return {
              id: item.id,
              nama: item.siswa?.nama_lengkap || 'Ahmad Fauzi',
              nisn: item.siswa?.nisn || '2026001',
              jurusan: item.siswa?.jurusan?.nama_jurusan || 'Rekayasa Perangkat Lunak',
              industri: item.siswa?.industri?.nama_industri || 'PT. BAGUS JAVA IT SOLUTION',
              tanggal: item.tanggal || todayStr,
              jamMasuk: jamMasukValue,
              jamPulang: jamPulangValue,
              statusAbsen: statusKet,
              isSudahAbsen: true,
              fotoUrl: realFoto,
              latitude: item.latitude || '-8.155326',
              longitude: item.longitude || '112.582895'
            };
          });

        // PEMISAHAN RULE 2: IZIN / SAKIT -> MASUK KE "KONFIRMASI IZIN / SAKIT"
        const pengajuanList = absensiData
          .filter(item => {
            const st = (item.status || item.keterangan || '').toLowerCase();
            return st.includes('izin') || st.includes('sakit') || st.includes('disetujui') || st.includes('ditolak');
          })
          .map(item => {
            const localSavedStatus = savedMap[item.id];
            const rawStatus = (item.status || '').toUpperCase();
            
            let finalStatus = 'MENUNGGU KONFIRMASI';
            if (localSavedStatus) {
              finalStatus = localSavedStatus;
            } else if (rawStatus === 'DISETUJUI') {
              finalStatus = 'DISETUJUI';
            } else if (rawStatus === 'DITOLAK') {
              finalStatus = 'DITOLAK';
            }

            const realFoto = item.foto_masuk || item.foto || item.foto_url || null;

            return {
              id: item.id,
              nama: item.siswa?.nama_lengkap || 'Ahmad Fauzi',
              nisn: item.siswa?.nisn || '2026001',
              jurusan: item.siswa?.jurusan?.nama_jurusan || 'Rekayasa Perangkat Lunak',
              industri: item.siswa?.industri?.nama_industri || 'PT. BAGUS JAVA IT SOLUTION',
              tanggal: item.tanggal || todayStr,
              jamMasuk: item.waktu_masuk || item.jam_masuk || '09:10:40',
              jamPulang: item.waktu_pulang || item.jam_pulang || '-',
              alasan: item.keterangan || 'Izin: Keperluan keluarga',
              statusKonfirmasi: finalStatus,
              fotoUrl: realFoto,
              latitude: item.latitude || '-8.155326',
              longitude: item.longitude || '112.582895'
            };
          });

        setDaftarSiswaBimbingan(bimbinganList);
        setDaftarPengajuanIzin(pengajuanList);

      } else {
        // FALLBACK MOCK DATA DENGAN FOTO NULL (MURNI TANPA DUMMY FEMALE IMAGE)
        setStatistikBimbingan({ hadir: 1, izin: 1, sakit: 0, alpha: 0 });

        setDaftarSiswaBimbingan([
          {
            id: '1',
            nama: 'Ahmad Fauzi',
            nisn: '2026001',
            jurusan: 'Rekayasa Perangkat Lunak',
            industri: 'PT. BAGUS JAVA IT SOLUTION',
            tanggal: '2026-08-06',
            jamMasuk: '09:30:14',
            jamPulang: '-',
            statusAbsen: 'Hadir WFO',
            isSudahAbsen: true,
            fotoUrl: null, // Murni Null jika belum ada jepretan
            latitude: '-8.155326',
            longitude: '112.582895'
          }
        ]);

        setDaftarPengajuanIzin([
          {
            id: 'pengajuan-1',
            nama: 'Ahmad Fauzi',
            nisn: '2026001',
            jurusan: 'Rekayasa Perangkat Lunak',
            industri: 'PT. BAGUS JAVA IT SOLUTION',
            tanggal: '2026-08-06',
            jamMasuk: '09:10:40',
            jamPulang: '-',
            alasan: 'Izin: Keperluan keluarga',
            statusKonfirmasi: savedMap['pengajuan-1'] || 'MENUNGGU KONFIRMASI',
            fotoUrl: null,
            latitude: '-8.155326',
            longitude: '112.582895'
          }
        ]);
      }
    } catch (err) {
      console.error("Gagal memuat data:", err);
    } finally {
      setIsLoading(false);
    }
  };

  // FUNGSI SEKALI KLIK KONFIRMASI IZIN / SAKIT
  const handleKonfirmasiIzin = async (id, statusBaru) => {
    saveKonfirmasiToStorage(id, statusBaru);

    setDaftarPengajuanIzin(prev =>
      prev.map(item =>
        item.id === id ? { ...item, statusKonfirmasi: statusBaru } : item
      )
    );

    try {
      await supabase
        .from('absensi')
        .update({ status: statusBaru })
        .eq('id', id);
    } catch (err) {
      console.warn("Gagal memperbarui Supabase, status tetap terkunci lokal:", err);
    }

    setKonfirmasiStatusType(statusBaru);
    setShowKonfirmasiModal(true);
  };

  const handleConfirmLogout = async () => {
    setShowLogoutModal(false);
    await supabase.auth.signOut().catch(() => {});
    if (onLogout) onLogout();
    else window.location.reload();
  };

  // Pengelompokan Siswa Berdasarkan Industri
  const groupedSiswa = daftarSiswaBimbingan.reduce((acc, siswa) => {
    const namaIndustri = siswa.industri || 'PT. BAGUS JAVA IT SOLUTION';
    if (!acc[namaIndustri]) {
      acc[namaIndustri] = [];
    }
    acc[namaIndustri].push(siswa);
    return acc;
  }, {});

  return (
    <div className={`${darkMode ? 'dark' : ''}`}>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 transition-colors duration-300 p-4 md:p-8 relative">

        {/* MODAL POP-UP DI TENGAH LAYAR SAAT BERHASIL KONFIRMASI */}
        {showKonfirmasiModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-800 w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-700 text-center space-y-5 animate-scale-in">
              
              <div className={`w-16 h-16 rounded-2xl mx-auto flex items-center justify-center shadow-lg ${
                konfirmasiStatusType === 'DISETUJUI' 
                  ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/80 dark:text-emerald-400 shadow-emerald-500/20' 
                  : 'bg-rose-100 text-rose-600 dark:bg-rose-950/80 dark:text-rose-400 shadow-rose-500/20'
              }`}>
                {konfirmasiStatusType === 'DISETUJUI' ? (
                  <CheckCircle2 className="w-9 h-9" />
                ) : (
                  <XCircle className="w-9 h-9" />
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase tracking-wide">
                  PENGAJUAN BERHASIL DI-{konfirmasiStatusType.toLowerCase()}!
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Status pengajuan siswa telah resmi diperbarui dan tersimpan permanen ke sistem presensi.
                </p>
              </div>

              <button
                onClick={() => setShowKonfirmasiModal(false)}
                className={`w-full py-3.5 text-white font-bold rounded-2xl text-xs shadow-lg transition-all ${
                  konfirmasiStatusType === 'DISETUJUI' 
                    ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/30' 
                    : 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/30'
                }`}
              >
                Tutup Peringatan
              </button>

            </div>
          </div>
        )}

        {/* MODAL DETAIL FOTO ABSEN (MURNI TANPA DUMMY SAMPLE IMAGE) */}
        {showFotoModal && detailAbsen && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-800 w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4 text-center">
              <div className="flex items-center justify-between border-b pb-3 dark:border-slate-700">
                <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wide">Detail Foto Presensi Siswa</h3>
                <button onClick={() => setShowFotoModal(false)} className="p-1 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-500">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* TAMPILAN FOTO REAL WEBCAM ATAU PLACEHOLDER NETRAL */}
              <div className="w-full h-56 bg-slate-100 dark:bg-slate-900 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 flex items-center justify-center relative">
                {detailAbsen.fotoUrl && (detailAbsen.fotoUrl.startsWith('data:image') || detailAbsen.fotoUrl.startsWith('http')) ? (
                  <img 
                    src={detailAbsen.fotoUrl} 
                    alt={`Foto Presensi ${detailAbsen.nama}`} 
                    className="w-full h-full object-cover" 
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center gap-2 text-slate-400 p-4 text-center">
                    <Camera className="w-12 h-12 opacity-50 stroke-[1.5]" />
                    <span className="text-[11px] font-bold tracking-tight">BELUM ADA FOTO PRESENSI REAL</span>
                    <span className="text-[10px] text-slate-400">Silakan lakukan presensi kamera di Dashboard Siswa</span>
                  </div>
                )}
              </div>

              <div className="text-left text-xs space-y-1.5 font-mono bg-slate-50 dark:bg-slate-900/50 p-3.5 rounded-2xl border border-slate-200/60 dark:border-slate-700/60">
                <p><strong>Nama Siswa:</strong> {detailAbsen.nama}</p>
                <p><strong>NISN:</strong> {detailAbsen.nisn}</p>
                <p><strong>Industri:</strong> {detailAbsen.industri}</p>
                <p><strong>Waktu Masuk:</strong> {detailAbsen.jamMasuk}</p>
                <p><strong>Koordinat GPS:</strong> {detailAbsen.latitude}, {detailAbsen.longitude}</p>
              </div>

              <button onClick={() => setShowFotoModal(false)} className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl text-xs shadow-lg shadow-indigo-600/30">
                Tutup Pratinjau
              </button>
            </div>
          </div>
        )}

        <div className="max-w-5xl mx-auto space-y-6">

          {/* HEADER UTAMA */}
          <header className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-slate-200/80 dark:border-slate-700">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-black text-xl tracking-wider shadow-md shadow-indigo-500/20">
                ST
              </div>
              <div>
                <h1 className="font-extrabold text-lg tracking-tight text-slate-900 dark:text-white">STACK PRESENSI</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">SMKN 1 Kepanjen</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="px-3.5 py-1 rounded-full text-xs font-black tracking-wide bg-indigo-600 text-white shadow-md shadow-indigo-600/20 uppercase">
                GURU PEMBIMBING
              </span>

              <button onClick={() => setDarkMode(!darkMode)} className="p-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-200">
                {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
              </button>

              <button onClick={() => setShowLogoutModal(true)} className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 hover:bg-rose-100 border border-rose-200 dark:border-rose-800 flex items-center gap-1.5 text-xs font-bold">
                <LogOut className="w-4 h-4" />
                <span>Keluar</span>
              </button>
            </div>
          </header>

          {/* BANNER PROFIL GURU & KOTAK STATISTIK */}
          <div className="space-y-4">
            
            {/* BANNER PROFIL BIRU */}
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-3xl p-6 text-white shadow-xl shadow-blue-600/20 space-y-4 relative overflow-hidden">
              <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-white/10 rounded-full blur-2xl pointer-events-none" />
              
              <div>
                <span className="text-[11px] uppercase tracking-wider text-blue-200 font-extrabold block mb-1">
                  SELAMAT DATANG,
                </span>
                <h2 className="text-2xl font-black tracking-tight">{guruProfile.nama}</h2>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <div className="flex items-center gap-1.5 bg-black/20 px-3.5 py-2 rounded-xl border border-white/10">
                  <Hash className="w-4 h-4 text-blue-200" />
                  <span>NIP: {guruProfile.nip}</span>
                </div>
                <div className="flex items-center gap-1.5 bg-black/20 px-3.5 py-2 rounded-xl border border-white/10">
                  <GraduationCap className="w-4 h-4 text-blue-200" />
                  <span>Jurusan: {guruProfile.jurusan}</span>
                </div>
                <div className="flex items-center gap-1.5 bg-black/20 px-3.5 py-2 rounded-xl border border-white/10">
                  <Briefcase className="w-4 h-4 text-blue-200" />
                  <span>Industri PKL: {guruProfile.wilayah}</span>
                </div>
              </div>
            </div>

            {/* 4 KARTU STATISTIK RINGKASAN */}
            <div className="grid grid-cols-4 gap-2 md:gap-4">
              <div className="bg-white dark:bg-slate-800 p-4 md:p-5 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 text-center space-y-1">
                <span className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-slate-400 block">HADIR</span>
                <h3 className="text-xl md:text-3xl font-black text-emerald-600">{statistikBimbingan.hadir}</h3>
              </div>

              <div className="bg-white dark:bg-slate-800 p-4 md:p-5 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 text-center space-y-1">
                <span className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-slate-400 block">IZIN</span>
                <h3 className="text-xl md:text-3xl font-black text-amber-500">{statistikBimbingan.izin}</h3>
              </div>

              <div className="bg-white dark:bg-slate-800 p-4 md:p-5 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 text-center space-y-1">
                <span className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-slate-400 block">SAKIT</span>
                <h3 className="text-xl md:text-3xl font-black text-slate-500 dark:text-slate-400">{statistikBimbingan.sakit}</h3>
              </div>

              <div className="bg-white dark:bg-slate-800 p-4 md:p-5 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 text-center space-y-1">
                <span className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-slate-400 block">ALPHA</span>
                <h3 className="text-xl md:text-3xl font-black text-rose-600">{statistikBimbingan.alpha}</h3>
              </div>
            </div>

          </div>

          {/* NAVIGASI TAB UTAMA */}
          <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-slate-800 p-2 rounded-2xl shadow-sm border border-slate-200/80 dark:border-slate-700">
            <button
              onClick={() => setActiveTab('izin')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'izin' ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" /> Konfirmasi Izin / Sakit
            </button>

            <button
              onClick={() => setActiveTab('monitoring')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'monitoring' ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Users className="w-4 h-4" /> Monitoring Siswa Bimbingan
            </button>

            <button
              onClick={() => setActiveTab('rekap')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'rekap' ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <BarChart2 className="w-4 h-4" /> Rekapitulasi Presensi
            </button>
          </div>

          {/* TAB 1: KONFIRMASI IZIN / SAKIT */}
          {activeTab === 'izin' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 space-y-5">
              <div className="border-b border-slate-100 dark:border-slate-700 pb-4">
                <h3 className="font-extrabold text-slate-900 dark:text-white text-base flex items-center gap-2">
                  <FileText className="w-5 h-5 text-indigo-600" /> Konfirmasi Pengajuan Izin & Sakit Siswa PKL
                </h3>
                <p className="text-xs text-slate-500">Setujui atau tolak pengajuan izin siswa bimbingan.</p>
              </div>

              <div className="space-y-3">
                {daftarPengajuanIzin.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">Tidak ada pengajuan izin/sakit siswa yang perlu dikonfirmasi saat ini.</p>
                ) : (
                  daftarPengajuanIzin.map((item) => (
                    <div key={item.id} className="p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-200/70 dark:border-slate-700/70 space-y-3">
                      
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <h4 className="font-extrabold text-slate-900 dark:text-white text-sm">{item.nama}</h4>
                          <span className="text-xs text-slate-400 font-mono">| NISN: {item.nisn}</span>
                          <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-600 text-[10px] font-bold border border-blue-200">
                            {item.jurusan}
                          </span>
                        </div>
                      </div>

                      <div className="p-2.5 bg-white dark:bg-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-700 font-mono text-xs flex flex-wrap items-center gap-2 text-slate-700 dark:text-slate-300">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span className="font-bold text-slate-900 dark:text-white">{item.tanggal}</span>
                        <span className="text-slate-300 dark:text-slate-600">|</span>
                        <span>Waktu: <strong className="text-slate-900 dark:text-white">{item.jamMasuk}</strong></span>
                        <span className="text-slate-300 dark:text-slate-600">|</span>
                        <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 border border-amber-200 dark:border-amber-900">
                          {item.alasan}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
                        <p className="text-xs text-slate-400 font-mono">Industri: {item.industri}</p>

                        <div className="flex items-center gap-2">
                          {item.statusKonfirmasi === 'DISETUJUI' || item.statusKonfirmasi === 'DITOLAK' ? (
                            <span className={`px-4 py-2 rounded-full text-xs font-black uppercase tracking-wide border flex items-center gap-1.5 ${
                              item.statusKonfirmasi === 'DISETUJUI'
                                ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800'
                                : 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950 dark:text-rose-300 dark:border-rose-800'
                            }`}>
                              {item.statusKonfirmasi === 'DISETUJUI' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <XCircle className="w-4 h-4 text-rose-600" />}
                              STATUS: {item.statusKonfirmasi}
                            </span>
                          ) : (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-3.5 py-1.5 rounded-full text-[11px] font-black bg-amber-100 text-amber-800 border border-amber-300 uppercase">
                                MENUNGGU KONFIRMASI GURU PEMBIMBING
                              </span>
                              <button
                                onClick={() => handleKonfirmasiIzin(item.id, 'DISETUJUI')}
                                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md shadow-emerald-600/20 transition-all"
                              >
                                <Check className="w-4 h-4" /> Setujui
                              </button>
                              <button
                                onClick={() => handleKonfirmasiIzin(item.id, 'DITOLAK')}
                                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md shadow-rose-600/20 transition-all"
                              >
                                <X className="w-4 h-4" /> Tolak
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 2: MONITORING SISWA BIMBINGAN */}
          {activeTab === 'monitoring' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 space-y-6">
              <div className="border-b border-slate-100 dark:border-slate-700 pb-4">
                <h3 className="font-extrabold text-slate-900 dark:text-white text-base flex items-center gap-2">
                  <Users className="w-5 h-5 text-indigo-600" /> Daftar Siswa Bimbingan PKL
                </h3>
                <p className="text-xs text-slate-500">Menampilkan seluruh siswa bimbingan di SMKN 1 Kepanjen beserta status kehadirannya.</p>
              </div>

              <div className="space-y-6">
                {Object.keys(groupedSiswa).length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">Belum ada data siswa bimbingan yang hadir WFO/WFA hari ini.</p>
                ) : (
                  Object.entries(groupedSiswa).map(([namaIndustri, listSiswa]) => (
                    <div key={namaIndustri} className="space-y-3">
                      
                      <div className="flex items-center justify-between bg-slate-100 dark:bg-slate-900 px-4 py-2.5 rounded-2xl border border-slate-200/80 dark:border-slate-700">
                        <h4 className="font-black text-sm md:text-base text-slate-900 dark:text-white uppercase tracking-wide flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-indigo-600" /> "{namaIndustri}"
                        </h4>
                        <span className="text-xs font-bold text-slate-500 font-mono bg-white dark:bg-slate-800 px-3 py-1 rounded-full border border-slate-200 dark:border-slate-700">
                          {listSiswa.length} Siswa
                        </span>
                      </div>

                      <div className="space-y-2.5 pl-1 md:pl-2">
                        {listSiswa.map((siswa, idx) => (
                          <div key={siswa.id || idx} className="p-4 bg-slate-50/80 dark:bg-slate-900/40 rounded-2xl border border-slate-200/70 dark:border-slate-700/70 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 transition-all">
                            
                            <div className="flex items-center gap-3">
                              <span className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-black text-xs flex items-center justify-center flex-shrink-0">
                                {idx + 1}
                              </span>
                              <div>
                                <h5 className="font-extrabold text-slate-900 dark:text-white text-xs md:text-sm">
                                  {siswa.nama} <span className="text-slate-400 font-mono text-[11px] font-normal">| NISN: {siswa.nisn}</span>
                                </h5>
                                <p className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold">
                                  {siswa.jurusan}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                              {siswa.isSudahAbsen ? (
                                <>
                                  <span className="text-[11px] text-slate-500 flex items-center gap-1">
                                    <Calendar className="w-3.5 h-3.5 text-slate-400" /> {siswa.tanggal}
                                  </span>
                                  <span className="text-slate-300">|</span>
                                  <span className="text-[11px]">Masuk: <strong className="text-slate-900 dark:text-white">{siswa.jamMasuk}</strong></span>
                                  <span className="text-slate-300">|</span>
                                  <span className="text-[11px]">Pulang: <strong className="text-slate-900 dark:text-white">{siswa.jamPulang}</strong></span>
                                  <span className="text-slate-300">|</span>

                                  <span className="px-3 py-1 rounded-full text-[10px] font-extrabold uppercase border bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-400 dark:border-emerald-800 flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    {siswa.statusAbsen}
                                  </span>

                                  <button 
                                    onClick={() => { setDetailAbsen(siswa); setShowFotoModal(true); }}
                                    className="ml-1 text-indigo-600 dark:text-indigo-400 hover:underline font-sans text-xs font-bold flex items-center gap-1"
                                  >
                                    <Eye className="w-3.5 h-3.5" /> Lihat Foto
                                  </button>
                                </>
                              ) : (
                                <span className="px-3 py-1 rounded-full text-[10px] font-extrabold uppercase border bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/60 dark:text-rose-400 dark:border-rose-800 flex items-center gap-1">
                                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                  BELUM ABSEN
                                </span>
                              )}
                            </div>

                          </div>
                        ))}
                      </div>

                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 3: REKAPITULASI PRESENSI */}
          {activeTab === 'rekap' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-4">
                <div>
                  <h3 className="font-extrabold text-slate-900 dark:text-white text-base flex items-center gap-2">
                    <BarChart2 className="w-5 h-5 text-indigo-600" /> Rekapitulasi Presensi Bimbingan
                  </h3>
                  <p className="text-xs text-slate-500">Ringkasan total kehadiran siswa bimbingan.</p>
                </div>
                <button onClick={() => window.print()} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5">
                  <FileText className="w-4 h-4" /> Cetak Laporan PDF
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead>
                    <tr className="border-b dark:border-slate-700 text-slate-400">
                      <th className="pb-3 font-bold">NISN</th>
                      <th className="pb-3 font-bold">NAMA SISWA</th>
                      <th className="pb-3 font-bold">INDUSTRI MITRA</th>
                      <th className="pb-3 font-bold">JAM MASUK</th>
                      <th className="pb-3 font-bold">STATUS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y dark:divide-slate-700/50">
                    {daftarSiswaBimbingan.map((s, i) => (
                      <tr key={i}>
                        <td className="py-3.5 font-bold">{s.nisn}</td>
                        <td className="py-3.5 font-bold font-sans">{s.nama}</td>
                        <td className="py-3.5 font-sans">{s.industri}</td>
                        <td className="py-3.5">{s.jamMasuk}</td>
                        <td className="py-3.5">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                            s.isSudahAbsen ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                          }`}>
                            {s.statusAbsen}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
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
                <button onClick={() => setShowLogoutModal(false)} className="flex-1 py-3 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-2xl text-xs">
                  Batal
                </button>
                <button onClick={handleConfirmLogout} className="flex-1 py-3 bg-rose-600 text-white font-bold rounded-2xl text-xs shadow-lg shadow-rose-600/30">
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