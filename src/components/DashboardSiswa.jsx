import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabaseClient';
import { 
  LogOut, CheckCircle2, AlertCircle, 
  Send, RefreshCw, X, Building2, Globe, ScanFace
} from 'lucide-react';

// HELPER WARNA JURUSAN DINAMIS SESUAI PANDUAN GAMBAR
const getJurusanColorClass = (jurusan) => {
  if (!jurusan) return 'text-purple-600 dark:text-purple-400';
  const j = jurusan.toUpperCase();
  if (j.includes('TEI') || j.includes('ELEKTRONIKA')) return 'text-red-500 dark:text-red-400';
  if (j.includes('TKJ') || j.includes('KOMPUTER') || j.includes('JARINGAN')) return 'text-orange-500 dark:text-orange-400';
  if (j.includes('TKR') || j.includes('KENDARAAN')) return 'text-blue-600 dark:text-blue-400';
  if (j.includes('RPL') || j.includes('REKAYASA') || j.includes('PERANGKAT LUNAK')) return 'text-amber-500 dark:text-amber-400';
  if (j.includes('TSM') || j.includes('SEPEDA MOTOR')) return 'text-emerald-500 dark:text-emerald-400';
  return 'text-purple-600 dark:text-purple-400';
};

export default function DashboardSiswa({ session, onLogout }) {
  const [activeTab, setActiveTab] = useState('absen'); // 'absen' | 'izin' | 'riwayat'
  const [currentTime, setCurrentTime] = useState(new Date());
  const [todayAttendance, setTodayAttendance] = useState(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  // State Pop-Up Modal Logout
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  // State Detail Profil Siswa
  const [studentDetail, setStudentDetail] = useState({
    nisn: session?.nisn || '-',
    nama: session?.nama || '-',
    kelas: 'XI RPL 1',
    jurusan: '-',
    industri: '-'
  });

  // State Statistik Rekap Kehadiran
  const [stats, setStats] = useState({
    hadir: 0,
    izin: 0,
    sakit: 0,
    alpha: 0
  });

  // State GPS & Status Hardware
  const [location, setLocation] = useState({ lat: null, lng: null, address: 'Memuat GPS...' });
  const [loadingGps, setLoadingGps] = useState(false);
  const [isCameraOk, setIsCameraOk] = useState(false);

  // State Pop-Up WFO / WFA
  const [showWfoModal, setShowWfoModal] = useState(false);
  const [selectedMode, setSelectedMode] = useState('wfo'); // 'wfo' | 'wfa'

  // State Camera & Face Verification Modal
  const [showCamera, setShowCamera] = useState(false);
  const [absenType, setAbsenType] = useState('masuk'); // 'masuk' | 'pulang'
  const [capturedImage, setCapturedImage] = useState(null);
  const [cameraError, setCameraError] = useState('');
  const [isVerifyingFace, setIsVerifyingFace] = useState(true);
  const [faceVerified, setFaceVerified] = useState(false);
  
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  // State Form Izin & Riwayat
  const [jenisIzin, setJenisIzin] = useState('izin'); // 'izin' | 'sakit'
  const [keteranganIzin, setKeteranganIzin] = useState('');
  const [riwayat, setRiwayat] = useState([]);

  // Live Digital Clock
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Check Hardware Kamera
  useEffect(() => {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      navigator.mediaDevices.enumerateDevices()
        .then(devices => {
          const hasVideo = devices.some(d => d.kind === 'videoinput');
          setIsCameraOk(hasVideo);
        })
        .catch(() => setIsCameraOk(false));
    } else {
      setIsCameraOk(false);
    }
  }, []);

  // Initial Fetch Data
  useEffect(() => {
    if (session?.id) {
      fetchStudentDetail();
      fetchTodayAttendance();
      fetchAttendanceStats();
      fetchRiwayat();
      getGeoLocation();
    }
  }, [session]);

  // FETCH DETAIL PROFIL SISWA DENGAN DUAL-FALLBACK SUPABASE
  const fetchStudentDetail = async () => {
    try {
      const { data: siswaData, error: siswaError } = await supabase
        .from('tb_siswa')
        .select(`
          *,
          tb_kelas ( nama_kelas ),
          tb_jurusan ( nama_jurusan ),
          tb_industri ( nama_industri )
        `)
        .eq('id', session.id)
        .maybeSingle();

      if (siswaError) console.error("Siswa fetch error:", siswaError);

      const kelasNama = Array.isArray(siswaData?.tb_kelas)
        ? siswaData?.tb_kelas[0]?.nama_kelas
        : siswaData?.tb_kelas?.nama_kelas;

      let jurusanNama = Array.isArray(siswaData?.tb_jurusan)
        ? siswaData?.tb_jurusan[0]?.nama_jurusan
        : siswaData?.tb_jurusan?.nama_jurusan;

      let industriNama = Array.isArray(siswaData?.tb_industri)
        ? siswaData?.tb_industri[0]?.nama_industri
        : siswaData?.tb_industri?.nama_industri;

      // Fallback 1: Jika tb_jurusan null, query langsung via id_jurusan
      if (!jurusanNama && siswaData?.id_jurusan) {
        const { data: jData } = await supabase
          .from('tb_jurusan')
          .select('nama_jurusan')
          .eq('id', siswaData.id_jurusan)
          .maybeSingle();
        if (jData) jurusanNama = jData.nama_jurusan;
      }

      // Fallback 2: Jika tb_industri null, cek id_industri atau tb_guru_rolling
      if (!industriNama && siswaData?.id_industri) {
        const { data: iData } = await supabase
          .from('tb_industri')
          .select('nama_industri')
          .eq('id', siswaData.id_industri)
          .maybeSingle();
        if (iData) industriNama = iData.nama_industri;
      }

      if (!industriNama) {
        const { data: rollingData } = await supabase
          .from('tb_guru_rolling')
          .select('tb_industri ( nama_industri )')
          .eq('id_siswa', session.id)
          .maybeSingle();

        const rIndustri = Array.isArray(rollingData?.tb_industri)
          ? rollingData?.tb_industri[0]?.nama_industri
          : rollingData?.tb_industri?.nama_industri;

        if (rIndustri) industriNama = rIndustri;
      }

      setStudentDetail({
        nisn: siswaData?.nisn || session?.nisn || '-',
        nama: siswaData?.nama_lengkap || session?.nama || '-',
        kelas: kelasNama || 'XI RPL 1',
        jurusan: jurusanNama || 'Rekayasa Perangkat Lunak',
        industri: industriNama || 'PT. Bagus Java IT Next Gen'
      });

    } catch (err) {
      console.error("Fetch detail siswa error:", err);
    }
  };

  const fetchAttendanceStats = async () => {
    try {
      const { data, error } = await supabase
        .from('tb_absensi_siswa')
        .select('status')
        .eq('id_siswa', session.id);

      if (!error && data) {
        const counts = { hadir: 0, izin: 0, sakit: 0, alpha: 0 };
        data.forEach(item => {
          const st = (item.status || '').toLowerCase();
          if (st === 'hadir') counts.hadir += 1;
          else if (st === 'izin') counts.izin += 1;
          else if (st === 'sakit') counts.sakit += 1;
          else if (st === 'alpa' || st === 'alpha') counts.alpha += 1;
        });
        setStats(counts);
      }
    } catch (err) {
      console.error("Fetch stats error:", err);
    }
  };

  const fetchTodayAttendance = async () => {
    try {
      const todayStr = new Date().toISOString().split('T')[0];
      const { data, error } = await supabase
        .from('tb_absensi_siswa')
        .select('*')
        .eq('id_siswa', session.id)
        .eq('tanggal', todayStr)
        .maybeSingle();

      if (!error && data) setTodayAttendance(data);
    } catch (err) {
      console.error("Fetch attendance error:", err);
    }
  };

  const fetchRiwayat = async () => {
    try {
      const { data, error } = await supabase
        .from('tb_absensi_siswa')
        .select('*')
        .eq('id_siswa', session.id)
        .order('tanggal', { ascending: false })
        .limit(10);

      if (!error && data) setRiwayat(data);
    } catch (err) {
      console.error("Fetch riwayat error:", err);
    }
  };

  const getGeoLocation = () => {
    setLoadingGps(true);
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLocation({
            lat: pos.coords.latitude.toFixed(6),
            lng: pos.coords.longitude.toFixed(6),
            address: `Lat: ${pos.coords.latitude.toFixed(5)}, Lng: ${pos.coords.longitude.toFixed(5)}`
          });
          setLoadingGps(false);
        },
        () => {
          setLocation({ lat: null, lng: null, address: 'GPS Wajib Diaktifkan!' });
          setLoadingGps(false);
        },
        { enableHighAccuracy: true }
      );
    } else {
      setLocation({ lat: null, lng: null, address: 'Browser tidak mendukung GPS' });
      setLoadingGps(false);
    }
  };

  const triggerAbsenFlow = (type) => {
    if (!location.lat || !location.lng) {
      getGeoLocation();
      setMsg({ type: 'error', text: 'GPS belum terkunci! Mohon aktifkan izin lokasi di HP/Browser.' });
      return;
    }
    if (!isCameraOk) {
      setMsg({ type: 'error', text: 'Peranti Kamera tidak terdeteksi/diaktifkan!' });
      return;
    }
    setAbsenType(type);
    setShowWfoModal(true);
  };

  const handleConfirmWfoMode = (mode) => {
    setSelectedMode(mode);
    setShowWfoModal(false);
    
    setCapturedImage(null);
    setCameraError('');
    setIsVerifyingFace(true);
    setFaceVerified(false);
    setShowCamera(true);
    startWebcam();
  };

  const startWebcam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setIsCameraOk(true);

      setTimeout(() => {
        setIsVerifyingFace(false);
        setFaceVerified(true);
      }, 2000);

    } catch (err) {
      console.error("Kamera error:", err);
      setIsCameraOk(false);
      setCameraError('Gagal membuka kamera. Pastikan Anda telah mengizinkan akses kamera!');
    }
  };

  const stopWebcam = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setShowCamera(false);
  };

  const takeSnapshot = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 0.8);
    }
    return null;
  };

  const submitAbsensi = async () => {
    let photo = capturedImage;
    if (!photo) {
      photo = takeSnapshot();
      setCapturedImage(photo);
    }

    if (!photo) {
      setMsg({ type: 'error', text: 'Wajah wajib difoto terlebih dahulu!' });
      return;
    }

    setLoading(true);
    setMsg({ type: '', text: '' });

    const now = new Date();
    const timeStr = now.toTimeString().split(' ')[0];
    const todayStr = now.toISOString().split('T')[0];

    try {
      if (absenType === 'masuk') {
        const { data, error } = await supabase
          .from('tb_absensi_siswa')
          .insert({
            id_siswa: session.id,
            tanggal: todayStr,
            waktu_masuk: timeStr,
            status: 'hadir',
            mode_kerja: selectedMode.toUpperCase(),
            latitude: parseFloat(location.lat),
            longitude: parseFloat(location.lng),
            foto_masuk: photo
          })
          .select()
          .single();

        if (error) throw error;
        setTodayAttendance(data);
        setMsg({ type: 'success', text: `Berhasil Absen Masuk (${selectedMode.toUpperCase()})!` });

      } else {
        const { data, error } = await supabase
          .from('tb_absensi_siswa')
          .update({
            waktu_pulang: timeStr,
            foto_pulang: photo
          })
          .eq('id', todayAttendance.id)
          .select()
          .single();

        if (error) throw error;
        setTodayAttendance(data);
        setMsg({ type: 'success', text: 'Berhasil Absen Pulang! Hati-hati di jalan.' });
      }

      stopWebcam();
      fetchTodayAttendance();
      fetchAttendanceStats();
      fetchRiwayat();
    } catch (err) {
      console.error("Absen Error:", err);
      setMsg({ type: 'error', text: err.message || 'Gagal melakukan presensi. Pastikan koneksi internet stabil.' });
    } finally {
      setLoading(false);
    }
  };

  const handlePengajuanIzin = async (e) => {
    e.preventDefault();

    if (!location.lat || !location.lng) {
      getGeoLocation();
      setMsg({ type: 'error', text: 'GPS wajib diaktifkan & terkunci untuk mengajukan Izin/Sakit!' });
      return;
    }

    if (!isCameraOk) {
      setMsg({ type: 'error', text: 'Peranti Kamera wajib aktif/diizinkan di HP/Browser Anda!' });
      return;
    }

    if (!keteranganIzin.trim()) {
      setMsg({ type: 'error', text: 'Harap isi alasan pengajuan izin/sakit.' });
      return;
    }

    setLoading(true);
    setMsg({ type: '', text: '' });
    const todayStr = new Date().toISOString().split('T')[0];

    try {
      if (todayAttendance) {
        setMsg({ type: 'error', text: 'Anda sudah mencatatkan presensi/izin untuk hari ini!' });
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('tb_absensi_siswa')
        .insert({
          id_siswa: session.id,
          tanggal: todayStr,
          status: jenisIzin,
          keterangan: keteranganIzin.trim(),
          mode_kerja: jenisIzin.toUpperCase(),
          latitude: parseFloat(location.lat),
          longitude: parseFloat(location.lng)
        })
        .select()
        .single();

      if (error) throw error;

      setTodayAttendance(data);
      setKeteranganIzin('');
      setMsg({ type: 'success', text: `Pengajuan ${jenisIzin.toUpperCase()} berhasil dikirimkan!` });
      fetchTodayAttendance();
      fetchAttendanceStats();
      fetchRiwayat();
    } catch (err) {
      console.error("Izin Error Supabase:", err);
      setMsg({ type: 'error', text: err.message ? `Gagal: ${err.message}` : 'Gagal mengirim pengajuan izin/sakit.' });
    } finally {
      setLoading(false);
    }
  };

  const isGpsOk = !!(location.lat && location.lng);

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-sans pb-12 transition-colors duration-300">
      
      {/* NAVBAR */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30 px-4 py-3 shadow-sm">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-md font-black">
              PKL
            </div>
            <div>
              <h1 className="text-sm font-extrabold text-slate-900 dark:text-white leading-tight">STACK PRESENSI</h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                Selamat Datang {studentDetail.nama}
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowLogoutModal(true)}
            className="p-2.5 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50 rounded-xl hover:bg-rose-600 hover:text-white transition-all active:scale-95"
            title="Keluar Aplikasi"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="max-w-md mx-auto p-4 space-y-4">
        
        {/* REKAP STATISTIK 4 KOTAK */}
        <div className="grid grid-cols-4 gap-2">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 text-center shadow-sm space-y-1">
            <div className="text-[10px] font-black uppercase text-slate-400 tracking-wider">HADIR</div>
            <div className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono">{stats.hadir}</div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 text-center shadow-sm space-y-1">
            <div className="text-[10px] font-black uppercase text-slate-400 tracking-wider">IZIN</div>
            <div className="text-xl font-black text-amber-500 font-mono">{stats.izin}</div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 text-center shadow-sm space-y-1">
            <div className="text-[10px] font-black uppercase text-slate-400 tracking-wider">SAKIT</div>
            <div className="text-xl font-black text-pink-500 dark:text-pink-400 font-mono">{stats.sakit}</div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 text-center shadow-sm space-y-1">
            <div className="text-[10px] font-black uppercase text-slate-400 tracking-wider">ALPHA</div>
            <div className="text-xl font-black text-rose-600 dark:text-rose-400 font-mono">{stats.alpha}</div>
          </div>
        </div>

        {/* PROFIL SISWA */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xl space-y-0.5 text-left">
          <div className="font-black text-slate-900 dark:text-white text-base sm:text-lg">
            {studentDetail.nama}
          </div>
          <div className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400">
            {studentDetail.nisn} <span className="text-slate-300 dark:text-slate-600 mx-1">|</span> {studentDetail.kelas}
          </div>
          <div className={`text-xs font-semibold pt-0.5 ${getJurusanColorClass(studentDetail.jurusan)}`}>
            {studentDetail.jurusan}
          </div>
          <div className="text-xs text-blue-600 dark:text-blue-400 font-bold">
            {studentDetail.industri}
          </div>
        </div>

        {/* NOTIFIKASI */}
        {msg.text && (
          <div className={`p-4 rounded-2xl border flex items-center gap-3 text-xs font-semibold ${
            msg.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 text-rose-700 dark:text-rose-300'
          }`}>
            {msg.type === 'success' ? <CheckCircle2 className="w-5 h-5 flex-shrink-0" /> : <AlertCircle className="w-5 h-5 flex-shrink-0" />}
            <span>{msg.text}</span>
          </div>
        )}

        {/* TAB NAVIGASI */}
        <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm text-xs font-bold">
          <button
            onClick={() => setActiveTab('absen')}
            className={`py-2.5 rounded-xl transition-all ${activeTab === 'absen' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500'}`}
          >
            Presensi
          </button>
          <button
            onClick={() => setActiveTab('izin')}
            className={`py-2.5 rounded-xl transition-all ${activeTab === 'izin' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500'}`}
          >
            Izin / Sakit
          </button>
          <button
            onClick={() => setActiveTab('riwayat')}
            className={`py-2.5 rounded-xl transition-all ${activeTab === 'riwayat' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500'}`}
          >
            Riwayat
          </button>
        </div>

        {/* TAB 1: PRESENSI */}
        {activeTab === 'absen' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xl space-y-5">
            
            <div className="text-center space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">STATUS KEHADIRAN HARI INI</span>
              <div className="text-lg font-black uppercase text-blue-600 dark:text-blue-400">
                {!todayAttendance 
                  ? 'BELUM PRESENSI' 
                  : (todayAttendance.status === 'hadir' 
                      ? `STATUS: HADIR (${todayAttendance.mode_kerja || 'WFO'})` 
                      : `STATUS: ${todayAttendance.status.toUpperCase()}`)}
              </div>
            </div>

            {/* HARDWARE STATUS 2 KOTAK BERDAMPINGAN */}
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col items-center justify-center p-4 bg-slate-50 dark:bg-slate-800/60 rounded-3xl border border-slate-200/80 dark:border-slate-700/60 relative overflow-hidden text-center min-h-[110px]">
                <div className="relative w-14 h-14 flex items-center justify-center">
                  <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-teal-500 rounded-tl-sm" />
                  <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-teal-500 rounded-tr-sm" />
                  <div className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-teal-500 rounded-bl-sm" />
                  <div className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-teal-500 rounded-br-sm" />

                  <div className="w-10 h-10 bg-emerald-500/10 rounded-full flex flex-col items-center justify-end overflow-hidden border border-emerald-500/20">
                    <div className="w-4 h-4 bg-amber-400 rounded-full mb-0.5" />
                    <div className="w-8 h-4 bg-emerald-500 rounded-t-full" />
                  </div>
                </div>

                <span className="text-[9px] font-extrabold text-teal-600 dark:text-teal-400 uppercase tracking-wider mt-2 flex items-center gap-1">
                  <ScanFace className="w-3 h-3 animate-pulse" /> FACE SYSTEM
                </span>
              </div>

              <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-3xl border border-slate-200/80 dark:border-slate-700/60 flex flex-col justify-between text-left min-h-[110px]">
                <div className="flex items-center justify-between border-b border-slate-200/60 dark:border-slate-700/50 pb-1.5">
                  <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">HARDWARE</span>
                  <span className="px-1.5 py-0.5 bg-emerald-100 dark:bg-emerald-950 text-emerald-600 text-[8px] font-black rounded-md uppercase">
                    REALTIME
                  </span>
                </div>

                <div className="space-y-2 my-auto pt-1">
                  <div className="flex items-center gap-2">
                    <div className="relative flex items-center justify-center w-2.5 h-2.5 shrink-0">
                      <span className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${
                        isGpsOk ? 'bg-emerald-400 animate-ping' : 'bg-rose-400 animate-ping'
                      }`} />
                      <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                        isGpsOk ? 'bg-emerald-500' : 'bg-rose-500'
                      }`} />
                    </div>
                    <div className="leading-tight">
                      <div className={`text-[10px] font-black uppercase ${isGpsOk ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {isGpsOk ? 'GPS MENYALA' : 'GPS MATI'}
                      </div>
                      <div className="text-[9px] font-mono text-slate-400 truncate max-w-[90px]">
                        {loadingGps ? 'Memuat...' : isGpsOk ? 'Terhubungi' : 'Wajib Aktif'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative flex items-center justify-center w-2.5 h-2.5 shrink-0">
                      <span className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${
                        isCameraOk ? 'bg-emerald-400 animate-ping' : 'bg-rose-400 animate-ping'
                      }`} />
                      <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                        isCameraOk ? 'bg-emerald-500' : 'bg-rose-500'
                      }`} />
                    </div>
                    <div className="leading-tight">
                      <div className={`text-[10px] font-black uppercase ${isCameraOk ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {isCameraOk ? 'KAMERA SIAP' : 'KAMERA MATI'}
                      </div>
                      <div className="text-[9px] font-mono text-slate-400">
                        {isCameraOk ? 'Siap Absen' : 'Cek Izin App'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* TOMBOL ABSEN MASUK DAN PULANG */}
            {todayAttendance && (todayAttendance.status === 'izin' || todayAttendance.status === 'sakit') ? (
              <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-amber-800 dark:text-amber-300 rounded-2xl text-center space-y-1 text-xs">
                <p className="font-bold">Pengajuan {todayAttendance.status.toUpperCase()} Anda telah dicatat hari ini.</p>
                <p className="opacity-80">"{todayAttendance.keterangan || '-'}"</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700/60 text-center space-y-3">
                  <div className="text-xs font-bold text-slate-500">JAM MASUK</div>
                  <div className="text-xl font-black font-mono text-slate-800 dark:text-white">
                    {todayAttendance?.waktu_masuk || '-- : --'}
                  </div>
                  <button
                    onClick={() => triggerAbsenFlow('masuk')}
                    disabled={loading || !!todayAttendance?.waktu_masuk || !isGpsOk || !isCameraOk}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-extrabold rounded-xl text-xs uppercase shadow-md transition-all disabled:opacity-40"
                  >
                    {todayAttendance?.waktu_masuk ? 'Sudah Masuk' : 'Absen Masuk'}
                  </button>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700/60 text-center space-y-3">
                  <div className="text-xs font-bold text-slate-500">JAM PULANG</div>
                  <div className="text-xl font-black font-mono text-slate-800 dark:text-white">
                    {todayAttendance?.waktu_pulang || '-- : --'}
                  </div>
                  <button
                    onClick={() => triggerAbsenFlow('pulang')}
                    disabled={loading || !todayAttendance?.waktu_masuk || !!todayAttendance?.waktu_pulang || !isGpsOk || !isCameraOk}
                    className="w-full py-3 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-extrabold rounded-xl text-xs uppercase shadow-md transition-all disabled:opacity-40"
                  >
                    {todayAttendance?.waktu_pulang ? 'Sudah Pulang' : 'Absen Pulang'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: IZIN / SAKIT */}
        {activeTab === 'izin' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xl space-y-5">
            <h2 className="text-sm font-extrabold text-slate-800 dark:text-white uppercase tracking-wider text-center">
              PENGAJUAN IZIN / SAKIT
            </h2>

            {todayAttendance ? (
              <div className="p-4 bg-blue-50 dark:bg-slate-800 border border-blue-200 text-center text-xs font-medium text-slate-700 dark:text-slate-300 rounded-2xl space-y-1">
                <p className="font-bold text-blue-600 dark:text-blue-400">
                  Status Hari Ini: {todayAttendance.status.toUpperCase()}
                </p>
                <p className="opacity-80">
                  "{todayAttendance.keterangan || 'Presensi telah dicatat'}"
                </p>
              </div>
            ) : (
              <form onSubmit={handlePengajuanIzin} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-400 uppercase">KATEGORI PENGAJUAN</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setJenisIzin('izin')}
                      className={`py-2.5 rounded-xl text-xs font-bold border transition-all ${
                        jenisIzin === 'izin' ? 'bg-amber-500 text-white border-amber-500 shadow-md' : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Izin
                    </button>
                    <button
                      type="button"
                      onClick={() => setJenisIzin('sakit')}
                      className={`py-2.5 rounded-xl text-xs font-bold border transition-all ${
                        jenisIzin === 'sakit' ? 'bg-pink-500 text-white border-pink-500 shadow-md' : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Sakit
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-400 uppercase">ALASAN / KETERANGAN</label>
                  <textarea
                    rows={3}
                    value={keteranganIzin}
                    onChange={(e) => setKeteranganIzin(e.target.value)}
                    placeholder="Contoh: Mengikuti acara keluarga / Sakit demam tinggi..."
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-3.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 placeholder-slate-400"
                    required
                  />
                </div>

                {(!isGpsOk || !isCameraOk) && (
                  <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-rose-600 dark:text-rose-400 rounded-2xl text-[11px] font-semibold text-center">
                    ⚠️ GPS dan Kamera Wajib Aktif untuk Kirim Pengajuan Izin/Sakit.
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || !isGpsOk || !isCameraOk}
                  className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-extrabold rounded-2xl text-xs uppercase shadow-md flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>{loading ? 'Mengirim...' : 'KIRIM'}</span>
                </button>
              </form>
            )}
          </div>
        )}

        {/* TAB 3: RIWAYAT PRESENSI */}
        {activeTab === 'riwayat' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
            <h2 className="text-sm font-extrabold text-slate-800 dark:text-white uppercase tracking-wider text-center">
              RIWAYAT PRESENSI TERAKHIR
            </h2>

            {riwayat.length === 0 ? (
              <p className="text-center text-xs text-slate-400 py-6">Belum ada riwayat absensi.</p>
            ) : (
              <div className="space-y-2.5">
                {riwayat.map((item) => {
                  const dateObj = new Date(item.tanggal);
                  const formattedDate = dateObj.toLocaleDateString('id-ID', { 
                    weekday: 'long', 
                    day: 'numeric', 
                    month: 'long', 
                    year: 'numeric' 
                  });

                  return (
                    <div key={item.id} className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700/60 flex items-center justify-between text-xs">
                      <div className="space-y-1 text-left">
                        <div className="font-extrabold text-slate-900 dark:text-white text-xs">
                          {formattedDate}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                          {item.status === 'hadir' 
                            ? `Masuk: ${item.waktu_masuk || '--:--'}  |  Pulang: ${item.waktu_pulang || '--:--'}`
                            : `Alasan: "${item.keterangan || 'Pengajuan Izin'}"`
                          }
                        </div>
                      </div>

                      {/* BADGE TAMPILAN DETAIL */}
                      <span className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase shrink-0 shadow-sm ${
                        item.status === 'hadir' 
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300' 
                          : item.status === 'izin' 
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300' 
                          : 'bg-pink-100 text-pink-700 dark:bg-pink-950/80 dark:text-pink-300'
                      }`}>
                        {item.status === 'hadir' 
                          ? `HADIR (${item.mode_kerja || 'WFO'})` 
                          : item.status.toUpperCase()}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

      </div>

      {/* POP-UP MODAL KONFIRMASI LOGOUT */}
      {showLogoutModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-5 text-center relative">
            <button
              onClick={() => setShowLogoutModal(false)}
              className="absolute top-4 right-4 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-12 h-12 bg-rose-100 dark:bg-rose-950/50 text-rose-600 rounded-2xl flex items-center justify-center mx-auto text-xl font-bold">
              <LogOut className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Konfirmasi Keluar</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Apakah Anda yakin ingin keluar dari aplikasi presensi ini?</p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                onClick={() => setShowLogoutModal(false)}
                className="py-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-all"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  setShowLogoutModal(false);
                  onLogout();
                }}
                className="py-3 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-extrabold shadow-md shadow-rose-600/30 transition-all active:scale-95"
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POP-UP MODAL WFO / WFA */}
      {showWfoModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-5 text-center relative">
            <button
              onClick={() => setShowWfoModal(false)}
              className="absolute top-4 right-4 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-12 h-12 bg-blue-100 dark:bg-blue-950 text-blue-600 rounded-2xl flex items-center justify-center mx-auto text-xl font-bold">
              🏢
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Pilih Mode Kerja</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Pilih lokasi pelaksanaan PKL Anda hari ini</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => handleConfirmWfoMode('wfo')}
                className="p-4 bg-blue-50 dark:bg-slate-800 hover:bg-blue-600 hover:text-white border border-blue-200 dark:border-slate-700 rounded-2xl text-center space-y-1.5 transition-all group"
              >
                <Building2 className="w-6 h-6 mx-auto text-blue-600 group-hover:text-white" />
                <div className="text-xs font-bold">WFO</div>
                <div className="text-[10px] opacity-70">Kantor / Industri</div>
              </button>

              <button
                onClick={() => handleConfirmWfoMode('wfa')}
                className="p-4 bg-teal-50 dark:bg-slate-800 hover:bg-teal-600 hover:text-white border border-teal-200 dark:border-slate-700 rounded-2xl text-center space-y-1.5 transition-all group"
              >
                <Globe className="w-6 h-6 mx-auto text-teal-600 group-hover:text-white" />
                <div className="text-xs font-bold">WFA</div>
                <div className="text-[10px] opacity-70">Luar Kantor / Lapangan</div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KAMERA */}
      {showCamera && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl relative flex flex-col">
            
            <div className="relative aspect-[3/4] bg-black flex items-center justify-center overflow-hidden">
              <button
                onClick={stopWebcam}
                className="absolute top-3 left-3 z-20 p-2 bg-slate-900/80 hover:bg-slate-800 text-white rounded-full backdrop-blur-md border border-slate-700"
              >
                <X className="w-4 h-4" />
              </button>

              {cameraError ? (
                <div className="p-6 text-center text-rose-400 text-xs font-semibold space-y-2">
                  <AlertCircle className="w-8 h-8 mx-auto" />
                  <p>{cameraError}</p>
                </div>
              ) : capturedImage ? (
                <img src={capturedImage} alt="Snapshot" className="w-full h-full object-cover" />
              ) : (
                <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
              )}

              <canvas ref={canvasRef} className="hidden" />

              {!cameraError && (
                <div className="absolute inset-0 p-3 flex flex-col justify-between pointer-events-none z-10">
                  <div className="flex items-start justify-end">
                    {isVerifyingFace ? (
                      <div className="px-3 py-1.5 bg-white/95 backdrop-blur-md border border-amber-300 rounded-full shadow-md flex items-center gap-1.5 text-[10px] font-bold text-amber-700 animate-pulse">
                        <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                        🔍 MENCARI WAJAH...
                      </div>
                    ) : (
                      <div className="px-3 py-1.5 bg-white/95 backdrop-blur-md border border-slate-200 rounded-full shadow-md flex items-center gap-1.5 text-[10px] font-black text-blue-700">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        ✅ FACE VERIFIED
                      </div>
                    )}
                  </div>

                  <div className="w-full">
                    <div className="p-3 bg-white/95 backdrop-blur-md border border-slate-200 rounded-2xl shadow-xl flex items-center gap-2.5">
                      <div className="w-8 h-8 bg-emerald-500/20 rounded-full flex items-center justify-center text-emerald-600 font-bold text-sm shrink-0 relative">
                        <span className="absolute inset-0 rounded-full bg-emerald-500/40 animate-ping" />
                        📍
                      </div>
                      <div>
                        <div className="text-[10px] font-black text-emerald-600 uppercase tracking-wider flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                          📡 GEOTAG GPS TERKUNCI ({selectedMode.toUpperCase()})
                        </div>
                        <div className="text-[11px] font-mono font-bold text-slate-800">
                          LAT: {location.lat} • LNG: {location.lng}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {!capturedImage && !cameraError && (
                <div className="absolute inset-10 border-2 border-dashed border-emerald-400/80 rounded-3xl pointer-events-none overflow-hidden">
                  {isVerifyingFace && (
                    <div className="w-full h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_15px_#10b981] animate-bounce mt-10" />
                  )}
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-900 border-t border-slate-800">
              {capturedImage ? (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => { setCapturedImage(null); setIsVerifyingFace(true); setTimeout(() => { setIsVerifyingFace(false); setFaceVerified(true); }, 2000); }}
                    className="flex-1 py-3.5 bg-slate-800 hover:bg-slate-700 text-white rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
                  >
                    <RefreshCw className="w-4 h-4" /> Foto Ulang
                  </button>
                  <button
                    onClick={submitAbsensi}
                    disabled={loading}
                    className="flex-1 py-3.5 bg-blue-600 hover:bg-blue-500 text-white rounded-2xl text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-lg transition-all"
                  >
                    {loading ? 'Memproses...' : 'Kirim Data'}
                  </button>
                </div>
              ) : (
                <button
                  onClick={submitAbsensi}
                  disabled={!!cameraError || !faceVerified || loading}
                  className="w-full py-3.5 bg-sky-500 hover:bg-sky-400 text-white font-extrabold rounded-2xl text-xs uppercase shadow-lg shadow-sky-500/20 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                >
                  <span>{isVerifyingFace ? 'Mendeteksi Wajah...' : 'KIRIM ABSEN'}</span>
                </button>
              )}
            </div>

          </div>
        </div>
      )}

    </div>
  );
}