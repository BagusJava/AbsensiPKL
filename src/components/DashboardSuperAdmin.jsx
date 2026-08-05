import React, { useState, useRef, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { getSystemConfig, saveSystemConfig, validatePhotoViewAccess } from '../utils/attendanceHelper';
import { 
  Users, CheckCircle2, AlertTriangle, Clock, 
  Sun, Moon, LogOut, ShieldCheck, 
  Plus, Edit3, Trash2, Search, Filter, 
  Building2, UserCheck, Shield, Eye, FileText, Shuffle, FileDown,
  FileSpreadsheet, Activity, ToggleLeft, ToggleRight, Save, X, MapPin, Camera
} from 'lucide-react';

export default function DashboardSuperAdmin({ onLogout }) {
  const [activeTab, setActiveTab] = useState('rekap'); // 'rekap' | 'siswa' | 'guru' | 'admin' | 'industri' | 'rolling' | 'sistem'
  const [darkMode, setDarkMode] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  
  // State Sistem & Konfigurasi Jam
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [systemConfig, setSystemConfig] = useState(getSystemConfig());

  // Listener sinkronisasi config real-time
  useEffect(() => {
    const handleConfigChange = () => {
      setSystemConfig(getSystemConfig());
    };
    window.addEventListener('systemConfigChanged', handleConfigChange);
    return () => window.removeEventListener('systemConfigChanged', handleConfigChange);
  }, []);

  // State Modal Detail Foto & CRUD
  const [showFotoModal, setShowFotoModal] = useState(false);
  const [selectedAbsenDetail, setSelectedAbsenDetail] = useState(null);
  const [showCrudModal, setShowCrudModal] = useState(false);
  const [crudType, setCrudType] = useState('');
  const [crudMode, setCrudMode] = useState('tambah');
  const [formData, setFormData] = useState({});

  // State Import Excel
  const [showImportModal, setShowImportModal] = useState(false);
  const [importTarget, setImportTarget] = useState('');
  const [importedFile, setImportedFile] = useState(null);
  const fileInputRef = useRef(null);

  // Filter & Pencarian Rekap
  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterIndustri, setFilterIndustri] = useState('Semua');
  const [filterStatus, setFilterStatus] = useState('Semua');

  // State Rolling Pembimbing
  const [selectedRollingGuru, setSelectedRollingGuru] = useState('');
  const [selectedRollingIndustri, setSelectedRollingIndustri] = useState('');

  // Toast Notifikasi
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  // Data Master State
  const [dataSiswa, setDataSiswa] = useState([
    { id: 1, nisn: "2026001", nama: "Ahmad Fauzi", industri: "PT PJB Karangkates Malang", username: "2026001", status: "Aktif" },
    { id: 2, nisn: "2026002", nama: "Joko Anwar", industri: "Golden Tulip Hotel Batu", username: "2026002", status: "Aktif" },
    { id: 3, nisn: "2026003", nama: "Bagus Siswa Teladan", industri: "PT PJB Karangkates Malang", username: "2026003", status: "Aktif" },
    { id: 4, nisn: "0068291029", nama: "Ahmad Rayhan Pratama", industri: "CV Karya Mandiri Kepanjen", username: "0068291029", status: "Aktif" },
  ]);

  const [dataGuru, setDataGuru] = useState([
    { id: 1, nip: "19780512 200501 1 008", nama: "Drs. Budi Santoso, M.Pd.", totalBimbingan: 5, status: "Aktif" },
    { id: 2, nip: "19820315 200804 2 003", nama: "Siti Rahmawati, S.Kom.", totalBimbingan: 4, status: "Aktif" },
  ]);

  const [dataAdmin, setDataAdmin] = useState([
    { id: 1, nip: "ADMIN001", nama: "Bagus Administrator", jabatan: "Admin Kurikulum PKL", status: "Aktif" },
    { id: 2, nip: "ADMIN002", nama: "Operator PPLG", jabatan: "Operator Sistem", status: "Aktif" },
  ]);

  const [dataIndustri, setDataIndustri] = useState([
    { id: 1, nama: "PT PJB Karangkates Malang", lat: -8.1563, lng: 112.5182, radius: 100, pembimbing: "Drs. Budi Santoso, M.Pd." },
    { id: 2, nama: "CV Karya Mandiri Kepanjen", lat: -8.1321, lng: 112.5711, radius: 150, pembimbing: "Siti Rahmawati, S.Kom." },
    { id: 3, nama: "Golden Tulip Hotel Batu", lat: -7.8821, lng: 112.5311, radius: 200, pembimbing: "Drs. Budi Santoso, M.Pd." },
  ]);

  const [rekapPresensi, setRekapPresensi] = useState([
    { nisn: "2026001", nama: "Ahmad Fauzi", industri: "PT PJB Karangkates Malang", status: "HADIR", masuk: "06:55 WIB", foto: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500", lat: -8.1563, lng: 112.5182 },
    { nisn: "2026002", nama: "Joko Anwar", industri: "Golden Tulip Hotel Batu", status: "HADIR", masuk: "07:10 WIB", foto: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=500", lat: -7.8821, lng: 112.5311 },
    { nisn: "0068291029", nama: "Ahmad Rayhan Pratama", industri: "CV Karya Mandiri Kepanjen", status: "HADIR", masuk: "06:48 WIB", foto: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=500", lat: -8.1321, lng: 112.5711 },
    { nisn: "2026003", nama: "Bagus Siswa Teladan", industri: "PT PJB Karangkates Malang", status: "BELUM ABSEN", masuk: "-", foto: null, lat: null, lng: null },
  ]);

  const triggerToast = (msg, type = 'success') => {
    setToast({ show: true, message: msg, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3500);
  };

  const handleSaveSystemConfig = (e) => {
    e.preventDefault();
    saveSystemConfig(systemConfig);
    triggerToast("Berhasil! Pengaturan jam rentang absensi & akses foto diperbarui.");
  };

  // VALIDASI WAKTU SAAT KLIK LIHAT FOTO DETAIL
  const handleBukaDetailFoto = (siswaItem) => {
    const accessCheck = validatePhotoViewAccess();
    if (!accessCheck.allowed) {
      triggerToast(accessCheck.message, "warning");
      return;
    }

    if (!siswaItem || siswaItem.status !== 'HADIR' || !siswaItem.foto) {
      triggerToast("Siswa Belum Absen / Tidak ada foto", "warning");
      return;
    }
    setSelectedAbsenDetail(siswaItem);
    setShowFotoModal(true);
  };

  const handleOpenCrud = (type, mode, data = {}) => {
    setCrudType(type);
    setCrudMode(mode);
    setFormData(data);
    setShowCrudModal(true);
  };

  const handleSaveCrud = (e) => {
    e.preventDefault();
    if (crudType === 'siswa') {
      if (crudMode === 'tambah') {
        setDataSiswa([...dataSiswa, { ...formData, id: Date.now(), status: 'Aktif' }]);
        triggerToast("Data Siswa Berhasil Ditambahkan!");
      } else {
        setDataSiswa(dataSiswa.map(i => i.id === formData.id ? formData : i));
        triggerToast("Data Siswa Berhasil Diperbarui!");
      }
    } else if (crudType === 'guru') {
      if (crudMode === 'tambah') {
        setDataGuru([...dataGuru, { ...formData, id: Date.now(), totalBimbingan: 0, status: 'Aktif' }]);
        triggerToast("Data Guru Berhasil Ditambahkan!");
      } else {
        setDataGuru(dataGuru.map(i => i.id === formData.id ? formData : i));
        triggerToast("Data Guru Berhasil Diperbarui!");
      }
    } else if (crudType === 'admin') {
      if (crudMode === 'tambah') {
        setDataAdmin([...dataAdmin, { ...formData, id: Date.now(), status: 'Aktif' }]);
        triggerToast("Data Admin Berhasil Ditambahkan!");
      } else {
        setDataAdmin(dataAdmin.map(i => i.id === formData.id ? formData : i));
        triggerToast("Data Admin Berhasil Diperbarui!");
      }
    } else if (crudType === 'industri') {
      if (crudMode === 'tambah') {
        setDataIndustri([...dataIndustri, { ...formData, id: Date.now() }]);
        triggerToast("Data Tempat Industri Berhasil Ditambahkan!");
      } else {
        setDataIndustri(dataIndustri.map(i => i.id === formData.id ? formData : i));
        triggerToast("Data Tempat Industri Berhasil Diperbarui!");
      }
    }
    setShowCrudModal(false);
  };

  const handleDeleteCrud = (type, id) => {
    if (window.confirm("Apakah Anda yakin ingin menghapus data ini?")) {
      if (type === 'siswa') setDataSiswa(dataSiswa.filter(i => i.id !== id));
      if (type === 'guru') setDataGuru(dataGuru.filter(i => i.id !== id));
      if (type === 'admin') setDataAdmin(dataAdmin.filter(i => i.id !== id));
      if (type === 'industri') setDataIndustri(dataIndustri.filter(i => i.id !== id));
      triggerToast("Data berhasil dihapus!", "warning");
    }
  };

  const handleOpenImport = (target) => {
    setImportTarget(target);
    setImportedFile(null);
    setShowImportModal(true);
  };

  const handleProcessImport = (e) => {
    e.preventDefault();
    if (!importedFile) {
      triggerToast("Silakan pilih file Excel (.xlsx / .csv) terlebih dahulu!", "warning");
      return;
    }
    triggerToast(`Berhasil mengimpor data ${importTarget.toUpperCase()} dari file ${importedFile.name}!`);
    setShowImportModal(false);
    setImportedFile(null);
  };

  const handleRollingSubmit = (e) => {
    e.preventDefault();
    if (!selectedRollingGuru || !selectedRollingIndustri) {
      triggerToast("Silakan pilih guru dan tempat industri terlebih dahulu!", "warning");
      return;
    }
    setDataIndustri(dataIndustri.map(ind => 
      ind.nama === selectedRollingIndustri ? { ...ind, pembimbing: selectedRollingGuru } : ind
    ));
    triggerToast(`Berhasil menugaskan ${selectedRollingGuru} ke ${selectedRollingIndustri}!`);
    setSelectedRollingGuru('');
    setSelectedRollingIndustri('');
  };

  const handleExportPDF = () => {
    triggerToast("Menyiapkan Cetak PDF Laporan Presensi...", "success");
    setTimeout(() => { window.print(); }, 500);
  };

  const handleConfirmLogout = async () => {
    setShowLogoutModal(false);
    try {
      await supabase.auth.signOut();
    } catch (e) {}
    if (onLogout) onLogout();
    else window.location.reload();
  };

  const filteredRekap = rekapPresensi.filter(item => {
    const matchSearch = item.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        item.nisn.includes(searchQuery) ||
                        item.industri.toLowerCase().includes(searchQuery.toLowerCase());
    const matchIndustri = filterIndustri === 'Semua' || item.industri === filterIndustri;
    const matchStatus = filterStatus === 'Semua' || item.status === filterStatus;
    return matchSearch && matchIndustri && matchStatus;
  });

  return (
    <div className={`${darkMode ? 'dark' : ''}`}>
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 p-4 md:p-8 relative">
        
        {toast.show && (
          <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 w-11/12 max-w-md animate-bounce print:hidden">
            <div className={`p-4 rounded-2xl shadow-2xl text-white flex items-center gap-3 ${
              toast.type === 'warning' ? 'bg-amber-600' : 'bg-violet-600'
            }`}>
              {toast.type === 'warning' ? <AlertTriangle className="w-6 h-6 flex-shrink-0" /> : <CheckCircle2 className="w-6 h-6 flex-shrink-0" />}
              <h4 className="font-bold text-sm">{toast.message}</h4>
            </div>
          </div>
        )}

        <div className="max-w-6xl mx-auto space-y-6">

          {/* Header */}
          <header className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 print:hidden">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-violet-600 flex items-center justify-center text-white font-black text-xl shadow-md">
                ST
              </div>
              <h1 className="font-extrabold text-lg text-slate-900 dark:text-white">STACK PRESENSI</h1>
            </div>

            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-black bg-violet-700 text-white uppercase">
                SUPER ADMIN
              </span>
              <button onClick={() => setDarkMode(!darkMode)} className="p-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
              </button>
              <button onClick={() => setShowLogoutModal(true)} className="p-2 rounded-xl bg-rose-50 text-rose-600 flex items-center gap-1 text-xs font-bold">
                <LogOut className="w-4 h-4" /> Keluar
              </button>
            </div>
          </header>

          {/* Banner */}
          <div className="bg-gradient-to-br from-violet-700 via-purple-700 to-indigo-800 rounded-3xl p-6 text-white shadow-xl space-y-2 print:hidden">
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-white/20 text-white backdrop-blur-md">
              Pusat Kontrol Tertinggi Sistem & Keamanan
            </span>
            <h2 className="text-2xl font-black">Dashboard Super Administrator</h2>
            <p className="text-xs text-violet-100">Kelola master data, rolling pembimbing, rentang jam absensi siswa, dan hak akses foto.</p>
          </div>

          {/* Tab Navigation Menu */}
          <div className="bg-white dark:bg-slate-800 p-2 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-wrap gap-2 print:hidden">
            <button onClick={() => setActiveTab('rekap')} className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${activeTab === 'rekap' ? 'bg-violet-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}>
              <FileText className="w-4 h-4" /> Rekap & PDF
            </button>
            <button onClick={() => setActiveTab('siswa')} className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${activeTab === 'siswa' ? 'bg-violet-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}>
              <Users className="w-4 h-4" /> Master Siswa
            </button>
            <button onClick={() => setActiveTab('guru')} className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${activeTab === 'guru' ? 'bg-violet-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}>
              <UserCheck className="w-4 h-4" /> Master Guru
            </button>
            <button onClick={() => setActiveTab('admin')} className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${activeTab === 'admin' ? 'bg-violet-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}>
              <Shield className="w-4 h-4" /> Master Admin
            </button>
            <button onClick={() => setActiveTab('industri')} className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${activeTab === 'industri' ? 'bg-violet-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}>
              <Building2 className="w-4 h-4" /> Master DUDI
            </button>
            <button onClick={() => setActiveTab('rolling')} className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${activeTab === 'rolling' ? 'bg-violet-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}>
              <Shuffle className="w-4 h-4" /> Rolling Pembimbing
            </button>
            <button onClick={() => setActiveTab('sistem')} className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${activeTab === 'sistem' ? 'bg-violet-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}>
              <Activity className="w-4 h-4" /> Kontrol Sistem & Jam
            </button>
          </div>

          {/* TAB 1: REKAP */}
          {activeTab === 'rekap' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 space-y-4 print:hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b dark:border-slate-700 pb-4">
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
                    <Filter className="w-4 h-4 text-violet-500" /> Filter Laporan Kehadiran
                  </h3>
                  <button onClick={handleExportPDF} className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-md flex items-center gap-2 transition-all">
                    <FileDown className="w-4 h-4" /> Cetak Laporan PDF
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Tanggal</label>
                    <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border dark:border-slate-700 rounded-xl text-xs font-mono font-bold" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Tempat DUDI</label>
                    <select value={filterIndustri} onChange={(e) => setFilterIndustri(e.target.value)} className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border dark:border-slate-700 rounded-xl text-xs font-bold">
                      <option value="Semua">Semua Tempat DUDI</option>
                      {dataIndustri.map((ind, idx) => (<option key={idx} value={ind.nama}>{ind.nama}</option>))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Status</label>
                    <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border dark:border-slate-700 rounded-xl text-xs font-bold">
                      <option value="Semua">Semua Status</option>
                      <option value="HADIR">Hadir</option>
                      <option value="BELUM ABSEN">Belum Absen</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Cari Nama/NISN</label>
                    <div className="relative">
                      <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input type="text" placeholder="Ketik kata kunci..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full pl-9 pr-3 py-2.5 bg-slate-50 dark:bg-slate-900 border dark:border-slate-700 rounded-xl text-xs font-bold" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
                <div className="border-b-2 border-slate-900 dark:border-slate-100 pb-4 text-center space-y-1">
                  <h2 className="text-lg font-black uppercase tracking-wide">LAPORAN REKAPITULASI PRESENSI PKL SISWA</h2>
                  <p className="text-xs font-bold">SMK NEGERI 1 KEPANJEN</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b-2 dark:border-slate-700 text-slate-400 uppercase text-[10px]">
                        <th className="py-3 px-2">NISN</th>
                        <th className="py-3 px-2">Nama Siswa</th>
                        <th className="py-3 px-2">Tempat Industri</th>
                        <th className="py-3 px-2">Jam Masuk</th>
                        <th className="py-3 px-2">Status</th>
                        <th className="py-3 px-2 text-center">Foto Absen</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y dark:divide-slate-700">
                      {filteredRekap.map((siswa, idx) => (
                        <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                          <td className="py-3 px-2 font-mono font-bold">{siswa.nisn}</td>
                          <td className="py-3 px-2 font-bold">{siswa.nama}</td>
                          <td className="py-3 px-2">{siswa.industri}</td>
                          <td className="py-3 px-2 font-mono">{siswa.masuk}</td>
                          <td className="py-3 px-2"><span className={`px-2 py-0.5 rounded text-[10px] font-bold ${siswa.status === 'HADIR' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{siswa.status}</span></td>
                          <td className="py-3 px-2 text-center">
                            {siswa.status === 'HADIR' ? (
                              <button onClick={() => handleBukaDetailFoto(siswa)} className="px-3 py-1 bg-violet-50 dark:bg-violet-950 text-violet-600 rounded-lg font-bold text-[10px] flex items-center gap-1 mx-auto">
                                <Eye className="w-3.5 h-3.5" /> Lihat Foto
                              </button>
                            ) : (<span className="text-slate-400 text-[10px]">-</span>)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: MASTER SISWA */}
          {activeTab === 'siswa' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b dark:border-slate-700 pb-4">
                <div><h3 className="font-bold text-slate-900 dark:text-white text-base">Data Master Siswa</h3><p className="text-xs text-slate-500">Kelola daftar siswa praktikan PKL.</p></div>
                <div className="flex items-center gap-2">
                  <button onClick={() => handleOpenImport('siswa')} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-md flex items-center gap-1.5"><FileSpreadsheet className="w-4 h-4" /> Import Excel</button>
                  <button onClick={() => handleOpenCrud('siswa', 'tambah', { nisn: '', nama: '', industri: dataIndustri[0]?.nama || '' })} className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl text-xs shadow-md flex items-center gap-1.5"><Plus className="w-4 h-4" /> Tambah Siswa</button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead><tr className="border-b dark:border-slate-700 text-slate-400 uppercase text-[10px]"><th className="py-3 px-2">NISN</th><th className="py-3 px-2">Nama Siswa</th><th className="py-3 px-2">Tempat Industri</th><th className="py-3 px-2 text-right">Aksi</th></tr></thead>
                  <tbody className="divide-y dark:divide-slate-700">
                    {dataSiswa.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/50">
                        <td className="py-3 px-2 font-mono font-bold">{s.nisn}</td>
                        <td className="py-3 px-2 font-bold">{s.nama}</td>
                        <td className="py-3 px-2">{s.industri}</td>
                        <td className="py-3 px-2 text-right space-x-1">
                          <button onClick={() => handleOpenCrud('siswa', 'edit', s)} className="p-1.5 bg-blue-50 text-blue-600 rounded-lg"><Edit3 className="w-3.5 h-3.5" /></button>
                          <button onClick={() => handleDeleteCrud('siswa', s.id)} className="p-1.5 bg-rose-50 text-rose-600 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: MASTER GURU */}
          {activeTab === 'guru' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b dark:border-slate-700 pb-4">
                <div><h3 className="font-bold text-slate-900 dark:text-white text-base">Data Master Guru Pembimbing</h3><p className="text-xs text-slate-500">Kelola daftar guru pembimbing.</p></div>
                <div className="flex items-center gap-2">
                  <button onClick={() => handleOpenImport('guru')} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-md flex items-center gap-1.5"><FileSpreadsheet className="w-4 h-4" /> Import Excel</button>
                  <button onClick={() => handleOpenCrud('guru', 'tambah', { nip: '', nama: '' })} className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl text-xs shadow-md flex items-center gap-1.5"><Plus className="w-4 h-4" /> Tambah Guru</button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead><tr className="border-b dark:border-slate-700 text-slate-400 uppercase text-[10px]"><th className="py-3 px-2">NIP Guru</th><th className="py-3 px-2">Nama Guru</th><th className="py-3 px-2">Bimbingan</th><th className="py-3 px-2 text-right">Aksi</th></tr></thead>
                  <tbody className="divide-y dark:divide-slate-700">
                    {dataGuru.map((g) => (
                      <tr key={g.id} className="hover:bg-slate-50/50">
                        <td className="py-3 px-2 font-mono font-bold">{g.nip}</td>
                        <td className="py-3 px-2 font-bold">{g.nama}</td>
                        <td className="py-3 px-2 font-bold text-violet-600">{g.totalBimbingan} Siswa</td>
                        <td className="py-3 px-2 text-right space-x-1">
                          <button onClick={() => handleOpenCrud('guru', 'edit', g)} className="p-1.5 bg-blue-50 text-blue-600 rounded-lg"><Edit3 className="w-3.5 h-3.5" /></button>
                          <button onClick={() => handleDeleteCrud('guru', g.id)} className="p-1.5 bg-rose-50 text-rose-600 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: MASTER ADMIN */}
          {activeTab === 'admin' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b dark:border-slate-700 pb-4">
                <div><h3 className="font-bold text-slate-900 dark:text-white text-base">Data Master Admin</h3><p className="text-xs text-slate-500">Kelola akun admin sistem.</p></div>
                <div className="flex items-center gap-2">
                  <button onClick={() => handleOpenImport('admin')} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-md flex items-center gap-1.5"><FileSpreadsheet className="w-4 h-4" /> Import Excel</button>
                  <button onClick={() => handleOpenCrud('admin', 'tambah', { nip: '', nama: '', jabatan: 'Admin Kurikulum' })} className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl text-xs shadow-md flex items-center gap-1.5"><Plus className="w-4 h-4" /> Tambah Admin</button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead><tr className="border-b dark:border-slate-700 text-slate-400 uppercase text-[10px]"><th className="py-3 px-2">ID Admin</th><th className="py-3 px-2">Nama Admin</th><th className="py-3 px-2">Jabatan</th><th className="py-3 px-2 text-right">Aksi</th></tr></thead>
                  <tbody className="divide-y dark:divide-slate-700">
                    {dataAdmin.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50/50">
                        <td className="py-3 px-2 font-mono font-bold">{a.nip}</td>
                        <td className="py-3 px-2 font-bold">{a.nama}</td>
                        <td className="py-3 px-2">{a.jabatan}</td>
                        <td className="py-3 px-2 text-right space-x-1">
                          <button onClick={() => handleOpenCrud('admin', 'edit', a)} className="p-1.5 bg-blue-50 text-blue-600 rounded-lg"><Edit3 className="w-3.5 h-3.5" /></button>
                          <button onClick={() => handleDeleteCrud('admin', a.id)} className="p-1.5 bg-rose-50 text-rose-600 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: MASTER DUDI */}
          {activeTab === 'industri' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b dark:border-slate-700 pb-4">
                <div><h3 className="font-bold text-slate-900 dark:text-white text-base">Data Tempat Industri Mitra (DUDI)</h3><p className="text-xs text-slate-500">Kelola koordinat GPS dan radius geofencing.</p></div>
                <div className="flex items-center gap-2">
                  <button onClick={() => handleOpenImport('industri')} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-md flex items-center gap-1.5"><FileSpreadsheet className="w-4 h-4" /> Import Excel</button>
                  <button onClick={() => handleOpenCrud('industri', 'tambah', { nama: '', lat: -8.1500, lng: 112.5000, radius: 100 })} className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl text-xs shadow-md flex items-center gap-1.5"><Plus className="w-4 h-4" /> Tambah DUDI</button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead><tr className="border-b dark:border-slate-700 text-slate-400 uppercase text-[10px]"><th className="py-3 px-2">Nama Industri</th><th className="py-3 px-2">Koordinat (Lat, Lng)</th><th className="py-3 px-2">Radius</th><th className="py-3 px-2 text-right">Aksi</th></tr></thead>
                  <tbody className="divide-y dark:divide-slate-700">
                    {dataIndustri.map((ind) => (
                      <tr key={ind.id} className="hover:bg-slate-50/50">
                        <td className="py-3 px-2 font-bold">{ind.nama}</td>
                        <td className="py-3 px-2 font-mono">{ind.lat}, {ind.lng}</td>
                        <td className="py-3 px-2">{ind.radius} Meter</td>
                        <td className="py-3 px-2 text-right space-x-1">
                          <button onClick={() => handleOpenCrud('industri', 'edit', ind)} className="p-1.5 bg-blue-50 text-blue-600 rounded-lg"><Edit3 className="w-3.5 h-3.5" /></button>
                          <button onClick={() => handleDeleteCrud('industri', ind.id)} className="p-1.5 bg-rose-50 text-rose-600 rounded-lg"><Trash2 className="w-3.5 h-3.5" /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 6: ROLLING PEMBIMBING */}
          {activeTab === 'rolling' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 space-y-6">
              <div className="border-b dark:border-slate-700 pb-4">
                <h3 className="font-bold text-slate-900 dark:text-white text-base">Rolling & Penugasan Guru Pembimbing</h3>
                <p className="text-xs text-slate-500">Tugaskan guru pembimbing ke tempat DUDI.</p>
              </div>
              <form onSubmit={handleRollingSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end p-4 bg-violet-50/50 dark:bg-violet-950/20 rounded-2xl border border-violet-100 dark:border-violet-900/50">
                <div>
                  <label className="block text-xs font-bold mb-1">Guru Pembimbing:</label>
                  <select value={selectedRollingGuru} onChange={(e) => setSelectedRollingGuru(e.target.value)} className="w-full p-2.5 bg-white dark:bg-slate-900 border rounded-xl text-xs font-bold" required>
                    <option value="">-- Pilih Guru --</option>
                    {dataGuru.map((g) => (<option key={g.id} value={g.nama}>{g.nama}</option>))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Tempat DUDI:</label>
                  <select value={selectedRollingIndustri} onChange={(e) => setSelectedRollingIndustri(e.target.value)} className="w-full p-2.5 bg-white dark:bg-slate-900 border rounded-xl text-xs font-bold" required>
                    <option value="">-- Pilih DUDI --</option>
                    {dataIndustri.map((i) => (<option key={i.id} value={i.nama}>{i.nama}</option>))}
                  </select>
                </div>
                <button type="submit" className="py-2.5 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl text-xs shadow-md flex items-center justify-center gap-2">
                  <Shuffle className="w-4 h-4" /> Simpan Penugasan
                </button>
              </form>
            </div>
          )}

          {/* TAB 7: KONTROL SISTEM & JAM */}
          {activeTab === 'sistem' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 space-y-6">
              <div className="border-b dark:border-slate-700 pb-4">
                <h3 className="font-bold text-base flex items-center gap-2 text-slate-900 dark:text-white">
                  <Activity className="w-5 h-5 text-violet-500" /> Pengaturan Jam Rentang Absen & Akses Foto
                </h3>
                <p className="text-xs text-slate-500">Super admin dapat mengubah jam operasional absen siswa dan jam akses lihat foto untuk Guru, Admin, & Super Admin.</p>
              </div>

              <form onSubmit={handleSaveSystemConfig} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  
                  {/* Rentang Jam Absen Siswa */}
                  <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-4">
                    <h4 className="font-bold text-xs uppercase text-violet-600 dark:text-violet-400 flex items-center gap-2">
                      <Clock className="w-4 h-4" /> Rentang Jam Absensi Siswa
                    </h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-400 mb-1">Jam Mulai Absen</label>
                        <input
                          type="time"
                          value={systemConfig.attendanceStart}
                          onChange={(e) => setSystemConfig({ ...systemConfig, attendanceStart: e.target.value })}
                          className="w-full p-2.5 bg-white dark:bg-slate-800 border dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-slate-800 dark:text-white"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-400 mb-1">Jam Tutup Absen</label>
                        <input
                          type="time"
                          value={systemConfig.attendanceEnd}
                          onChange={(e) => setSystemConfig({ ...systemConfig, attendanceEnd: e.target.value })}
                          className="w-full p-2.5 bg-white dark:bg-slate-800 border dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-slate-800 dark:text-white"
                          required
                        />
                      </div>
                    </div>
                  </div>

                  {/* Jam Akses Foto Guru, Admin & SuperAdmin */}
                  <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-4">
                    <h4 className="font-bold text-xs uppercase text-violet-600 dark:text-violet-400 flex items-center gap-2">
                      <Eye className="w-4 h-4" /> Jam Akses Lihat Foto (Guru, Admin, SuperAdmin)
                    </h4>
                    <div className="space-y-3">
                      <div>
                        <span className="text-[11px] font-bold text-slate-400 block mb-1">Rentang Jam Akses Dibuka:</span>
                        <div className="grid grid-cols-2 gap-2">
                          <input type="time" value={systemConfig.photoWindow1Start || "06:00"} onChange={(e) => setSystemConfig({ ...systemConfig, photoWindow1Start: e.target.value })} className="p-2 bg-white dark:bg-slate-800 border dark:border-slate-700 rounded-xl text-xs font-mono text-slate-800 dark:text-white" />
                          <input type="time" value={systemConfig.photoWindow1End || "18:00"} onChange={(e) => setSystemConfig({ ...systemConfig, photoWindow1End: e.target.value })} className="p-2 bg-white dark:bg-slate-800 border dark:border-slate-700 rounded-xl text-xs font-mono text-slate-800 dark:text-white" />
                        </div>
                      </div>
                    </div>
                  </div>

                </div>

                <button type="submit" className="px-6 py-3 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl text-xs shadow-lg flex items-center gap-2">
                  <Save className="w-4 h-4" /> Simpan Pengaturan Jam
                </button>
              </form>
            </div>
          )}

          {/* ==================== MODAL DETAIL FOTO & TIME-MARK WATERMARK ==================== */}
          {showFotoModal && selectedAbsenDetail && (
            <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-800 w-full max-w-md rounded-3xl p-6 shadow-2xl space-y-4 border border-slate-200 dark:border-slate-700">
                <div className="flex items-center justify-between border-b dark:border-slate-700 pb-3">
                  <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                    <Camera className="w-5 h-5 text-violet-500" /> Detail Foto & Lokasi Siswa
                  </h3>
                  <button onClick={() => setShowFotoModal(false)} className="text-slate-500 hover:text-white"><X className="w-5 h-5" /></button>
                </div>
                
                {/* Kotak Foto Utama */}
                <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-slate-900 shadow-inner border border-slate-700 flex items-center justify-center">
                  <img 
                    src={selectedAbsenDetail.foto || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500"} 
                    alt="Foto Absen" 
                    className="w-full h-full object-cover" 
                  />
                </div>

                {/* Kotak Keterangan Detail */}
                <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-medium">Nama Siswa:</span>
                    <span className="font-bold text-slate-900 dark:text-white">{selectedAbsenDetail.nama}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-medium">NISN:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">{selectedAbsenDetail.nisn}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-medium">Tempat DUDI:</span>
                    <span className="font-bold text-slate-900 dark:text-white">{selectedAbsenDetail.industri}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-medium">Jam Masuk:</span>
                    <span className="font-mono font-bold text-violet-600 dark:text-violet-400">{selectedAbsenDetail.masuk}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 font-medium">Koordinat GPS:</span>
                    <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{selectedAbsenDetail.lat || '-8.1321'}, {selectedAbsenDetail.lng || '112.5711'}</span>
                  </div>
                </div>

                <button onClick={() => setShowFotoModal(false)} className="w-full py-3 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-2xl text-xs transition-all shadow-lg shadow-violet-600/30">
                  Tutup Pratinjau
                </button>
              </div>
            </div>
          )}

          {/* Modal CRUD */}
          {showCrudModal && (
            <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-800 w-full max-w-lg rounded-3xl p-6 shadow-2xl space-y-6">
                <div className="flex items-center justify-between border-b dark:border-slate-700 pb-3">
                  <h3 className="font-bold text-base capitalize text-slate-900 dark:text-white">{crudMode} Data {crudType}</h3>
                  <button onClick={() => setShowCrudModal(false)}><X className="w-5 h-5" /></button>
                </div>
                <form onSubmit={handleSaveCrud} className="space-y-4">
                  {crudType === 'siswa' && (
                    <>
                      <div><label className="block text-xs font-bold uppercase mb-1">NISN</label><input type="text" required value={formData.nisn || ''} onChange={(e) => setFormData({ ...formData, nisn: e.target.value })} className="w-full p-3 bg-slate-50 dark:bg-slate-900 border rounded-xl text-xs font-mono font-bold" /></div>
                      <div><label className="block text-xs font-bold uppercase mb-1">Nama Siswa</label><input type="text" required value={formData.nama || ''} onChange={(e) => setFormData({ ...formData, nama: e.target.value })} className="w-full p-3 bg-slate-50 dark:bg-slate-900 border rounded-xl text-xs font-bold" /></div>
                      <div>
                        <label className="block text-xs font-bold uppercase mb-1">Tempat DUDI</label>
                        <select value={formData.industri || ''} onChange={(e) => setFormData({ ...formData, industri: e.target.value })} className="w-full p-3 bg-slate-50 dark:bg-slate-900 border rounded-xl text-xs font-bold">
                          {dataIndustri.map((i, idx) => (<option key={idx} value={i.nama}>{i.nama}</option>))}
                        </select>
                      </div>
                    </>
                  )}
                  {crudType === 'guru' && (
                    <>
                      <div><label className="block text-xs font-bold uppercase mb-1">NIP Guru</label><input type="text" required value={formData.nip || ''} onChange={(e) => setFormData({ ...formData, nip: e.target.value })} className="w-full p-3 bg-slate-50 dark:bg-slate-900 border rounded-xl text-xs font-mono font-bold" /></div>
                      <div><label className="block text-xs font-bold uppercase mb-1">Nama Guru</label><input type="text" required value={formData.nama || ''} onChange={(e) => setFormData({ ...formData, nama: e.target.value })} className="w-full p-3 bg-slate-50 dark:bg-slate-900 border rounded-xl text-xs font-bold" /></div>
                    </>
                  )}
                  {crudType === 'admin' && (
                    <>
                      <div><label className="block text-xs font-bold uppercase mb-1">ID Admin</label><input type="text" required value={formData.nip || ''} onChange={(e) => setFormData({ ...formData, nip: e.target.value })} className="w-full p-3 bg-slate-50 dark:bg-slate-900 border rounded-xl text-xs font-mono font-bold" /></div>
                      <div><label className="block text-xs font-bold uppercase mb-1">Nama Admin</label><input type="text" required value={formData.nama || ''} onChange={(e) => setFormData({ ...formData, nama: e.target.value })} className="w-full p-3 bg-slate-50 dark:bg-slate-900 border rounded-xl text-xs font-bold" /></div>
                      <div><label className="block text-xs font-bold uppercase mb-1">Jabatan</label><input type="text" required value={formData.jabatan || ''} onChange={(e) => setFormData({ ...formData, jabatan: e.target.value })} className="w-full p-3 bg-slate-50 dark:bg-slate-900 border rounded-xl text-xs font-bold" /></div>
                    </>
                  )}
                  {crudType === 'industri' && (
                    <>
                      <div><label className="block text-xs font-bold uppercase mb-1">Nama Industri</label><input type="text" required value={formData.nama || ''} onChange={(e) => setFormData({ ...formData, nama: e.target.value })} className="w-full p-3 bg-slate-50 dark:bg-slate-900 border rounded-xl text-xs font-bold" /></div>
                      <div className="grid grid-cols-2 gap-3">
                        <div><label className="block text-xs font-bold uppercase mb-1">Latitude</label><input type="number" step="any" required value={formData.lat || ''} onChange={(e) => setFormData({ ...formData, lat: parseFloat(e.target.value) })} className="w-full p-3 bg-slate-50 dark:bg-slate-900 border rounded-xl text-xs font-mono" /></div>
                        <div><label className="block text-xs font-bold uppercase mb-1">Longitude</label><input type="number" step="any" required value={formData.lng || ''} onChange={(e) => setFormData({ ...formData, lng: parseFloat(e.target.value) })} className="w-full p-3 bg-slate-50 dark:bg-slate-900 border rounded-xl text-xs font-mono" /></div>
                      </div>
                      <div><label className="block text-xs font-bold uppercase mb-1">Radius (Meter)</label><input type="number" required value={formData.radius || 100} onChange={(e) => setFormData({ ...formData, radius: parseInt(e.target.value) })} className="w-full p-3 bg-slate-50 dark:bg-slate-900 border rounded-xl text-xs font-bold" /></div>
                    </>
                  )}
                  <div className="flex items-center gap-3 pt-2">
                    <button type="button" onClick={() => setShowCrudModal(false)} className="flex-1 py-3 bg-slate-100 dark:bg-slate-700 font-bold rounded-2xl text-xs">Batal</button>
                    <button type="submit" className="flex-1 py-3 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-2xl text-xs">Simpan</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Modal Import Excel */}
          {showImportModal && (
            <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-800 w-full max-w-md rounded-3xl p-6 shadow-2xl space-y-5">
                <div className="flex items-center justify-between border-b dark:border-slate-700 pb-3">
                  <h3 className="font-bold text-base capitalize text-slate-900 dark:text-white">Import Data {importTarget} via Excel</h3>
                  <button onClick={() => setShowImportModal(false)}><X className="w-5 h-5" /></button>
                </div>
                <form onSubmit={handleProcessImport} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold mb-2">Pilih File (.xlsx / .csv):</label>
                    <input type="file" ref={fileInputRef} onChange={(e) => setImportedFile(e.target.files[0])} accept=".xlsx, .xls, .csv" className="w-full p-3 bg-slate-50 dark:bg-slate-900 border rounded-xl text-xs font-bold" required />
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <button type="button" onClick={() => setShowImportModal(false)} className="flex-1 py-3 bg-slate-100 dark:bg-slate-700 font-bold rounded-2xl text-xs">Batal</button>
                    <button type="submit" className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl text-xs">Upload & Proses</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Modal Logout */}
          {showLogoutModal && (
            <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-800 w-full max-w-sm rounded-3xl p-6 shadow-2xl text-center space-y-5 border border-slate-200 dark:border-slate-700">
                <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-500 mx-auto flex items-center justify-center border border-rose-100 dark:border-rose-900/30 shadow-sm">
                  <AlertTriangle className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Konfirmasi Keluar</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Apakah Anda yakin ingin keluar dari akun Super Admin?</p>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={() => setShowLogoutModal(false)} className="flex-1 py-3 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-bold rounded-2xl text-xs transition-all">Batal</button>
                  <button onClick={handleConfirmLogout} className="flex-1 py-3 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-2xl text-xs shadow-lg shadow-rose-600/30 transition-all">Ya, Keluar</button>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}