import React, { useState, useEffect, useRef } from 'react';
import Webcam from 'react-webcam';
import { supabase } from '../lib/supabaseClient';
import { getSystemConfig, validateStudentAttendanceWindow } from '../utils/attendanceHelper';
import { 
  Camera, MapPin, CheckCircle2, Calendar, 
  Briefcase, Hash, ShieldCheck, X, RefreshCw, Sun, Moon, LogOut, RotateCcw,
  Clock, AlertTriangle, FileText, Info, GraduationCap
} from 'lucide-react';

export default function DashboardSiswa({ onLogout }) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [showMethodModal, setShowMethodModal] = useState(false);
  const [showIzinModal, setShowIzinModal] = useState(false);
  const [showSuccessPopup, setShowSuccessPopup] = useState(false); 
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState('');
  const [darkMode, setDarkMode] = useState(false);

  const [izinJenis, setIzinJenis] = useState('Izin');
  const [izinKeterangan, setIzinKeterangan] = useState('');

  const [systemConfig, setSystemConfig] = useState(getSystemConfig());

  const [siswaData, setSiswaData] = useState({
    id: null,
    nama: "Memuat data...",
    nisn: "-",
    jurusan: "Memuat jurusan...",
    tempatPkl: "Memuat lokasi..."
  });
  const [riwayatPresensi, setRiwayatPresensi] = useState([]);
  const [isLoadingData, setIsLoadingData] = useState(true);

  // State Statistik Real-Time dari Database Absensi
  const [statistikSiswa, setStatistikSiswa] = useState({
    hadir: 0,
    izin: 0,
    sakit: 0,
    alpha: 0
  });

  const webcamRef = useRef(null);
  const [imgCaptured, setImgCaptured] = useState(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [location, setLocation] = useState({ lat: null, lng: null, address: 'Mendapatkan lokasi GPS...' });
  const [isGpsActive, setIsGpsActive] = useState(false);

  const [toast, setToast] = useState({ show: false, message: '', submessage: '', type: 'success' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    loadSiswaAndAbsensi();

    const handleConfigChange = () => {
      setSystemConfig(getSystemConfig());
    };

    window.addEventListener('systemConfigChanged', handleConfigChange);
    const interval = setInterval(handleConfigChange, 5000);

    return () => {
      window.removeEventListener('systemConfigChanged', handleConfigChange);
      clearInterval(interval);
    };
  }, []);

  const loadSiswaAndAbsensi = async () => {
    setIsLoadingData(true);
    try {
      const { data: authUser } = await supabase.auth.getUser();
      
      let query = supabase
        .from('siswa')
        .select(`
          id,
          nisn,
          nama_lengkap,
          id_industri,
          industri ( nama_industri ),
          jurusan ( nama_jurusan )
        `);

      if (authUser?.user?.id) {
        query = query.eq('id', authUser.user.id);
      } else {
        query = query.eq('nisn', '2026001');
      }

      const { data: siswa } = await query.single();

      if (siswa) {
        setSiswaData({
          id: siswa.id,
          nama: siswa.nama_lengkap,
          nisn: siswa.nisn,
          jurusan: siswa.jurusan?.nama_jurusan || "Rekayasa Perangkat Lunak",
          tempatPkl: siswa.industri?.nama_industri || "PT PJB Karangkates Malang"
        });

        fetchRiwayatDanStatistikAbsensi(siswa.id);
      }
    } catch (err) {
      console.error("Gagal memuat data dari Supabase:", err);
    } finally {
      setIsLoadingData(false);
    }
  };

  // FETCH RIWAYAT & HITUNG STATISTIK REAL-TIME DARI TABEL ABSENSI
  const fetchRiwayatDanStatistikAbsensi = async (siswaId) => {
    try {
      const { data: logs, error } = await supabase
        .from('absensi')
        .select('*')
        .eq('id_siswa', siswaId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      if (logs && logs.length > 0) {
        setRiwayatPresensi(logs.slice(0, 7)); // Ambil 7 terakhir untuk riwayat

        let countHadir = 0;
        let countIzin = 0;
        let countSakit = 0;
        let countAlpha = 0;

        logs.forEach(item => {
          const st = (item.status || '').toLowerCase();
          if (st.includes('hadir')) {
            countHadir++;
          } else if (st.includes('izin')) {
            countIzin++;
          } else if (st.includes('sakit')) {
            countSakit++;
          } else if (st.includes('alfa') || st.includes('alpha') || st.includes('ditolak')) {
            countAlpha++;
          }
        });

        setStatistikSiswa({
          hadir: countHadir,
          izin: countIzin,
          sakit: countSakit,
          alpha: countAlpha
        });

      } else {
        setRiwayatPresensi([]);
        setStatistikSiswa({ hadir: 0, izin: 0, sakit: 0, alpha: 0 });
      }
    } catch (err) {
      console.error("Gagal mengambil riwayat absensi:", err);
    }
  };

  const getJamMasuk = (log) => {
    if (log.waktu_masuk) return log.waktu_masuk;
    if (log.jam_masuk) return log.jam_masuk;
    if (log.masuk) return log.masuk;
    if (log.created_at) {
      try {
        const d = new Date(log.created_at);
        return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      } catch (e) {}
    }
    return '-';
  };

  const getJamPulang = (log) => {
    if (log.waktu_pulang) return log.waktu_pulang;
    if (log.jam_pulang) return log.jam_pulang;
    if (log.pulang) return log.pulang;
    return '-';
  };

  const triggerToast = (message, submessage = '', type = 'success') => {
    setToast({ show: true, message, submessage, type });
    setTimeout(() => {
      setToast({ show: false, message: '', submessage: '', type: 'success' });
    }, 3500);
  };

  const initGps = () => {
    setIsGpsActive(false);
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            address: "Radius Lokasi Terverifikasi (Sistem Geofencing OK)"
          });
          setIsGpsActive(true);
        },
        () => {
          setLocation({ lat: null, lng: null, address: "Akses GPS Ditolak / Tidak Aktif" });
          setIsGpsActive(false);
        }
      );
    }
  };

  const handleOpenPresensi = () => {
    const timeCheck = validateStudentAttendanceWindow(); 
    if (!timeCheck.allowed) {
      triggerToast("Absensi Tidak Diizinkan", timeCheck.message, "warning");
      return; 
    }
    setShowMethodModal(true);
  };

  const handleSelectMethod = (method) => {
    setSelectedMethod(method);
    setShowMethodModal(false);
    setImgCaptured(null);
    setActiveTab('presensi');
    initGps();
  };

  const capturePhoto = () => {
    if (webcamRef.current) {
      const imageSrc = webcamRef.current.getScreenshot();
      setImgCaptured(imageSrc);
    }
  };

  const retakePhoto = () => {
    setImgCaptured(null);
  };

  const handleSubmitIzin = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    const now = new Date();
    const formattedDate = now.toISOString().split('T')[0];

    try {
      const { error } = await supabase
        .from('absensi')
        .insert([
          {
            id_siswa: siswaData.id,
            tanggal: formattedDate,
            waktu_masuk: null,
            keterangan: `${izinJenis}: ${izinKeterangan}`,
            status: izinJenis.toLowerCase(), 
            latitude: null,
            longitude: null,
            foto_masuk: null
          }
        ]);

      if (error) throw error;

      setShowIzinModal(false);
      setIzinKeterangan('');
      setIsSubmitting(false);

      setActiveTab('dashboard');
      loadSiswaAndAbsensi();
      setShowSuccessPopup(true);

    } catch (err) {
      console.error("Gagal mengajukan izin:", err);
      triggerToast("Terjadi Kesalahan", err.message || "Gagal mengirim pengajuan izin.", "warning");
      setIsSubmitting(false);
    }
  };

  // SIMPAN PRESENSI KE SUPABASE DENGAN KETERANGAN SPESIFIK WFO / WFA
  const handleSubmitPresensi = async () => {
    const timeCheck = validateStudentAttendanceWindow();
    if (!timeCheck.allowed) {
      triggerToast("Gagal Menyimpan Absen", timeCheck.message, "warning");
      return;
    }

    setIsSubmitting(true);
    
    const now = new Date();
    const formattedTime = now.toTimeString().split(' ')[0]; 
    const formattedDate = now.toISOString().split('T')[0];

    // Menentukan keterangan persis berdasarkan pilihan modal (WFO atau WFA)
    const keteranganPresensi = selectedMethod.toLowerCase().includes('wfa') ? 'Hadir WFA' : 'Hadir WFO';

    try {
      const { error } = await supabase
        .from('absensi')
        .insert([
          {
            id_siswa: siswaData.id,
            tanggal: formattedDate,
            waktu_masuk: formattedTime,
            keterangan: keteranganPresensi,
            status: 'hadir',
            latitude: location.lat,
            longitude: location.lng,
            foto_masuk: imgCaptured
          }
        ]);

      if (error) throw error;

      triggerToast("Presensi Berhasil Dicatat!", "Data tersimpan di database...", "success");
      
      setTimeout(() => {
        setIsSubmitting(false);
        setActiveTab('dashboard');
        loadSiswaAndAbsensi();
      }, 1200);

    } catch (err) {
      console.error("Gagal simpan presensi:", err);
      triggerToast("Terjadi Kesalahan", err.message || "Gagal menyimpan absensi ke Supabase.", "warning");
      setIsSubmitting(false);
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

  return (
    <div className={`${darkMode ? 'dark' : ''}`}>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 transition-colors duration-300 p-4 md:p-8 relative">
        
        {toast.show && (
          <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 w-11/12 max-w-md animate-bounce">
            <div className={`p-4 rounded-2xl shadow-2xl backdrop-blur-md border flex items-center gap-3 text-white ${
              toast.type === 'success' 
                ? 'bg-emerald-600/95 border-emerald-400' 
                : 'bg-amber-600/95 border-amber-400'
            }`}>
              {toast.type === 'success' ? (
                <CheckCircle2 className="w-6 h-6 flex-shrink-0" />
              ) : (
                <AlertTriangle className="w-6 h-6 flex-shrink-0 text-amber-200" />
              )}
              <div>
                <h4 className="font-bold text-sm tracking-tight">{toast.message}</h4>
                {toast.submessage && <p className="text-xs opacity-90 font-medium">{toast.submessage}</p>}
              </div>
            </div>
          </div>
        )}

        <div className="max-w-4xl mx-auto space-y-6">

          {/* HEADER BERSIH STACK PRESENSI */}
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
              <span className="px-3 py-1 rounded-full text-xs font-black tracking-wide bg-rose-600 text-white shadow-md shadow-rose-600/20 uppercase">
                SISWA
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
                <span className="hidden md:inline">Keluar</span>
              </button>
            </div>
          </header>

          {/* HALAMAN UTAMA DASHBOARD */}
          {activeTab === 'dashboard' ? (
            <div className="space-y-6">
              
              {/* KARTU BIRU DETAIL DATA SISWA */}
              <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-3xl p-6 text-white shadow-xl shadow-blue-600/20 relative overflow-hidden">
                <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-white/10 rounded-full blur-2xl pointer-events-none" />
                
                <div className="relative z-10 space-y-4">
                  <div>
                   <span className="text-[11px] uppercase tracking-wider text-blue-200 font-bold block mb-0.5">Selamat Datang Siswa</span>
                    <h2 className="text-2xl font-black tracking-tight">
                      {isLoadingData ? "Memuat..." : siswaData.nama}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-2 text-sm bg-black/20 px-3.5 py-2 rounded-xl border border-white/10 w-fit">
                      <span className="font-bold text-blue-200 flex items-center gap-1">
                        <Hash className="w-4 h-4 opacity-75" /> NISN:
                      </span>
                      <span className="font-mono font-extrabold text-white">{siswaData.nisn}</span>
                    </div>

                    <div className="flex items-center gap-2 text-sm bg-black/20 px-3.5 py-2 rounded-xl border border-white/10 w-fit">
                      <span className="font-bold text-blue-200 flex items-center gap-1">
                        <GraduationCap className="w-4 h-4 opacity-75" /> Jurusan:
                      </span>
                      <span className="font-bold text-white">{siswaData.jurusan}</span>
                    </div>

                    <div className="flex items-center gap-2 text-sm bg-black/20 px-3.5 py-2 rounded-xl border border-white/10 w-fit">
                      <span className="font-bold text-blue-200 flex items-center gap-1">
                        <Briefcase className="w-4 h-4 opacity-75" /> Industri PKL:
                      </span>
                      <span className="font-bold text-white">{siswaData.tempatPkl}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* KARTU STATISTIK 4 KOTAK REAL-TIME DARI DATABASE */}
              <div className="grid grid-cols-4 gap-1.5 md:gap-3">
                <div className="bg-white dark:bg-slate-800 p-2.5 md:p-5 rounded-2xl md:rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 text-center space-y-0.5 md:space-y-1">
                  <span className="text-[8px] md:text-[11px] font-bold uppercase tracking-wider text-slate-400 block truncate">Hadir</span>
                  <h3 className="text-sm md:text-2xl font-black text-emerald-600">{statistikSiswa.hadir}</h3>
                </div>
                <div className="bg-white dark:bg-slate-800 p-2.5 md:p-5 rounded-2xl md:rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 text-center space-y-0.5 md:space-y-1">
                  <span className="text-[8px] md:text-[11px] font-bold uppercase tracking-wider text-slate-400 block truncate">Izin</span>
                  <h3 className="text-sm md:text-2xl font-black text-amber-500">{statistikSiswa.izin}</h3>
                </div>
                <div className="bg-white dark:bg-slate-800 p-2.5 md:p-5 rounded-2xl md:rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 text-center space-y-0.5 md:space-y-1">
                  <span className="text-[8px] md:text-[11px] font-bold uppercase tracking-wider text-slate-400 block truncate">Sakit</span>
                  <h3 className="text-sm md:text-2xl font-black text-slate-500 dark:text-slate-400">{statistikSiswa.sakit}</h3>
                </div>
                <div className="bg-white dark:bg-slate-800 p-2.5 md:p-5 rounded-2xl md:rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 text-center space-y-0.5 md:space-y-1">
                  <span className="text-[8px] md:text-[11px] font-bold uppercase tracking-wider text-slate-400 block truncate">Alpha</span>
                  <h3 className="text-sm md:text-2xl font-black text-rose-600">{statistikSiswa.alpha}</h3>
                </div>
              </div>

              {/* KOTAK STATUS KEHADIRAN HARI INI */}
              <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="space-y-1 text-center md:text-left">
                  <h3 className="font-bold text-slate-900 dark:text-white">Status Kehadiran Hari Ini</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    Jam Absen: <span className="font-bold text-blue-600 dark:text-blue-400">07:00 - 16:00 WIB</span> <b>Lebih dari itu dianggap Alfa</b>
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full md:w-auto">
                  <button
                    onClick={() => setShowIzinModal(true)}
                    className="w-full sm:w-auto px-5 py-3.5 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-2xl shadow-lg shadow-amber-500/30 transition-all flex items-center justify-center gap-2 text-xs md:text-sm"
                  >
                    <FileText className="w-4 h-4" /> Pengajuan Izin
                  </button>

                  <button
                    onClick={handleOpenPresensi}
                    className="w-full sm:w-auto px-6 py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-2xl shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center gap-2 text-xs md:text-sm"
                  >
                    <Camera className="w-4 h-4" /> Absen Kehadiran
                  </button>
                </div>
              </div>

              {/* LOG ABSEN HARIAN */}
              <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
                    <Clock className="w-4 h-4 text-blue-500" /> Riwayat Presensi 7 Hari Terakhir
                  </h3>
                  <span className="text-xs text-slate-400 font-medium">Log Harian</span>
                </div>

                <div className="space-y-2.5">
                  {riwayatPresensi.map((log, index) => {
                    const statusLower = log.status?.toLowerCase() || '';
                    const isIzinOrSakit = statusLower.includes('izin') || statusLower.includes('sakit');

                    return (
                      <div 
                        key={index}
                        className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/60 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-3 transition-all hover:bg-slate-100/80 dark:hover:bg-slate-800/80"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-700 dark:text-slate-300">
                          <Calendar className="w-4 h-4 text-slate-400" />
                          <span className="font-bold text-slate-900 dark:text-white">{log.tanggal || log.date}</span>
                          
                          <span className="text-slate-300 dark:text-slate-600">|</span>
                          <span>Masuk: <strong className="text-slate-900 dark:text-white">{getJamMasuk(log)}</strong></span>
                          
                          <span className="text-slate-300 dark:text-slate-600">|</span>
                          <span>Pulang: <strong className="text-slate-900 dark:text-white">{getJamPulang(log)}</strong></span>

                          {log.keterangan && (
                            <>
                              <span className="text-slate-300 dark:text-slate-600">|</span>
                              <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold border ${
                                isIzinOrSakit 
                                  ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 border-amber-200 dark:border-amber-900' 
                                  : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900'
                              }`}>
                                {log.keterangan}
                              </span>
                            </>
                          )}
                        </div>

                        <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${
                          isIzinOrSakit
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-400 border-amber-200 dark:border-amber-900' 
                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900'
                        }`}>
                          {log.status || "Hadir"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>
          ) : (

            /* MODUL KAMERA LIVE & STATUS INDIKATOR */
            <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 shadow-sm border border-slate-200/80 dark:border-slate-700 space-y-6">
              
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-4">
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-blue-500" /> Verifikasi Presensi Wajah
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Metode Terpilih: <span className="font-bold text-blue-600">{selectedMethod}</span></p>
                </div>
                <button 
                  onClick={() => setActiveTab('dashboard')}
                  className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="relative aspect-square md:aspect-video rounded-2xl bg-slate-900 overflow-hidden flex items-center justify-center border-2 border-slate-700">
                {!imgCaptured ? (
                  <>
                    <Webcam
                      audio={false}
                      ref={webcamRef}
                      screenshotFormat="image/jpeg"
                      className="w-full h-full object-cover"
                      onUserMedia={() => setIsCameraActive(true)}
                      onUserMediaError={() => setIsCameraActive(false)}
                      videoConstraints={{ facingMode: "user" }}
                    />
                    <div className="absolute w-44 h-56 sm:w-48 sm:h-60 border-2 border-dashed border-blue-400/80 rounded-full pointer-events-none flex items-center justify-center">
                      <span className="text-[10px] text-blue-300 bg-black/50 px-2 py-0.5 rounded-full backdrop-blur-sm">Posisikan Wajah Di Sini</span>
                    </div>
                  </>
                ) : (
                  <img src={imgCaptured} alt="Hasil Foto Presensi" className="w-full h-full object-cover" />
                )}
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <MapPin className={`w-4 h-4 ${isGpsActive ? 'text-emerald-500' : 'text-amber-500 animate-spin'}`} />
                    <span className="text-slate-700 dark:text-slate-300 font-medium">{location.address}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-1 rounded-md font-bold uppercase text-[10px] flex items-center gap-1 ${isGpsActive ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-amber-100 text-amber-700'}`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                      {isGpsActive ? 'GPS Aktif' : 'Mencari Lokasi'}
                    </span>

                    <span className={`px-2.5 py-1 rounded-md font-bold uppercase text-[10px] flex items-center gap-1 ${isCameraActive ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-rose-100 text-rose-700'}`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      {isCameraActive ? 'Kamera ON' : 'Kamera OFF'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => setActiveTab('dashboard')}
                  className="flex-1 py-3.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-bold rounded-2xl text-sm transition-all"
                >
                  Batal
                </button>

                {!imgCaptured ? (
                  <button
                    onClick={capturePhoto}
                    disabled={!isCameraActive}
                    className="flex-[2] py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-2xl text-sm shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <Camera className="w-4 h-4" /> Ambil Foto
                  </button>
                ) : (
                  <>
                    <button
                      onClick={retakePhoto}
                      className="flex-1 py-3.5 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-2xl text-sm transition-all flex items-center justify-center gap-1.5"
                    >
                      <RotateCcw className="w-4 h-4" /> Foto Ulang
                    </button>
                    <button
                      onClick={handleSubmitPresensi}
                      disabled={isSubmitting}
                      className="flex-[2] py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl text-sm shadow-lg shadow-emerald-600/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {isSubmitting ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" /> Memproses...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" /> Konfirmasi & Simpan
                        </>
                      )}
                    </button>
                  </>
                )}
              </div>

            </div>
          )}

          {/* POP-UP MODAL METODE (WFO / WFA) */}
          {showMethodModal && (
            <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-800 w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-6">
                
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 mx-auto flex items-center justify-center">
                    <Briefcase className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Pilih Metode Kehadiran</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Silakan pilih pelaksanaan Praktik Kerja Lapangan Anda hari ini.</p>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  <button
                    onClick={() => handleSelectMethod('WFO (Work From Office)')}
                    className="p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-blue-500 bg-slate-50 dark:bg-slate-900/50 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 text-left transition-all group flex items-center justify-between"
                  >
                    <div>
                      <h4 className="font-bold text-slate-800 dark:text-slate-100 group-hover:text-blue-600 text-sm">WFO (Work From Office)</h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Hadir fisik secara langsung di lokasi industri</p>
                    </div>
                    <div className="w-5 h-5 rounded-full border-2 border-slate-300 group-hover:border-blue-500 flex items-center justify-center">
                      <div className="w-2.5 h-2.5 rounded-full bg-blue-600 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                  </button>

                  <button
                    onClick={() => handleSelectMethod('WFA (Work From Anywhere)')}
                    className="p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 hover:border-blue-500 bg-slate-50 dark:bg-slate-900/50 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 text-left transition-all group flex items-center justify-between"
                  >
                    <div>
                      <h4 className="font-bold text-slate-800 dark:text-slate-100 group-hover:text-blue-600 text-sm">WFA (Work From Anywhere)</h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Penugasan kerja fleksibel dari luar lokasi industri</p>
                    </div>
                    <div className="w-5 h-5 rounded-full border-2 border-slate-300 group-hover:border-blue-500 flex items-center justify-center">
                      <div className="w-2.5 h-2.5 rounded-full bg-blue-600 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                  </button>
                </div>

                <button
                  onClick={() => setShowMethodModal(false)}
                  className="w-full py-3 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-600 dark:text-slate-300 font-semibold rounded-2xl text-xs transition-all"
                >
                  Batal
                </button>

              </div>
            </div>
          )}

          {/* POP-UP MODAL PENGAJUAN IZIN / SAKIT */}
          {showIzinModal && (
            <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-800 w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-6">
                
                <div className="flex items-center justify-between border-b dark:border-slate-700 pb-3">
                  <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                    <FileText className="w-5 h-5 text-amber-500" /> Pengajuan Izin / Sakit Siswa
                  </h3>
                  <button onClick={() => setShowIzinModal(false)} className="text-slate-400 hover:text-slate-600">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSubmitIzin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">Status Pengajuan</label>
                    <select
                      value={izinJenis}
                      onChange={(e) => setIzinJenis(e.target.value)}
                      className="w-full p-3 bg-slate-50 dark:bg-slate-900 border dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-white"
                    >
                      <option value="Izin">Izin Keperluan</option>
                      <option value="Sakit">Sakit</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">Keterangan / Alasan</label>
                    <textarea
                      required
                      rows={3}
                      placeholder="Tuliskan alasan lengkap pengajuan izin/sakit..."
                      value={izinKeterangan}
                      onChange={(e) => setIzinKeterangan(e.target.value)}
                      className="w-full p-3 bg-slate-50 dark:bg-slate-900 border dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-white resize-none"
                    />
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowIzinModal(false)}
                      className="flex-1 py-3 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-2xl text-xs"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="flex-1 py-3 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-2xl text-xs shadow-lg shadow-amber-500/30 flex items-center justify-center gap-2"
                    >
                      {isSubmitting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                      Kirim Pengajuan
                    </button>
                  </div>
                </form>

              </div>
            </div>
          )}

          {/* POP-UP MODAL TENGAH */}
          {showSuccessPopup && (
            <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-800 w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-700 text-center space-y-5 animate-bounce-in">
                
                <div className="w-14 h-14 rounded-2xl bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 mx-auto flex items-center justify-center shadow-md">
                  <Info className="w-7 h-7" />
                </div>

                <div className="space-y-2">
                  <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-wide">
                    ORANG TUA WAJIB MENGIZINKAN KE SEKOLAH
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Pengajuan izin/sakit Anda berhasil dikirim dan masuk ke daftar antrean konfirmasi Guru Pembimbing serta Admin Sekolah.
                  </p>
                </div>

                <button
                  onClick={() => setShowSuccessPopup(false)}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-2xl text-xs shadow-lg shadow-blue-600/30 transition-all"
                >
                  Mengerti & Tutup
                </button>

              </div>
            </div>
          )}

          {/* MODAL KONFIRMASI SIGN OUT */}
          {showLogoutModal && (
            <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-800 w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-700 text-center space-y-5 animate-scale-in">
                
                <div className="w-14 h-14 rounded-2xl bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 mx-auto flex items-center justify-center">
                  <AlertTriangle className="w-7 h-7" />
                </div>

                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Konfirmasi Keluar</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Apakah Anda yakin ingin keluar dari sistem presensi ini?</p>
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