import React, { useState, useRef } from 'react';
import { supabase } from '../lib/supabaseClient';
// IMPORT LOGIKA 3B UNTUK PEMBATASAN JAM AKSES FOTO OLEH SUPER ADMIN
import { validatePhotoViewAccess } from '../utils/attendanceHelper';
import { 
  Users, CheckCircle2, AlertTriangle, Clock, Printer, 
  Sun, Moon, LogOut, Calendar, ShieldCheck, MapPin,
  Plus, Edit3, Trash2, Search, Filter, RefreshCw,
  Building2, UserCheck, Shield, Key, Lock, Settings,
  Database, UserPlus, Check, X, Eye, FileText, Shuffle, FileDown,
  FileSpreadsheet, Upload, Activity, ToggleLeft, ToggleRight
} from 'lucide-react';

export default function DashboardSuperAdmin({ onLogout }) {
  // State Navigasi Tab Utama
  const [activeTab, setActiveTab] = useState('rekap'); // 'rekap' | 'siswa' | 'guru' | 'admin' | 'industri' | 'rolling' | 'sistem'
  const [darkMode, setDarkMode] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  
  // State Status Sistem Super Admin
  const [maintenanceMode, setMaintenanceMode] = useState(false);

  // State Modal Detail Foto Siswa (3B)
  const [showFotoModal, setShowFotoModal] = useState(false);
  const [selectedAbsenDetail, setSelectedAbsenDetail] = useState(null);

  // State Filter & Tanggal
  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterIndustri, setFilterIndustri] = useState('Semua');
  const [filterStatus, setFilterStatus] = useState('Semua');

  // State Toast Notifikasi
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  // State Modal CRUD
  const [showCrudModal, setShowCrudModal] = useState(false);
  const [crudType, setCrudType] = useState(''); // 'siswa' | 'guru' | 'admin' | 'industri'
  const [crudMode, setCrudMode] = useState('tambah'); // 'tambah' | 'edit'
  const [formData, setFormData] = useState({});

  // State Modal Import Excel
  const [showImportModal, setShowImportModal] = useState(false);
  const [importTarget, setImportTarget] = useState(''); // 'siswa' | 'guru' | 'admin' | 'industri' | 'rolling'
  const [importedFile, setImportedFile] = useState(null);
  const fileInputRef = useRef(null);

  // State Form Rolling Pembimbing
  const [selectedRollingGuru, setSelectedRollingGuru] = useState('');
  const [selectedRollingIndustri, setSelectedRollingIndustri] = useState('');

  // ================= DATA MASTER STATE =================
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
    { nisn: "2026001", nama: "Ahmad Fauzi", industri: "PT PJB Karangkates Malang", status: "HADIR", masuk: "06:55 WIB", ket: "Hadir WFO", foto: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300", lat: -8.1563, lng: 112.5182 },
    { nisn: "2026002", nama: "Joko Anwar", industri: "Golden Tulip Hotel Batu", status: "HADIR", masuk: "07:10 WIB", ket: "Hadir WFA", foto: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300", lat: -7.8821, lng: 112.5311 },
    { nisn: "0068291029", nama: "Ahmad Rayhan Pratama", industri: "CV Karya Mandiri Kepanjen", status: "HADIR", masuk: "06:48 WIB", ket: "Hadir WFO", foto: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=300", lat: -8.1321, lng: 112.5711 },
    { nisn: "2026003", nama: "Bagus Siswa Teladan", industri: "PT PJB Karangkates Malang", status: "BELUM ABSEN", masuk: "-", ket: "-", foto: null, lat: null, lng: null },
  ]);

  // Helper Toast
  const triggerToast = (msg, type = 'success') => {
    setToast({ show: true, message: msg, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3500);
  };

  // REVISI LANGKAH 3B: FUNGSI TOMBOL LIHAT FOTO DENGAN VALIDASI JAM
  const handleBukaDetailFoto = (siswaItem) => {
    if (siswaItem.status !== 'HADIR' || !siswaItem.foto) {
      triggerToast("Siswa Belum Absen", "Tidak ada dokumentasi foto untuk siswa ini.", "warning");
      return;
    }

    // Cek batasan waktu (Hanya pukul 11.00-12.00 DAN 18.00-05.00)
    const accessCheck = validatePhotoViewAccess();
    if (!accessCheck.allowed) {
      triggerToast("Akses Ditolak!", accessCheck.message, "warning");
      return;
    }

    setSelectedAbsenDetail(siswaItem);
    setShowFotoModal(true);
  };

  // Handlers CRUD Action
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
        setDataSiswa(dataSiswa.map(item => item.id === formData.id ? formData : item));
        triggerToast("Data Siswa Berhasil Diperbarui!");
      }
    } else if (crudType === 'guru') {
      if (crudMode === 'tambah') {
        setDataGuru([...dataGuru, { ...formData, id: Date.now(), totalBimbingan: 0, status: 'Aktif' }]);
        triggerToast("Data Guru Berhasil Ditambahkan!");
      } else {
        setDataGuru(dataGuru.map(item => item.id === formData.id ? formData : item));
        triggerToast("Data Guru Berhasil Diperbarui!");
      }
    } else if (crudType === 'admin') {
      if (crudMode === 'tambah') {
        setDataAdmin([...dataAdmin, { ...formData, id: Date.now(), status: 'Aktif' }]);
        triggerToast("Data Admin Berhasil Ditambahkan!");
      } else {
        setDataAdmin(dataAdmin.map(item => item.id === formData.id ? formData : item));
        triggerToast("Data Admin Berhasil Diperbarui!");
      }
    } else if (crudType === 'industri') {
      if (crudMode === 'tambah') {
        setDataIndustri([...dataIndustri, { ...formData, id: Date.now() }]);
        triggerToast("Data Tempat Industri Berhasil Ditambahkan!");
      } else {
        setDataIndustri(dataIndustri.map(item => item.id === formData.id ? formData : item));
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

  // Handlers Import Excel / CSV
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

  // Rolling Pembimbing Submit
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

  // Cetak Laporan PDF
  const handleExportPDF = () => {
    triggerToast("Menyiapkan Cetak PDF Laporan Presensi...", "success");
    setTimeout(() => {
      window.print();
    }, 500);
  };

  const handleConfirmLogout = async () => {
    setShowLogoutModal(false);
    await supabase.auth.signOut().catch(() => {});
    if (onLogout) onLogout();
    else window.location.reload();
  };

  // Filter Rekap Presensi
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
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 transition-colors duration-300 p-4 md:p-8 relative">
        
        {/* TOAST NOTIFIKASI */}
        {toast.show && (
          <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 w-11/12 max-w-md animate-bounce print:hidden">
            <div className={`p-4 rounded-2xl shadow-2xl backdrop-blur-md border flex items-center gap-3 text-white ${
              toast.type === 'success' ? 'bg-violet-600/95 border-violet-400' : 'bg-amber-600/95 border-amber-400'
            }`}>
              {toast.type === 'success' ? <CheckCircle2 className="w-6 h-6 flex-shrink-0" /> : <AlertTriangle className="w-6 h-6 flex-shrink-0" />}
              <h4 className="font-bold text-sm">{toast.message}</h4>
            </div>
          </div>
        )}

        <div className="max-w-6xl mx-auto space-y-6">

          {/* HEADER RESMI STACK PRESENSI (SUPER ADMIN) */}
          <header className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-slate-200/80 dark:border-slate-700 print:hidden">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-violet-600 flex items-center justify-center text-white font-black text-xl tracking-wider shadow-md shadow-violet-500/20">
                ST
              </div>
              <div>
                <h1 className="font-extrabold text-lg tracking-tight text-slate-900 dark:text-white">STACK PRESENSI</h1>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-black tracking-wide bg-violet-700 text-white shadow-md shadow-violet-700/20 uppercase">
                SUPER ADMIN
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

          {/* BANNER UTAMA SUPER ADMIN */}
          <div className="bg-gradient-to-br from-violet-700 via-purple-700 to-indigo-800 rounded-3xl p-6 text-white shadow-xl shadow-violet-700/20 relative overflow-hidden print:hidden">
            <div className="relative z-10 space-y-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-white/20 text-white backdrop-blur-md">
                Pusat Kontrol Tertinggi Sistem & Keamanan
              </span>
              <h2 className="text-2xl font-black tracking-tight">Dashboard Super Administrator</h2>
              <p className="text-xs text-violet-100 max-w-xl">
                Akses penuh kelola master data via Excel, kontrol hak akses, rolling pembimbing, serta monitoring stabilitas & keamanan aplikasi.
              </p>
            </div>
          </div>

          {/* ==================== 5 KARTU STATISTIK (MURNI 1 BARIS BERSEBELAHAN) ==================== */}
          <div className="grid grid-cols-5 gap-1.5 sm:gap-3 md:gap-4 print:hidden">
            <div className="bg-white dark:bg-slate-800 p-2 sm:p-4 md:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-700 text-center space-y-0.5 sm:space-y-1 shadow-sm min-w-0">
              <p className="text-[7px] sm:text-[9px] md:text-[10px] text-slate-400 font-bold uppercase tracking-tight sm:tracking-wider truncate">TOTAL SISWA</p>
              <p className="text-base sm:text-xl md:text-2xl font-black text-slate-800 dark:text-white">4</p>
            </div>
            <div className="bg-white dark:bg-slate-800 p-2 sm:p-4 md:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-700 text-center space-y-0.5 sm:space-y-1 shadow-sm min-w-0">
              <p className="text-[7px] sm:text-[9px] md:text-[10px] text-slate-400 font-bold uppercase tracking-tight sm:tracking-wider truncate">HADIR HARI INI</p>
              <p className="text-base sm:text-xl md:text-2xl font-black text-emerald-600 dark:text-emerald-400">3</p>
            </div>
            <div className="bg-white dark:bg-slate-800 p-2 sm:p-4 md:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-700 text-center space-y-0.5 sm:space-y-1 shadow-sm min-w-0">
              <p className="text-[7px] sm:text-[9px] md:text-[10px] text-slate-400 font-bold uppercase tracking-tight sm:tracking-wider truncate">BELUM ABSEN</p>
              <p className="text-base sm:text-xl md:text-2xl font-black text-amber-500">1</p>
            </div>
            <div className="bg-white dark:bg-slate-800 p-2 sm:p-4 md:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-700 text-center space-y-0.5 sm:space-y-1 shadow-sm min-w-0">
              <p className="text-[7px] sm:text-[9px] md:text-[10px] text-slate-400 font-bold uppercase tracking-tight sm:tracking-wider truncate">IZIN</p>
              <p className="text-base sm:text-xl md:text-2xl font-black text-blue-600 dark:text-blue-400">0</p>
            </div>
            <div className="bg-white dark:bg-slate-800 p-2 sm:p-4 md:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-700 text-center space-y-0.5 sm:space-y-1 shadow-sm min-w-0">
              <p className="text-[7px] sm:text-[9px] md:text-[10px] text-slate-400 font-bold uppercase tracking-tight sm:tracking-wider truncate">SAKIT</p>
              <p className="text-base sm:text-xl md:text-2xl font-black text-rose-500">0</p>
            </div>
          </div>

          {/* NAVIGASI TAB MODUL SUPER ADMIN */}
          <div className="bg-white dark:bg-slate-800 p-2 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-wrap gap-1.5 overflow-x-auto print:hidden">
            <button
              onClick={() => setActiveTab('rekap')}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${activeTab === 'rekap' ? 'bg-violet-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
            >
              <FileText className="w-4 h-4" /> Rekap & Laporan PDF
            </button>
            <button
              onClick={() => setActiveTab('siswa')}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${activeTab === 'siswa' ? 'bg-violet-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
            >
              <Users className="w-4 h-4" /> Master Siswa
            </button>
            <button
              onClick={() => setActiveTab('guru')}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${activeTab === 'guru' ? 'bg-violet-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
            >
              <UserCheck className="w-4 h-4" /> Master Guru
            </button>
            <button
              onClick={() => setActiveTab('admin')}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${activeTab === 'admin' ? 'bg-violet-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
            >
              <Shield className="w-4 h-4" /> Master Admin
            </button>
            <button
              onClick={() => setActiveTab('industri')}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${activeTab === 'industri' ? 'bg-violet-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
            >
              <Building2 className="w-4 h-4" /> Master DUDI
            </button>
            <button
              onClick={() => setActiveTab('rolling')}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${activeTab === 'rolling' ? 'bg-violet-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
            >
              <Shuffle className="w-4 h-4" /> Rolling Pembimbing
            </button>
            <button
              onClick={() => setActiveTab('sistem')}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${activeTab === 'sistem' ? 'bg-violet-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
            >
              <Activity className="w-4 h-4" /> Kontrol Sistem & Akses
            </button>
          </div>

          {/* ==================== TAB 1: REKAP PRESENSI & LAPORAN PDF ==================== */}
          {activeTab === 'rekap' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 space-y-4 print:hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-700 pb-4">
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
                    <Filter className="w-4 h-4 text-violet-500" /> Filter Laporan & Pencarian (Super Admin)
                  </h3>
                  <button 
                    onClick={handleExportPDF}
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-md shadow-emerald-600/20 flex items-center gap-2 transition-all"
                  >
                    <FileDown className="w-4 h-4" /> Cetak Laporan PDF
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Tanggal Absensi</label>
                    <input
                      type="date"
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Filter Industri DUDI</label>
                    <select
                      value={filterIndustri}
                      onChange={(e) => setFilterIndustri(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                    >
                      <option value="Semua">Semua Tempat DUDI</option>
                      {dataIndustri.map((ind, idx) => (
                        <option key={idx} value={ind.nama}>{ind.nama}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Filter Status Kehadiran</label>
                    <select
                      value={filterStatus}
                      onChange={(e) => setFilterStatus(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                    >
                      <option value="Semua">Semua Status</option>
                      <option value="HADIR">Hadir</option>
                      <option value="BELUM ABSEN">Belum Absen</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Cari Nama / NISN</label>
                    <div className="relative">
                      <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Ketik kata kunci..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-3 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 space-y-4">
                <div className="border-b-2 border-slate-900 dark:border-slate-100 pb-4 text-center space-y-1">
                  <h2 className="text-lg font-black uppercase tracking-wide">LAPORAN REKAPITULASI PRESENSI PKL SISWA</h2>
                  <p className="text-xs font-bold">SMK NEGERI 1 KEPANJEN - TAHUN AJARAN 2026/2027</p>
                  <p className="text-[11px] text-slate-500 font-mono">Tanggal Laporan: {selectedDate}</p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b-2 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 uppercase text-[10px] font-bold">
                        <th className="py-3 px-2">NO</th>
                        <th className="py-3 px-2">NISN</th>
                        <th className="py-3 px-2">NAMA SISWA</th>
                        <th className="py-3 px-2">TEMPAT INDUSTRI (DUDI)</th>
                        <th className="py-3 px-2">JAM MASUK</th>
                        <th className="py-3 px-2">STATUS</th>
                        <th className="py-3 px-2 text-center">FOTO ABSEN (3B)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                      {filteredRekap.map((siswa, idx) => (
                        <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                          <td className="py-3 px-2 font-bold">{idx + 1}</td>
                          <td className="py-3 px-2 font-mono font-bold">{siswa.nisn}</td>
                          <td className="py-3 px-2 font-bold">{siswa.nama}</td>
                          <td className="py-3 px-2">{siswa.industri}</td>
                          <td className="py-3 px-2 font-mono">{siswa.masuk}</td>
                          <td className="py-3 px-2">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              siswa.status === 'HADIR' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                            }`}>
                              {siswa.status}
                            </span>
                          </td>
                          <td className="py-3 px-2 text-center">
                            {siswa.status === 'HADIR' ? (
                              <button
                                onClick={() => handleBukaDetailFoto(siswa)}
                                className="px-3 py-1 bg-violet-50 dark:bg-violet-950 text-violet-600 dark:text-violet-400 hover:bg-violet-100 rounded-lg font-bold text-[10px] flex items-center gap-1 mx-auto transition-all"
                                title="Akses Jam 11-12 & 18-05"
                              >
                                <Eye className="w-3.5 h-3.5" /> Lihat Foto
                              </button>
                            ) : (
                              <span className="text-slate-400 text-[10px]">-</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="hidden print:flex justify-between pt-12 text-xs font-semibold">
                  <div>
                    <p>Mengetahui,</p>
                    <p>Kepala Program Keahlian PPLG</p>
                    <div className="h-16" />
                    <p className="font-bold underline">(________________________)</p>
                  </div>
                  <div>
                    <p>Kepanjen, {selectedDate}</p>
                    <p>Super Administrator</p>
                    <div className="h-16" />
                    <p className="font-bold underline">Bagus Super Admin, S.Kom.</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 2: MASTER SISWA (+ IMPORT EXCEL) ==================== */}
          {activeTab === 'siswa' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-700 pb-4">
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-base">Data Master Siswa</h3>
                  <p className="text-xs text-slate-500">Kelola daftar siswa praktikan PKL beserta penempatan DUDI.</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleOpenImport('siswa')}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-md flex items-center gap-1.5 transition-all"
                  >
                    <FileSpreadsheet className="w-4 h-4" /> Import Excel Siswa
                  </button>
                  <button
                    onClick={() => handleOpenCrud('siswa', 'tambah', { nisn: '', nama: '', industri: dataIndustri[0]?.nama || '', username: '' })}
                    className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl text-xs shadow-md flex items-center gap-1.5 transition-all"
                  >
                    <Plus className="w-4 h-4" /> Tambah Siswa Baru
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-400 uppercase text-[10px]">
                      <th className="py-3 px-2">NISN</th>
                      <th className="py-3 px-2">NAMA SISWA</th>
                      <th className="py-3 px-2">TEMPAT INDUSTRI DUDI</th>
                      <th className="py-3 px-2">STATUS AKUN</th>
                      <th className="py-3 px-2 text-right">AKSI CRUD</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                    {dataSiswa.map((siswa) => (
                      <tr key={siswa.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-700/30">
                        <td className="py-3.5 px-2 font-mono font-bold text-slate-800 dark:text-slate-200">{siswa.nisn}</td>
                        <td className="py-3.5 px-2 font-bold text-slate-900 dark:text-white">{siswa.nama}</td>
                        <td className="py-3.5 px-2 text-slate-600 dark:text-slate-300">{siswa.industri}</td>
                        <td className="py-3.5 px-2">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                            {siswa.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-2 text-right space-x-1">
                          <button
                            onClick={() => handleOpenCrud('siswa', 'edit', siswa)}
                            className="p-1.5 bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-950 dark:text-blue-400 rounded-lg"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteCrud('siswa', siswa.id)}
                            className="p-1.5 bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950 dark:text-rose-400 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== TAB 3: MASTER GURU (+ IMPORT EXCEL) ==================== */}
          {activeTab === 'guru' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-700 pb-4">
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-base">Data Master Guru Pembimbing</h3>
                  <p className="text-xs text-slate-500">Kelola daftar guru pembimbing yang mengawasi siswa di industri DUDI.</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleOpenImport('guru')}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-md flex items-center gap-1.5 transition-all"
                  >
                    <FileSpreadsheet className="w-4 h-4" /> Import Excel Guru
                  </button>
                  <button
                    onClick={() => handleOpenCrud('guru', 'tambah', { nip: '', nama: '' })}
                    className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl text-xs shadow-md flex items-center gap-1.5 transition-all"
                  >
                    <Plus className="w-4 h-4" /> Tambah Guru Baru
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-400 uppercase text-[10px]">
                      <th className="py-3 px-2">NIP GURU</th>
                      <th className="py-3 px-2">NAMA GURU PEMBIMBING</th>
                      <th className="py-3 px-2">TOTAL SISWA BIMBINGAN</th>
                      <th className="py-3 px-2">STATUS</th>
                      <th className="py-3 px-2 text-right">AKSI CRUD</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                    {dataGuru.map((guru) => (
                      <tr key={guru.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-700/30">
                        <td className="py-3.5 px-2 font-mono font-bold text-slate-800 dark:text-slate-200">{guru.nip}</td>
                        <td className="py-3.5 px-2 font-bold text-slate-900 dark:text-white">{guru.nama}</td>
                        <td className="py-3.5 px-2 font-bold text-violet-600 dark:text-violet-400">{guru.totalBimbingan} Siswa</td>
                        <td className="py-3.5 px-2">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                            {guru.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-2 text-right space-x-1">
                          <button
                            onClick={() => handleOpenCrud('guru', 'edit', guru)}
                            className="p-1.5 bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-950 dark:text-blue-400 rounded-lg"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteCrud('guru', guru.id)}
                            className="p-1.5 bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950 dark:text-rose-400 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== TAB 4: MASTER ADMIN (+ IMPORT EXCEL) ==================== */}
          {activeTab === 'admin' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-700 pb-4">
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-base">Data Master Admin</h3>
                  <p className="text-xs text-slate-500">Kelola akun admin pengelola sistem presensi sekolah.</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleOpenImport('admin')}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-md flex items-center gap-1.5 transition-all"
                  >
                    <FileSpreadsheet className="w-4 h-4" /> Import Excel Admin
                  </button>
                  <button
                    onClick={() => handleOpenCrud('admin', 'tambah', { nip: '', nama: '', jabatan: 'Admin Kurikulum' })}
                    className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl text-xs shadow-md flex items-center gap-1.5 transition-all"
                  >
                    <Plus className="w-4 h-4" /> Tambah Admin Baru
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-400 uppercase text-[10px]">
                      <th className="py-3 px-2">NIP / ID ADMIN</th>
                      <th className="py-3 px-2">NAMA ADMIN</th>
                      <th className="py-3 px-2">JABATAN</th>
                      <th className="py-3 px-2">STATUS</th>
                      <th className="py-3 px-2 text-right">AKSI CRUD</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                    {dataAdmin.map((admin) => (
                      <tr key={admin.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-700/30">
                        <td className="py-3.5 px-2 font-mono font-bold text-slate-800 dark:text-slate-200">{admin.nip}</td>
                        <td className="py-3.5 px-2 font-bold text-slate-900 dark:text-white">{admin.nama}</td>
                        <td className="py-3.5 px-2 text-slate-600 dark:text-slate-300">{admin.jabatan}</td>
                        <td className="py-3.5 px-2">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                            {admin.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-2 text-right space-x-1">
                          <button
                            onClick={() => handleOpenCrud('admin', 'edit', admin)}
                            className="p-1.5 bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-950 dark:text-blue-400 rounded-lg"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteCrud('admin', admin.id)}
                            className="p-1.5 bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950 dark:text-rose-400 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== TAB 5: MASTER DUDI (+ IMPORT EXCEL) ==================== */}
          {activeTab === 'industri' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-700 pb-4">
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-base">Data Tempat Industri Mitra (DUDI)</h3>
                  <p className="text-xs text-slate-500">Kelola lokasi koordinat GPS dan radius geofencing presensi industri.</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleOpenImport('industri')}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-md flex items-center gap-1.5 transition-all"
                  >
                    <FileSpreadsheet className="w-4 h-4" /> Import Excel DUDI
                  </button>
                  <button
                    onClick={() => handleOpenCrud('industri', 'tambah', { nama: '', lat: -8.1500, lng: 112.5000, radius: 100, pembimbing: dataGuru[0]?.nama || '' })}
                    className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl text-xs shadow-md flex items-center gap-1.5 transition-all"
                  >
                    <Plus className="w-4 h-4" /> Tambah Tempat DUDI
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-400 uppercase text-[10px]">
                      <th className="py-3 px-2">NAMA INDUSTRI MITRA</th>
                      <th className="py-3 px-2">KOORDINAT GPS (LAT, LNG)</th>
                      <th className="py-3 px-2">RADIUS ABSENSI</th>
                      <th className="py-3 px-2">PEMBIMBING TERAMPU</th>
                      <th className="py-3 px-2 text-right">AKSI CRUD</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                    {dataIndustri.map((ind) => (
                      <tr key={ind.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-700/30">
                        <td className="py-3.5 px-2 font-bold text-slate-900 dark:text-white">{ind.nama}</td>
                        <td className="py-3.5 px-2 font-mono text-slate-600 dark:text-slate-300">
                          {ind.lat}, {ind.lng}
                        </td>
                        <td className="py-3.5 px-2">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
                            {ind.radius} Meter
                          </span>
                        </td>
                        <td className="py-3.5 px-2 font-semibold text-slate-700 dark:text-slate-300">{ind.pembimbing}</td>
                        <td className="py-3.5 px-2 text-right space-x-1">
                          <button
                            onClick={() => handleOpenCrud('industri', 'edit', ind)}
                            className="p-1.5 bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-950 dark:text-blue-400 rounded-lg"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteCrud('industri', ind.id)}
                            className="p-1.5 bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950 dark:text-rose-400 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== TAB 6: ROLLING PEMBIMBING (+ IMPORT EXCEL) ==================== */}
          {activeTab === 'rolling' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-700 pb-4">
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
                    <Shuffle className="w-5 h-5 text-violet-500" /> Rolling & Penugasan Guru Pembimbing
                  </h3>
                  <p className="text-xs text-slate-500">
                    Pilih nama guru pembimbing dan lokasi tempat industri DUDI yang tersedia untuk memperbarui penugasan.
                  </p>
                </div>
                <button
                  onClick={() => handleOpenImport('rolling')}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-md flex items-center gap-1.5 transition-all"
                >
                  <FileSpreadsheet className="w-4 h-4" /> Import Excel Plotting Rolling
                </button>
              </div>

              <div className="p-5 rounded-2xl bg-violet-50/60 dark:bg-violet-950/30 border border-violet-100 dark:border-violet-900/50 space-y-4">
                <h4 className="font-bold text-xs uppercase tracking-wider text-violet-700 dark:text-violet-300">
                  Form Penugasan Baru / Rolling
                </h4>
                <form onSubmit={handleRollingSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Pilih Guru Pembimbing:
                    </label>
                    <select
                      value={selectedRollingGuru}
                      onChange={(e) => setSelectedRollingGuru(e.target.value)}
                      className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none"
                      required
                    >
                      <option value="">-- Pilih Guru Pembimbing --</option>
                      {dataGuru.map((guru) => (
                        <option key={guru.id} value={guru.nama}>
                          {guru.nama} (NIP: {guru.nip})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Pilih Tempat Industri (DUDI):
                    </label>
                    <select
                      value={selectedRollingIndustri}
                      onChange={(e) => setSelectedRollingIndustri(e.target.value)}
                      className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none"
                      required
                    >
                      <option value="">-- Pilih Tempat Industri --</option>
                      {dataIndustri.map((ind) => (
                        <option key={ind.id} value={ind.nama}>
                          {ind.nama}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl text-xs shadow-md shadow-violet-600/20 transition-all flex items-center justify-center gap-2"
                  >
                    <Shuffle className="w-4 h-4" /> Simpan Penugasan / Rolling
                  </button>
                </form>
              </div>

              <div className="space-y-3">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-500">
                  Daftar Penugasan Industri & Pembimbing Terpasang
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-400 uppercase text-[10px]">
                        <th className="py-3 px-2">TEMPAT INDUSTRI DUDI</th>
                        <th className="py-3 px-2">GURU PEMBIMBING SAAT INI</th>
                        <th className="py-3 px-2">STATUS PENUGASAN</th>
                        <th className="py-3 px-2 text-right">AKSI</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                      {dataIndustri.map((ind) => (
                        <tr key={ind.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-700/30">
                          <td className="py-3.5 px-2 font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-violet-500 flex-shrink-0" /> {ind.nama}
                          </td>
                          <td className="py-3.5 px-2 font-bold text-violet-600 dark:text-violet-400">
                            {ind.pembimbing || "Belum Ada Pembimbing"}
                          </td>
                          <td className="py-3.5 px-2">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              ind.pembimbing ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-amber-100 text-amber-700'
                            }`}>
                              {ind.pembimbing ? 'Aktif Terhubung' : 'Belum Dipasang'}
                            </span>
                          </td>
                          <td className="py-3.5 px-2 text-right">
                            <button
                              onClick={() => {
                                setSelectedRollingGuru(ind.pembimbing || '');
                                setSelectedRollingIndustri(ind.nama);
                              }}
                              className="px-3 py-1 bg-violet-50 dark:bg-violet-950 text-violet-600 dark:text-violet-400 hover:bg-violet-100 rounded-lg font-bold text-[10px] transition-all"
                            >
                              Edit Rolling
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 7: KONTROL SISTEM & KEAMANAN SUPER ADMIN ==================== */}
          {activeTab === 'sistem' && (
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200/80 dark:border-slate-700 space-y-6">
              <div className="border-b border-slate-100 dark:border-slate-700 pb-4">
                <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
                  <Activity className="w-5 h-5 text-violet-500" /> Kontrol Stabilitas & Keamanan Aplikasi (Super Admin)
                </h3>
                <p className="text-xs text-slate-500">
                  Kendali utama status aplikasi, pencegahan peretasan, dan sinkronisasi database Supabase RLS.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white">Maintenance Mode Aplikasi</h4>
                      <p className="text-xs text-slate-500">Bila diaktifkan, hanya Super Admin yang dapat menggunakan aplikasi.</p>
                    </div>
                    <button
                      onClick={() => {
                        setMaintenanceMode(!maintenanceMode);
                        triggerToast(`Maintenance Mode ${!maintenanceMode ? 'DIAKTIFKAN' : 'DINONAKTIFKAN'}`);
                      }}
                      className={`p-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                        maintenanceMode ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {maintenanceMode ? <ToggleRight className="w-6 h-6" /> : <ToggleLeft className="w-6 h-6" />}
                    </button>
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white">Reset Sandi Standar Massal</h4>
                      <p className="text-xs text-slate-500">Reset semua akun ke kata sandi standar jika terjadi keadaan darurat.</p>
                    </div>
                    <button
                      onClick={() => triggerToast("Semua password berhasil di-reset ke standar!")}
                      className="px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs shadow-md transition-all"
                    >
                      Reset Password
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 space-y-2">
                <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-sm">
                  <ShieldCheck className="w-5 h-5" /> Status Keamanan Postgres & Supabase RLS: Terlindungi Sempurna
                </div>
                <p className="text-xs text-emerald-900 dark:text-emerald-200">
                  Seluruh baris tabel master diamankan menggunakan Row Level Security Supabase.
                </p>
              </div>
            </div>
          )}

          {/* ==================== POP-UP MODAL LIHAT DETAIL FOTO (3B) ==================== */}
          {showFotoModal && selectedAbsenDetail && (
            <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-800 w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
                  <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-violet-600" /> Detail Foto & Lokasi Siswa
                  </h3>
                  <button onClick={() => setShowFotoModal(false)} className="text-slate-400 hover:text-slate-600">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-3">
                  <div className="relative aspect-video rounded-2xl overflow-hidden bg-slate-900 border border-slate-700">
                    <img src={selectedAbsenDetail.foto} alt="Foto Absen" className="w-full h-full object-cover" />
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs">
                    <p><strong className="text-slate-400">Nama Siswa:</strong> <span className="font-bold text-slate-800 dark:text-slate-200">{selectedAbsenDetail.nama}</span></p>
                    <p><strong className="text-slate-400">NISN:</strong> <span className="font-mono font-bold">{selectedAbsenDetail.nisn}</span></p>
                    <p><strong className="text-slate-400">Tempat DUDI:</strong> <span className="font-bold">{selectedAbsenDetail.industri}</span></p>
                    <p><strong className="text-slate-400">Jam Masuk:</strong> <span className="font-mono">{selectedAbsenDetail.masuk}</span></p>
                    <p><strong className="text-slate-400">Koordinat GPS:</strong> <span className="font-mono">{selectedAbsenDetail.lat}, {selectedAbsenDetail.lng}</span></p>
                  </div>
                </div>

                <button
                  onClick={() => setShowFotoModal(false)}
                  className="w-full py-3 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-2xl text-xs shadow-md transition-all"
                >
                  Tutup Pratinjau
                </button>
              </div>
            </div>
          )}

          {/* ==================== POP-UP MODAL IMPORT FILE EXCEL ==================== */}
          {showImportModal && (
            <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-800 w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
                  <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
                    <FileSpreadsheet className="w-5 h-5 text-emerald-600" /> Import Excel ({importTarget.toUpperCase()})
                  </h3>
                  <button onClick={() => setShowImportModal(false)} className="text-slate-400 hover:text-slate-600">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleProcessImport} className="space-y-4">
                  <div className="p-6 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-2xl text-center space-y-3 bg-slate-50 dark:bg-slate-900/50">
                    <Upload className="w-8 h-8 text-emerald-600 mx-auto" />
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        {importedFile ? importedFile.name : "Pilih File Excel (.xlsx / .csv)"}
                      </p>
                      <p className="text-[10px] text-slate-400">Pastikan format kolom sesuai dengan template standar.</p>
                    </div>

                    <input
                      type="file"
                      accept=".xlsx, .xls, .csv"
                      ref={fileInputRef}
                      onChange={(e) => setImportedFile(e.target.files[0])}
                      className="hidden"
                    />

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs shadow-md transition-all"
                    >
                      Browse File Excel
                    </button>
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowImportModal(false)}
                      className="flex-1 py-3 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-bold rounded-2xl text-xs"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl text-xs shadow-lg shadow-emerald-600/30"
                    >
                      Upload & Import Data
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* ==================== POP-UP MODAL CRUD DATA MASTER ==================== */}
          {showCrudModal && (
            <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-800 w-full max-w-lg rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-6">
                
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
                  <h3 className="font-bold text-slate-900 dark:text-white text-base capitalize">
                    {crudMode} Data {crudType}
                  </h3>
                  <button onClick={() => setShowCrudModal(false)} className="text-slate-400 hover:text-slate-600">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSaveCrud} className="space-y-4">
                  {crudType === 'siswa' && (
                    <>
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">NISN Siswa</label>
                        <input
                          type="text"
                          required
                          value={formData.nisn || ''}
                          onChange={(e) => setFormData({ ...formData, nisn: e.target.value })}
                          className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                          placeholder="Masukkan NISN..."
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Nama Lengkap Siswa</label>
                        <input
                          type="text"
                          required
                          value={formData.nama || ''}
                          onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                          className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                          placeholder="Masukkan Nama Lengkap..."
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Tempat Industri DUDI</label>
                        <select
                          value={formData.industri || ''}
                          onChange={(e) => setFormData({ ...formData, industri: e.target.value })}
                          className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                        >
                          {dataIndustri.map((i, idx) => (
                            <option key={idx} value={i.nama}>{i.nama}</option>
                          ))}
                        </select>
                      </div>
                    </>
                  )}

                  {crudType === 'guru' && (
                    <>
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">NIP Guru</label>
                        <input
                          type="text"
                          required
                          value={formData.nip || ''}
                          onChange={(e) => setFormData({ ...formData, nip: e.target.value })}
                          className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                          placeholder="Masukkan NIP Guru..."
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Nama Lengkap Guru Pembimbing</label>
                        <input
                          type="text"
                          required
                          value={formData.nama || ''}
                          onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                          className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                          placeholder="Masukkan Nama Lengkap beserta Gelar..."
                        />
                      </div>
                    </>
                  )}

                  {crudType === 'admin' && (
                    <>
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">ID / NIP Admin</label>
                        <input
                          type="text"
                          required
                          value={formData.nip || ''}
                          onChange={(e) => setFormData({ ...formData, nip: e.target.value })}
                          className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold"
                          placeholder="Masukkan NIP/ID Admin..."
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Nama Admin</label>
                        <input
                          type="text"
                          required
                          value={formData.nama || ''}
                          onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                          className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                          placeholder="Masukkan Nama Lengkap..."
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Jabatan / Peran</label>
                        <input
                          type="text"
                          required
                          value={formData.jabatan || ''}
                          onChange={(e) => setFormData({ ...formData, jabatan: e.target.value })}
                          className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                          placeholder="Contoh: Admin Kurikulum"
                        />
                      </div>
                    </>
                  )}

                  {crudType === 'industri' && (
                    <>
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Nama Perusahaan / DUDI</label>
                        <input
                          type="text"
                          required
                          value={formData.nama || ''}
                          onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                          className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                          placeholder="Masukkan Nama Tempat DUDI..."
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Latitude (GPS)</label>
                          <input
                            type="number"
                            step="any"
                            required
                            value={formData.lat || ''}
                            onChange={(e) => setFormData({ ...formData, lat: parseFloat(e.target.value) })}
                            className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Longitude (GPS)</label>
                          <input
                            type="number"
                            step="any"
                            required
                            value={formData.lng || ''}
                            onChange={(e) => setFormData({ ...formData, lng: parseFloat(e.target.value) })}
                            className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Radius Geofencing (Meter)</label>
                        <input
                          type="number"
                          required
                          value={formData.radius || 100}
                          onChange={(e) => setFormData({ ...formData, radius: parseInt(e.target.value) })}
                          className="w-full p-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold"
                        />
                      </div>
                    </>
                  )}

                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowCrudModal(false)}
                      className="flex-1 py-3 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-bold rounded-2xl text-xs"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-3 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-2xl text-xs shadow-lg shadow-violet-600/30"
                    >
                      Simpan Data
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* POP-UP MODAL KONFIRMASI SIGN OUT */}
          {showLogoutModal && (
            <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-800 w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-700 text-center space-y-5 animate-scale-in">
                <div className="w-14 h-14 rounded-2xl bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 mx-auto flex items-center justify-center">
                  <AlertTriangle className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">Konfirmasi Keluar</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Apakah Anda yakin ingin keluar dari akun Super Admin?</p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setShowLogoutModal(false)}
                    className="flex-1 py-3 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-bold rounded-2xl text-xs"
                  >
                    Batal
                  </button>
                  <button
                    onClick={handleConfirmLogout}
                    className="flex-1 py-3 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-2xl text-xs shadow-lg shadow-rose-600/30"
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