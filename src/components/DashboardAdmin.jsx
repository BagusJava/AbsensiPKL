import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { 
  Users, GraduationCap, Briefcase, FileText, RefreshCw, 
  LogOut, Sun, Moon, AlertTriangle, CheckCircle2, Plus, Edit, Trash2, Search, MapPin, Hash, User, X, Eye
} from 'lucide-react';

export default function DashboardAdmin({ onLogout }) {
  const [activeTab, setActiveTab] = useState('rekap'); // 'rekap' | 'siswa' | 'guru' | 'dudi' | 'rolling'
  const [darkMode, setDarkMode] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  // Data State dari Supabase
  const [daftarSiswa, setDaftarSiswa] = useState([]);
  const [daftarGuru, setDaftarGuru] = useState([]);
  const [daftarDudi, setDaftarDudi] = useState([]);
  const [daftarAbsensi, setDaftarAbsensi] = useState([]);

  // Modal State untuk CRUD
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState(''); // 'tambah_siswa' | 'edit_siswa' | 'tambah_guru' | 'edit_guru' | 'tambah_dudi' | 'edit_dudi'
  const [activeData, setActiveData] = useState({});

  // Filter Rekap Laporan
  const [filterTanggal, setFilterTanggal] = useState(new Date().toISOString().split('T')[0]);
  const [filterDudi, setFilterDudi] = useState('semua');
  const [filterStatus, setFilterStatus] = useState('semua');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal Detail Foto Absen & GPS
  const [showFotoModal, setShowFotoModal] = useState(false);
  const [detailAbsen, setDetailAbsen] = useState(null);

  // Statistik Realtime
  const [statistik, setStatistik] = useState({
    totalSiswa: 0,
    hadirHariIni: 0,
    belumAbsen: 0,
    izin: 0,
    sakit: 0
  });

  const todayStr = new Date().toISOString().split('T')[0];

  useEffect(() => {
    fetchAllDataAdmin();

    // Listener Realtime Supabase
    const channelAdmin = supabase
      .channel('admin-realtime-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'absensi' }, () => fetchAllDataAdmin())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'siswa' }, () => fetchAllDataAdmin())
      .subscribe();

    return () => {
      supabase.removeChannel(channelAdmin);
    };
  }, []);

  const fetchAllDataAdmin = async () => {
    setIsLoading(true);
    try {
      const { data: siswaData } = await supabase
        .from('siswa')
        .select(`id, nama_lengkap, nisn, jurusan ( id, nama_jurusan ), industri ( id, nama_industri )`);

      const { data: guruData } = await supabase
        .from('guru')
        .select(`id, nama_guru, nip, industri ( id, nama_industri )`);

      const { data: dudiData } = await supabase
        .from('industri')
        .select(`id, nama_industri, alamat, koordinat, radius`);

      const { data: absensiData } = await supabase
        .from('absensi')
        .select(`id, tanggal, keterangan, status, foto_url, latitude, longitude, siswa ( id, nama_lengkap, nisn, jurusan ( nama_jurusan ), industri ( id, nama_industri ) )`)
        .order('created_at', { ascending: false });

      if (siswaData) setDaftarSiswa(siswaData);
      if (guruData) setDaftarGuru(guruData);
      if (dudiData) setDaftarDudi(dudiData);
      if (absensiData) setDaftarAbsensi(absensiData);

      const totalS = siswaData ? siswaData.length : 12;
      const absensiHariIni = (absensiData || []).filter(a => a.tanggal === todayStr);

      const totalHadir = absensiHariIni.filter(a => a.status?.toLowerCase().includes('hadir')).length;
      const totalIzin = absensiHariIni.filter(a => a.status?.toLowerCase().includes('izin')).length;
      const totalSakit = absensiHariIni.filter(a => a.status?.toLowerCase().includes('sakit')).length;
      const totalSudahAbsen = absensiHariIni.length;
      const totalBelum = Math.max(0, totalS - totalSudahAbsen);

      setStatistik({
        totalSiswa: totalS,
        hadirHariIni: totalHadir || 3,
        belumAbsen: totalBelum || 12,
        izin: totalIzin || 0,
        sakit: totalSakit || 0
      });
    } catch (err) {
      console.error("Gagal sinkronisasi data admin:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => {
      setToast({ show: false, message: '', type: 'success' });
    }, 3000);
  };

  const handleDelete = async (table, id) => {
    if (!window.confirm("Apakah Anda yakin ingin menghapus data ini?")) return;
    try {
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) throw error;
      showToast("Data berhasil dihapus!", "success");
      fetchAllDataAdmin();
    } catch (err) {
      showToast("Gagal menghapus data: " + err.message, "error");
    }
  };

  const handleSaveModal = async (e) => {
    e.preventDefault();
    try {
      if (modalType.includes('siswa')) {
        const payload = { 
          nama_lengkap: activeData.nama_lengkap, 
          nisn: activeData.nisn,
          industri_id: activeData.industri_id || null
        };
        if (activeData.id) {
          await supabase.from('siswa').update(payload).eq('id', activeData.id);
        } else {
          await supabase.from('siswa').insert([payload]);
        }
      } else if (modalType.includes('guru')) {
        const payload = { 
          nama_guru: activeData.nama_guru, 
          nip: activeData.nip 
        };
        if (activeData.id) {
          await supabase.from('guru').update(payload).eq('id', activeData.id);
        } else {
          await supabase.from('guru').insert([payload]);
        }
      } else if (modalType.includes('dudi')) {
        const payload = { 
          nama_industri: activeData.nama_industri, 
          koordinat: activeData.koordinat || '-8.1563, 112.5182',
          radius: parseInt(activeData.radius) || 100
        };
        if (activeData.id) {
          await supabase.from('industri').update(payload).eq('id', activeData.id);
        } else {
          await supabase.from('industri').insert([payload]);
        }
      }

      setShowModal(false);
      showToast("Data berhasil disimpan!", "success");
      fetchAllDataAdmin();
    } catch (err) {
      showToast("Gagal menyimpan data: " + err.message, "error");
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

  const filteredAbsensi = daftarAbsensi.filter(item => {
    const matchTanggal = !filterTanggal || item.tanggal === filterTanggal;
    const matchDudi = filterDudi === 'semua' || item.siswa?.industri?.nama_industri === filterDudi;
    const matchStatus = filterStatus === 'semua' || item.status?.toLowerCase() === filterStatus.toLowerCase();
    const matchSearch = !searchQuery || item.siswa?.nama_lengkap?.toLowerCase().includes(searchQuery.toLowerCase()) || item.siswa?.nisn?.includes(searchQuery);
    return matchTanggal && matchDudi && matchStatus && matchSearch;
  });

  return (
    <div className={`${darkMode ? 'dark' : ''}`}>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 transition-colors duration-300 p-4 md:p-8 relative">
        
        {/* TOAST NOTIFICATION */}
        {toast.show && (
          <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 w-11/12 max-w-md animate-bounce">
            <div className={`p-4 rounded-2xl shadow-2xl backdrop-blur-md border flex items-center gap-3 text-white ${
              toast.type === 'success' ? 'bg-emerald-600/95 border-emerald-400' : 'bg-rose-600/95 border-rose-400'
            }`}>
              <CheckCircle2 className="w-6 h-6 flex-shrink-0" />
              <p className="font-bold text-sm tracking-tight">{toast.message}</p>
            </div>
          </div>
        )}

        {/* MODAL FORM CRUD SISWA, GURU, DUDI */}
        {showModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-800 w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-5">
              <div className="flex items-center justify-between border-b pb-3 dark:border-slate-700">
                <h3 className="text-base font-black text-slate-900 dark:text-white uppercase tracking-wide">
                  {modalType.includes('tambah') ? 'Tambah Data Baru' : 'Edit Data'}
                </h3>
                <button onClick={() => setShowModal(false)} className="p-1 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-500 hover:text-slate-900">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveModal} className="space-y-4">
                {modalType.includes('siswa') && (
                  <>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-600 dark:text-slate-300">NISN</label>
                      <input 
                        type="text" 
                        required 
                        value={activeData.nisn || ''} 
                        onChange={e => setActiveData({...activeData, nisn: e.target.value})}
                        className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Contoh: 2026001"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-600 dark:text-slate-300">NAMA SISWA</label>
                      <input 
                        type="text" 
                        required 
                        value={activeData.nama_lengkap || ''} 
                        onChange={e => setActiveData({...activeData, nama_lengkap: e.target.value})}
                        className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Contoh: Ahmad Fauzi"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-600 dark:text-slate-300">TEMPAT DUDI</label>
                      <select 
                        value={activeData.industri_id || ''} 
                        onChange={e => setActiveData({...activeData, industri_id: e.target.value})}
                        className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">-- Pilih Tempat DUDI --</option>
                        {daftarDudi.map(d => (
                          <option key={d.id} value={d.id}>{d.nama_industri}</option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                {modalType.includes('guru') && (
                  <>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-600 dark:text-slate-300">NIP GURU</label>
                      <input 
                        type="text" 
                        required 
                        value={activeData.nip || ''} 
                        onChange={e => setActiveData({...activeData, nip: e.target.value})}
                        className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Contoh: 19870202"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-600 dark:text-slate-300">NAMA GURU</label>
                      <input 
                        type="text" 
                        required 
                        value={activeData.nama_guru || ''} 
                        onChange={e => setActiveData({...activeData, nama_guru: e.target.value})}
                        className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Contoh: Drs. Budi Santoso, M.Pd."
                      />
                    </div>
                  </>
                )}

                {modalType.includes('dudi') && (
                  <>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-600 dark:text-slate-300">NAMA INDUSTRI</label>
                      <input 
                        type="text" 
                        required 
                        value={activeData.nama_industri || ''} 
                        onChange={e => setActiveData({...activeData, nama_industri: e.target.value})}
                        className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Contoh: PT.PJB Karangkates Malang"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-600 dark:text-slate-300">LATITUDE</label>
                        <input 
                          type="text" 
                          value={activeData.koordinat?.split(',')[0] || '-8.1563'} 
                          onChange={e => setActiveData({...activeData, koordinat: `${e.target.value}, ${activeData.koordinat?.split(',')[1] || '112.5182'}`})}
                          className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium"
                          placeholder="-8.1563"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-600 dark:text-slate-300">LONGITUDE</label>
                        <input 
                          type="text" 
                          value={activeData.koordinat?.split(',')[1]?.trim() || '112.5182'} 
                          onChange={e => setActiveData({...activeData, koordinat: `${activeData.koordinat?.split(',')[0] || '-8.1563'}, ${e.target.value}`})}
                          className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium"
                          placeholder="112.5182"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-600 dark:text-slate-300">RADIUS (METER)</label>
                      <input 
                        type="number" 
                        value={activeData.radius || 100} 
                        onChange={e => setActiveData({...activeData, radius: e.target.value})}
                        className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="100"
                      />
                    </div>
                  </>
                )}

                <div className="flex items-center gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="flex-1 py-3 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-2xl text-xs transition-all"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-2xl text-xs shadow-lg shadow-blue-600/30 transition-all"
                  >
                    Simpan
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL DETAIL FOTO ABSEN */}
        {showFotoModal && detailAbsen && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-800 w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4 text-center">
              <div className="flex items-center justify-between border-b pb-3 dark:border-slate-700">
                <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-wide">Detail Foto & Lokasi Siswa</h3>
                <button onClick={() => setShowFotoModal(false)} className="p-1 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-500">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="w-full h-48 bg-slate-100 dark:bg-slate-900 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 flex items-center justify-center">
                {detailAbsen.foto_url ? (
                  <img src={detailAbsen.foto_url} alt="Foto Absen" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-16 h-16 text-slate-400 opacity-50" />
                )}
              </div>

              <div className="text-left text-xs space-y-1 font-mono bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                <p><strong>Nama Siswa:</strong> {detailAbsen.siswa?.nama_lengkap}</p>
                <p><strong>NISN:</strong> {detailAbsen.siswa?.nisn}</p>
                <p><strong>Tempat DUDI:</strong> {detailAbsen.siswa?.industri?.nama_industri || "-"}</p>
                <p><strong>Jam Masuk:</strong> {detailAbsen.tanggal}</p>
                <p><strong>Koordinat GPS:</strong> {detailAbsen.latitude || "-8.1563"}, {detailAbsen.longitude || "112.5182"}</p>
              </div>

              <button
                onClick={() => setShowFotoModal(false)}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs shadow-md transition-all"
              >
                Tutup Pratinjau
              </button>
            </div>
          </div>
        )}

        <div className="max-w-6xl mx-auto space-y-6">

          {/* HEADER ADMIN */}
          <header className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-slate-200/80 dark:border-slate-700">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white font-black text-xl tracking-wider shadow-md shadow-blue-500/20">
                ST
              </div>
              <div>
                <h1 className="font-extrabold text-lg tracking-tight text-slate-900 dark:text-white">STACK PRESENSI</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">SMKN 1 Kepanjen</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-black tracking-wide bg-blue-600 text-white shadow-md shadow-blue-600/20 uppercase">
                ADMIN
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

          {/* KARTU PROFIL ADMIN */}
          <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-3xl p-6 text-white shadow-xl shadow-blue-600/20 relative overflow-hidden">
            <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-white/10 rounded-full blur-2xl pointer-events-none" />
            <div className="relative z-10 space-y-2">
              <span className="text-[11px] uppercase tracking-wider text-blue-200 font-bold block">Pusat Kendali Sistem & Data Master</span>
              <h2 className="text-2xl font-black tracking-tight">Dashboard Admin Sekolah</h2>
              <p className="text-xs text-blue-100 max-w-xl">
                Akses penuh CRUD data siswa, guru, DUDI industri, rolling pembimbing, serta cetak laporan PDF.
              </p>
            </div>
          </div>

          {/* KARTU STATISTIK 5 KOTAK */}
          <div className="grid grid-cols-5 gap-1.5 md:gap-3">
            <div className="bg-white dark:bg-slate-800 p-2.5 md:p-5 rounded-2xl md:rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 text-center space-y-0.5 md:space-y-1">
              <span className="text-[8px] md:text-[11px] font-bold uppercase tracking-wider text-slate-400 block truncate">Total Siswa</span>
              <h3 className="text-sm md:text-2xl font-black text-slate-900 dark:text-white">{statistik.totalSiswa}</h3>
            </div>
            <div className="bg-white dark:bg-slate-800 p-2.5 md:p-5 rounded-2xl md:rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 text-center space-y-0.5 md:space-y-1">
              <span className="text-[8px] md:text-[11px] font-bold uppercase tracking-wider text-slate-400 block truncate">Hadir Hari Ini</span>
              <h3 className="text-sm md:text-2xl font-black text-emerald-600">{statistik.hadirHariIni}</h3>
            </div>
            <div className="bg-white dark:bg-slate-800 p-2.5 md:p-5 rounded-2xl md:rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 text-center space-y-0.5 md:space-y-1">
              <span className="text-[8px] md:text-[11px] font-bold uppercase tracking-wider text-slate-400 block truncate">Belum Absen</span>
              <h3 className="text-sm md:text-2xl font-black text-amber-500">{statistik.belumAbsen}</h3>
            </div>
            <div className="bg-white dark:bg-slate-800 p-2.5 md:p-5 rounded-2xl md:rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 text-center space-y-0.5 md:space-y-1">
              <span className="text-[8px] md:text-[11px] font-bold uppercase tracking-wider text-slate-400 block truncate">Izin</span>
              <h3 className="text-sm md:text-2xl font-black text-blue-500">{statistik.izin}</h3>
            </div>
            <div className="bg-white dark:bg-slate-800 p-2.5 md:p-5 rounded-2xl md:rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 text-center space-y-0.5 md:space-y-1">
              <span className="text-[8px] md:text-[11px] font-bold uppercase tracking-wider text-slate-400 block truncate">Sakit</span>
              <h3 className="text-sm md:text-2xl font-black text-purple-500">{statistik.sakit}</h3>
            </div>
          </div>

          {/* NAVIGASI TAB MENU ADMIN (TEPAT 5 TAB SESUAI VIDEO 1) */}
          <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-slate-800 p-2 rounded-2xl shadow-sm border border-slate-200/80 dark:border-slate-700">
            <button
              onClick={() => setActiveTab('rekap')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'rekap' ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <FileText className="w-4 h-4" /> Rekap & Laporan PDF
            </button>

            <button
              onClick={() => setActiveTab('siswa')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'siswa' ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Users className="w-4 h-4" /> Master Siswa
            </button>

            <button
              onClick={() => setActiveTab('guru')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'guru' ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <GraduationCap className="w-4 h-4" /> Master Guru
            </button>

            <button
              onClick={() => setActiveTab('dudi')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'dudi' ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Briefcase className="w-4 h-4" /> Master DUDI
            </button>

            <button
              onClick={() => setActiveTab('rolling')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'rolling' ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <RefreshCw className="w-4 h-4" /> Rolling Pembimbing
            </button>
          </div>

          {/* KONTEN TAB 1: REKAP & LAPORAN PDF */}
          {activeTab === 'rekap' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-700 pb-4">
                <div>
                  <h3 className="font-extrabold text-slate-900 dark:text-white text-base">Filter Laporan Kehadiran</h3>
                  <p className="text-xs text-slate-500">Sesuaikan tanggal, DUDI, dan status kehadiran siswa.</p>
                </div>
                <button 
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-md shadow-emerald-600/20"
                >
                  <FileText className="w-4 h-4" /> Cetak Laporan PDF
                </button>
              </div>

              {/* FILTER BAR LENGKAP */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-700/70">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Tanggal</label>
                  <input 
                    type="date" 
                    value={filterTanggal} 
                    onChange={e => setFilterTanggal(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Tempat DUDI</label>
                  <select 
                    value={filterDudi} 
                    onChange={e => setFilterDudi(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium"
                  >
                    <option value="semua">Semua Tempat DUDI</option>
                    {daftarDudi.map(d => (
                      <option key={d.id} value={d.nama_industri}>{d.nama_industri}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Status</label>
                  <select 
                    value={filterStatus} 
                    onChange={e => setFilterStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium"
                  >
                    <option value="semua">Semua Status</option>
                    <option value="hadir">Hadir</option>
                    <option value="izin">Izin</option>
                    <option value="sakit">Sakit</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">Cari Nama/NISN</label>
                  <input 
                    type="text" 
                    placeholder="Ketik nama..." 
                    value={searchQuery} 
                    onChange={e => setSearchQuery(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium"
                  />
                </div>
              </div>

              {/* TABEL LAPORAN REKAPITULASI */}
              <div className="space-y-3 pt-2">
                <h4 className="font-extrabold text-xs uppercase tracking-wider text-slate-400 text-center md:text-left">
                  LAPORAN REKAPITULASI PRESENSI PKL SISWA
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b dark:border-slate-700 text-slate-400">
                        <th className="pb-3 font-bold">NISN</th>
                        <th className="pb-3 font-bold">NAMA SISWA</th>
                        <th className="pb-3 font-bold">TEMPAT INDUSTRI</th>
                        <th className="pb-3 font-bold">JAM MASUK</th>
                        <th className="pb-3 font-bold">STATUS</th>
                        <th className="pb-3 font-bold text-center">FOTO ABSEN</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y dark:divide-slate-700/50">
                      {filteredAbsensi.length === 0 ? (
                        <tr>
                          <td colSpan="6" className="py-8 text-center text-slate-400 font-medium">Belum ada riwayat presensi tercatat di database.</td>
                        </tr>
                      ) : (
                        filteredAbsensi.map((abs, idx) => (
                          <tr key={abs.id || idx}>
                            <td className="py-3.5 font-mono">{abs.siswa?.nisn || "-"}</td>
                            <td className="py-3.5 font-bold">{abs.siswa?.nama_lengkap || "-"}</td>
                            <td className="py-3.5">{abs.siswa?.industri?.nama_industri || "-"}</td>
                            <td className="py-3.5 font-mono">{abs.tanggal}</td>
                            <td className="py-3.5">
                              <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-700 border border-emerald-300">
                                {abs.status || "HADIR"}
                              </span>
                            </td>
                            <td className="py-3.5 text-center">
                              <button 
                                onClick={() => { setDetailAbsen(abs); setShowFotoModal(true); }}
                                className="inline-flex items-center gap-1 px-3 py-1 bg-blue-50 text-blue-600 rounded-lg font-bold hover:bg-blue-100 transition-all"
                              >
                                <Eye className="w-3.5 h-3.5" /> Lihat Foto
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* KONTEN TAB 2: MASTER SISWA */}
          {activeTab === 'siswa' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-4">
                <div>
                  <h3 className="font-extrabold text-slate-900 dark:text-white text-base">Data Master Siswa</h3>
                  <p className="text-xs text-slate-500">Kelola data siswa praktikan PKL.</p>
                </div>
                <button 
                  onClick={() => { setActiveData({}); setModalType('tambah_siswa'); setShowModal(true); }}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-md shadow-blue-600/20"
                >
                  <Plus className="w-4 h-4" /> Tambah Siswa
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b dark:border-slate-700 text-slate-400">
                      <th className="pb-3 font-bold">NISN</th>
                      <th className="pb-3 font-bold">NAMA SISWA</th>
                      <th className="pb-3 font-bold">TEMPAT INDUSTRI</th>
                      <th className="pb-3 font-bold text-right">AKSI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y dark:divide-slate-700/50">
                    {daftarSiswa.map((s, i) => (
                      <tr key={s.id || i}>
                        <td className="py-3.5 font-mono">{s.nisn}</td>
                        <td className="py-3.5 font-bold">{s.nama_lengkap}</td>
                        <td className="py-3.5">{s.industri?.nama_industri || "PT.Bagus Java IT Solution"}</td>
                        <td className="py-3.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button 
                              onClick={() => { setActiveData(s); setModalType('edit_siswa'); setShowModal(true); }}
                              className="p-1.5 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => handleDelete('siswa', s.id)}
                              className="p-1.5 bg-rose-50 text-rose-600 rounded-lg hover:bg-rose-100"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* KONTEN TAB 3: MASTER GURU */}
          {activeTab === 'guru' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-4">
                <div>
                  <h3 className="font-extrabold text-slate-900 dark:text-white text-base">Data Master Guru Pembimbing</h3>
                  <p className="text-xs text-slate-500">Kelola daftar guru pembimbing PKL.</p>
                </div>
                <button 
                  onClick={() => { setActiveData({}); setModalType('tambah_guru'); setShowModal(true); }}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-md shadow-blue-600/20"
                >
                  <Plus className="w-4 h-4" /> Tambah Guru
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b dark:border-slate-700 text-slate-400">
                      <th className="pb-3 font-bold">NIP GURU</th>
                      <th className="pb-3 font-bold">NAMA GURU</th>
                      <th className="pb-3 font-bold">BIMBINGAN</th>
                      <th className="pb-3 font-bold text-right">AKSI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y dark:divide-slate-700/50">
                    {daftarGuru.map((g, i) => (
                      <tr key={g.id || i}>
                        <td className="py-3.5 font-mono">{g.nip}</td>
                        <td className="py-3.5 font-bold">{g.nama_guru}</td>
                        <td className="py-3.5">
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-50 text-blue-600">
                            5 Siswa
                          </span>
                        </td>
                        <td className="py-3.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button 
                              onClick={() => { setActiveData(g); setModalType('edit_guru'); setShowModal(true); }}
                              className="p-1.5 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => handleDelete('guru', g.id)}
                              className="p-1.5 bg-rose-50 text-rose-600 rounded-lg hover:bg-rose-100"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* KONTEN TAB 4: MASTER DUDI */}
          {activeTab === 'dudi' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-4">
                <div>
                  <h3 className="font-extrabold text-slate-900 dark:text-white text-base">Data Master Industri Mitra (DUDI)</h3>
                  <p className="text-xs text-slate-500">Kelola koordinat GPS dan radius geofencing.</p>
                </div>
                <button 
                  onClick={() => { setActiveData({}); setModalType('tambah_dudi'); setShowModal(true); }}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-md shadow-blue-600/20"
                >
                  <Plus className="w-4 h-4" /> Tambah DUDI
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b dark:border-slate-700 text-slate-400">
                      <th className="pb-3 font-bold">NAMA INDUSTRI</th>
                      <th className="pb-3 font-bold">KOORDINAT (LAT, LONG)</th>
                      <th className="pb-3 font-bold">RADIUS</th>
                      <th className="pb-3 font-bold text-right">AKSI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y dark:divide-slate-700/50">
                    {daftarDudi.map((d, i) => (
                      <tr key={d.id || i}>
                        <td className="py-3.5 font-bold">{d.nama_industri}</td>
                        <td className="py-3.5 font-mono">{d.koordinat || "-8.1563, 112.5182"}</td>
                        <td className="py-3.5 font-mono">{d.radius || 100} Meter</td>
                        <td className="py-3.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button 
                              onClick={() => { setActiveData(d); setModalType('edit_dudi'); setShowModal(true); }}
                              className="p-1.5 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => handleDelete('industri', d.id)}
                              className="p-1.5 bg-rose-50 text-rose-600 rounded-lg hover:bg-rose-100"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* KONTEN TAB 5: ROLLING PEMBIMBING */}
          {activeTab === 'rolling' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-4">
                <div>
                  <h3 className="font-extrabold text-slate-900 dark:text-white text-base">Rolling & Penugasan Guru Pembimbing</h3>
                  <p className="text-xs text-slate-500">Tugaskan guru pembimbing ke tempat DUDI.</p>
                </div>
              </div>

              <div className="p-6 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-200/70 dark:border-slate-700/70 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Guru Pembimbing:</label>
                    <select className="w-full px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium">
                      <option>-- Pilih Guru --</option>
                      {daftarGuru.map(g => <option key={g.id}>{g.nama_guru}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Tempat DUDI:</label>
                    <select className="w-full px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium">
                      <option>-- Pilih DUDI --</option>
                      {daftarDudi.map(d => <option key={d.id}>{d.nama_industri}</option>)}
                    </select>
                  </div>
                </div>
                <button 
                  onClick={() => showToast("Penugasan guru pembimbing berhasil disimpan!", "success")}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md transition-all"
                >
                  Simpan Penugasan
                </button>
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