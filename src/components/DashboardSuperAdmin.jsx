import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { 
  FileText, Users, GraduationCap, Briefcase, RefreshCw, 
  Printer, Eye, Search, LogOut, Calendar, ShieldCheck, Building2, 
  X, Filter, Plus, Edit2, Trash2, MapPin, CheckCircle2, XCircle, School,
  Navigation, Save, Settings, Upload, FileSpreadsheet, Clock, Camera, Lock,
  UserCheck, AlertTriangle, Layers
} from 'lucide-react';

// HELPER WARNA JURUSAN DINAMIS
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

// DEFAULT FALLBACK PENGATURAN SISTEM
const DEFAULT_SETTINGS = {
  absen_start: '07:00',
  absen_end: '17:00',
  guru_photo_access_start: '08:00',
  guru_photo_access_end: '18:00'
};

export default function DashboardSuperAdmin({ session, onLogout }) {
  const [activeTab, setActiveTab] = useState('rekap'); 

  const [superAdminDetail] = useState({
    nama: session?.nama || 'Super Admin Utama',
    email: session?.email || 'superadmin@smkn1kepanjen.sch.id'
  });

  // State Master Data
  const [siswaList, setSiswaList] = useState([]);
  const [guruList, setGuruList] = useState([]);
  const [dudiList, setDudiList] = useState([]);
  const [jurusanList, setJurusanList] = useState([]);
  const [kelasList, setKelasList] = useState([]);
  const [rollingList, setRollingList] = useState([]);
  const [userList, setUserList] = useState([]);
  const [absensiLogs, setAbsensiLogs] = useState([]);
  
  // State App Setting
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [savingSection, setSavingSection] = useState(null);
  const [loading, setLoading] = useState(true);
  const [userFetchError, setUserFetchError] = useState(null);

  // State Filter Rekap
  const todayStr = new Date().toISOString().split('T')[0];
  const [filterTanggal, setFilterTanggal] = useState(todayStr);
  const [filterDudi, setFilterDudi] = useState('SEMUA');
  const [filterStatus, setFilterStatus] = useState('SEMUA');
  const [filterQuery, setFilterQuery] = useState('');

  // State Search per Menu
  const [searchSiswa, setSearchSiswa] = useState('');
  const [searchKelas, setSearchKelas] = useState('');
  const [searchJurusan, setSearchJurusan] = useState('');
  const [searchGuru, setSearchGuru] = useState('');
  const [searchIndustri, setSearchIndustri] = useState('');
  const [searchRolling, setSearchRolling] = useState('');
  const [searchUser, setSearchUser] = useState('');

  // State Statistik 6 Kotak
  const [stats, setStats] = useState({
    totalSiswa: 0,
    belumAbsenHariIni: 0,
    hadirHariIni: 0,
    izinHariIni: 0,
    sakitHariIni: 0,
    alphaHariIni: 0
  });

  // State Modal
  const [modalType, setModalType] = useState(null); 
  const [importTarget, setImportTarget] = useState(''); 
  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedDetailItem, setSelectedDetailItem] = useState(null);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [gettingGps, setGettingGps] = useState(false);
  const [csvText, setCsvText] = useState('');

  // Form States CRUD
  const [formSiswa, setFormSiswa] = useState({ id: '', nisn: '', nama_lengkap: '', id_kelas: '', id_jurusan: '', id_industri: '' });
  const [formKelas, setFormKelas] = useState({ id: '', nama_kelas: '' });
  const [formJurusan, setFormJurusan] = useState({ id: '', nama_jurusan: '' });
  const [formGuru, setFormGuru] = useState({ id: '', nip: '', nama_lengkap: '', username: '', password: '' });
  const [formIndustri, setFormIndustri] = useState({ id: '', nama_industri: '', alamat: '', latitude: '', longitude: '', radius_meter: 100 });
  const [formRolling, setFormRolling] = useState({ id: '', id_guru: '', id_siswa: '', id_industri: '', tahun_ajaran: '2026/2027' });
  const [formUser, setFormUser] = useState({ id: '', username: '', password: '', nama_lengkap: '', role: 'admin' });

  useEffect(() => {
    fetchAllMasterData();
    fetchAppSettings();
    fetchUserData();
  }, []);

  useEffect(() => {
    fetchAbsensiByFilter();
  }, [filterTanggal]);

  useEffect(() => {
    if (activeTab === 'user') {
      fetchUserData();
    }
  }, [activeTab]);

  useEffect(() => {
    const rawAllProcessed = getRawProcessedRekap();
    
    let countHadir = 0;
    let countIzin = 0;
    let countSakit = 0;
    let countAlpha = 0;
    let countBelum = 0;

    rawAllProcessed.forEach(item => {
      if (item.status === 'HADIR') countHadir++;
      else if (item.status === 'IZIN') countIzin++;
      else if (item.status === 'SAKIT') countSakit++;
      else if (item.status === 'ALPHA') countAlpha++;
      else countBelum++;
    });

    setStats({
      totalSiswa: siswaList.length,
      belumAbsenHariIni: countBelum,
      hadirHariIni: countHadir,
      izinHariIni: countIzin,
      sakitHariIni: countSakit,
      alphaHariIni: countAlpha
    });
  }, [siswaList, absensiLogs]);

  // ---------------- 1. FETCH SEMUA DATA ----------------
  const fetchAllMasterData = async () => {
    setLoading(true);
    try {
      const [
        { data: sData }, 
        { data: gData }, 
        { data: dData }, 
        { data: jData },
        { data: kData },
        { data: rData }
      ] = await Promise.all([
        supabase.from('tb_siswa').select('*, tb_jurusan(nama_jurusan), tb_industri(nama_industri), tb_kelas(nama_kelas)').order('nama_lengkap'),
        supabase.from('tb_guru').select('*').order('nama_lengkap'),
        supabase.from('tb_industri').select('*').order('nama_industri'),
        supabase.from('tb_jurusan').select('*').order('nama_jurusan'),
        supabase.from('tb_kelas').select('*').order('id'),
        supabase.from('tb_guru_rolling').select('*, tb_guru(nama_lengkap), tb_siswa(nama_lengkap, nisn), tb_industri(nama_industri)')
      ]);

      if (sData) setSiswaList(sData);
      if (gData) setGuruList(gData);
      if (dData) setDudiList(dData);
      if (jData) setJurusanList(jData);
      if (kData) setKelasList(kData);
      if (rData) setRollingList(rData);

    } catch (err) {
      console.error("Fetch All Data Error:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchUserData = async () => {
    setUserFetchError(null);
    try {
      const { data, error } = await supabase
        .from('tb_user')
        .select('*');

      if (error) {
        console.error("Fetch User Error:", error);
        setUserFetchError(error.message);
        return;
      }

      if (data) {
        setUserList(data);
      }
    } catch (err) {
      console.error("Fetch User Exception:", err);
      setUserFetchError(err.message);
    }
  };

  const fetchAppSettings = async () => {
    try {
      const { data, error } = await supabase.from('tb_app_setting').select('*');
      if (error) {
        console.error("Fetch App Settings Error:", error);
        return;
      }
      if (data && data.length > 0) {
        const newSet = { ...DEFAULT_SETTINGS };
        data.forEach(item => {
          if (item.key && item.value !== undefined) {
            newSet[item.key] = item.value;
          }
        });
        setSettings(newSet);
      }
    } catch (err) {
      console.error("Fetch App Settings Exception:", err);
    }
  };

  const fetchAbsensiByFilter = async () => {
    try {
      const { data: absData, error } = await supabase
        .from('tb_absensi_siswa')
        .select(`
          *,
          tb_siswa ( id, nisn, nama_lengkap, id_industri, tb_jurusan ( nama_jurusan ), tb_industri ( nama_industri ), tb_kelas ( nama_kelas ) )
        `)
        .eq('tanggal', filterTanggal);

      if (error) throw error;
      setAbsensiLogs(absData || []);
    } catch (err) {
      console.error("Fetch Absensi Error:", err);
    }
  };

  // ---------------- 2. HANDLER PENGATURAN SISTEM ----------------
  const handleSaveSettingsGroup = async (keys, sectionName) => {
    setSavingSection(sectionName);
    setMsg({ type: '', text: '' });
    try {
      const payload = keys.map(k => ({
        key: k,
        value: settings[k] || '',
        keterangan: k.includes('absen_') 
          ? (k.includes('start') ? 'Jam mulai presensi siswa' : 'Jam batas akhir presensi siswa')
          : (k.includes('start') ? 'Jam mulai guru pembimbing bisa mengakses detail foto presensi' : 'Jam batas akhir guru pembimbing bisa mengakses detail foto presensi')
      }));

      const { error } = await supabase.from('tb_app_setting').upsert(payload, { onConflict: 'key' });
      if (error) throw error;

      setMsg({ type: 'success', text: `Pengaturan ${sectionName === 'siswa' ? 'Jam Presensi Siswa' : 'Akses Foto Guru & Admin'} berhasil disimpan!` });
      fetchAppSettings();
    } catch (err) {
      console.error("Save Group Error:", err);
      setMsg({ type: 'error', text: 'Gagal menyimpan pengaturan: ' + err.message });
    } finally {
      setSavingSection(null);
    }
  };

  // ---------------- 3. HANDLER IMPORT DATA BULK ----------------
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      setCsvText(evt.target.result);
    };
    reader.readAsText(file);
  };

  const handleExecuteImport = async () => {
    if (!csvText.trim()) {
      alert("Silakan pilih file CSV/Excel atau tempelkan teks format CSV.");
      return;
    }

    try {
      const lines = csvText.trim().split('\n');
      if (lines.length < 2) {
        alert("Format CSV harus memiliki header di baris pertama dan minimal 1 baris data.");
        return;
      }

      const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
      const records = [];

      for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue;
        const values = lines[i].split(',').map(v => v.trim());
        const rowObj = {};
        headers.forEach((h, idx) => {
          rowObj[h] = values[idx] || '';
        });
        records.push(rowObj);
      }

      let tableName = '';
      if (importTarget === 'siswa') tableName = 'tb_siswa';
      else if (importTarget === 'guru') tableName = 'tb_guru';
      else if (importTarget === 'kelas') tableName = 'tb_kelas';
      else if (importTarget === 'jurusan') tableName = 'tb_jurusan';
      else if (importTarget === 'industri') tableName = 'tb_industri';
      else if (importTarget === 'user') tableName = 'tb_user';

      const { error } = await supabase.from(tableName).insert(records);
      if (error) throw error;

      setMsg({ type: 'success', text: `Berhasil mengimpor ${records.length} data ke ${tableName}!` });
      setModalType(null);
      setCsvText('');
      fetchAllMasterData();
      fetchUserData();
    } catch (err) {
      console.error("Import Error:", err);
      setMsg({ type: 'error', text: 'Gagal import data: ' + err.message });
    }
  };

  // ---------------- 4. HANDLER CRUD USER (tb_user) ----------------
  const openModalUser = (user = null) => {
    if (user) {
      setIsEditMode(true);
      setFormUser({
        id: user.id,
        username: user.username || '',
        password: '',
        nama_lengkap: user.nama_lengkap || '',
        role: user.role || 'admin'
      });
    } else {
      setIsEditMode(false);
      setFormUser({ id: '', username: '', password: '', nama_lengkap: '', role: 'admin' });
    }
    setModalType('user');
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const payload = {
        username: formUser.username.trim(),
        nama_lengkap: formUser.nama_lengkap.trim(),
        role: formUser.role
      };

      if (formUser.password) {
        payload.password = formUser.password;
      }

      if (isEditMode) {
        const { error } = await supabase.from('tb_user').update(payload).eq('id', formUser.id);
        if (error) throw error;
        setMsg({ type: 'success', text: 'Data User berhasil diperbarui!' });
      } else {
        if (!formUser.password) {
          alert("Password wajib diisi untuk user baru!");
          return;
        }
        const { error } = await supabase.from('tb_user').insert([payload]);
        if (error) throw error;
        setMsg({ type: 'success', text: 'User baru berhasil ditambahkan!' });
      }

      setModalType(null);
      fetchUserData();
    } catch (err) {
      console.error("Save User Error:", err);
      setMsg({ type: 'error', text: 'Gagal menyimpan data user: ' + err.message });
    }
  };

  const handleDeleteUser = async (id, username) => {
    if (!window.confirm(`Yakin ingin menghapus user ${username}?`)) return;
    try {
      const { error } = await supabase.from('tb_user').delete().eq('id', id);
      if (error) throw error;
      setMsg({ type: 'success', text: `User ${username} berhasil dihapus.` });
      fetchUserData();
    } catch (err) {
      console.error("Delete User Error:", err);
      setMsg({ type: 'error', text: 'Gagal menghapus data user.' });
    }
  };

  // ---------------- 5. HANDLER CRUD SISWA ----------------
  const openModalSiswa = (siswa = null) => {
    if (siswa) {
      setIsEditMode(true);
      setFormSiswa({
        id: siswa.id,
        nisn: siswa.nisn || '',
        nama_lengkap: siswa.nama_lengkap || '',
        id_kelas: siswa.id_kelas || (kelasList[0]?.id || ''),
        id_jurusan: siswa.id_jurusan || (jurusanList[0]?.id || ''),
        id_industri: siswa.id_industri || (dudiList[0]?.id || '')
      });
    } else {
      setIsEditMode(false);
      setFormSiswa({
        id: '',
        nisn: '',
        nama_lengkap: '',
        id_kelas: kelasList[0]?.id || '',
        id_jurusan: jurusanList[0]?.id || '',
        id_industri: dudiList[0]?.id || ''
      });
    }
    setModalType('siswa');
  };

  const handleSaveSiswa = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const payload = {
        nisn: formSiswa.nisn,
        nama_lengkap: formSiswa.nama_lengkap,
        id_kelas: formSiswa.id_kelas ? parseInt(formSiswa.id_kelas) : null,
        id_jurusan: formSiswa.id_jurusan ? formSiswa.id_jurusan : null,
        id_industri: formSiswa.id_industri ? formSiswa.id_industri : null
      };

      if (isEditMode) {
        const { error } = await supabase.from('tb_siswa').update(payload).eq('id', formSiswa.id);
        if (error) throw error;
        setMsg({ type: 'success', text: 'Data siswa berhasil diperbarui!' });
      } else {
        const { error } = await supabase.from('tb_siswa').insert([payload]);
        if (error) throw error;
        setMsg({ type: 'success', text: 'Siswa baru berhasil ditambahkan!' });
      }

      setModalType(null);
      fetchAllMasterData();
    } catch (err) {
      console.error("Save Siswa Error:", err);
      setMsg({ type: 'error', text: 'Gagal menyimpan data siswa: ' + err.message });
    }
  };

  const handleDeleteSiswa = async (id, nama) => {
    if (!window.confirm(`Yakin ingin menghapus siswa ${nama}?`)) return;
    try {
      const { error } = await supabase.from('tb_siswa').delete().eq('id', id);
      if (error) throw error;
      setMsg({ type: 'success', text: `Siswa ${nama} berhasil dihapus.` });
      fetchAllMasterData();
    } catch (err) {
      console.error("Delete Siswa Error:", err);
      setMsg({ type: 'error', text: 'Gagal menghapus data siswa.' });
    }
  };

  // ---------------- 6. HANDLER CRUD KELAS ----------------
  const openModalKelas = (kelas = null) => {
    if (kelas) {
      setIsEditMode(true);
      setFormKelas({ id: kelas.id, nama_kelas: kelas.nama_kelas || '' });
    } else {
      setIsEditMode(false);
      setFormKelas({ id: '', nama_kelas: '' });
    }
    setModalType('kelas');
  };

  const handleSaveKelas = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const payload = { nama_kelas: formKelas.nama_kelas.trim() };

      if (isEditMode) {
        const { error } = await supabase.from('tb_kelas').update(payload).eq('id', formKelas.id);
        if (error) throw error;
        setMsg({ type: 'success', text: 'Data kelas berhasil diperbarui!' });
      } else {
        const { error } = await supabase.from('tb_kelas').insert([payload]);
        if (error) throw error;
        setMsg({ type: 'success', text: 'Kelas baru berhasil ditambahkan!' });
      }

      setModalType(null);
      fetchAllMasterData();
    } catch (err) {
      console.error("Save Kelas Error:", err);
      setMsg({ type: 'error', text: 'Gagal menyimpan data kelas: ' + err.message });
    }
  };

  const handleDeleteKelas = async (id, nama) => {
    if (!window.confirm(`Yakin ingin menghapus kelas ${nama}?`)) return;
    try {
      const { error } = await supabase.from('tb_kelas').delete().eq('id', id);
      if (error) throw error;
      setMsg({ type: 'success', text: `Kelas ${nama} berhasil dihapus.` });
      fetchAllMasterData();
    } catch (err) {
      console.error("Delete Kelas Error:", err);
      setMsg({ type: 'error', text: 'Gagal menghapus data kelas.' });
    }
  };

  // ---------------- 7. HANDLER CRUD JURUSAN ----------------
  const openModalJurusan = (jurusan = null) => {
    if (jurusan) {
      setIsEditMode(true);
      setFormJurusan({ id: jurusan.id, nama_jurusan: jurusan.nama_jurusan || '' });
    } else {
      setIsEditMode(false);
      setFormJurusan({ id: '', nama_jurusan: '' });
    }
    setModalType('jurusan');
  };

  const handleSaveJurusan = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const payload = { nama_jurusan: formJurusan.nama_jurusan.trim() };

      if (isEditMode) {
        const { error } = await supabase.from('tb_jurusan').update(payload).eq('id', formJurusan.id);
        if (error) throw error;
        setMsg({ type: 'success', text: 'Data Jurusan berhasil diperbarui!' });
      } else {
        const { error } = await supabase.from('tb_jurusan').insert([payload]);
        if (error) throw error;
        setMsg({ type: 'success', text: 'Jurusan baru berhasil ditambahkan!' });
      }

      setModalType(null);
      fetchAllMasterData();
    } catch (err) {
      console.error("Save Jurusan Error:", err);
      setMsg({ type: 'error', text: 'Gagal menyimpan data jurusan: ' + err.message });
    }
  };

  const handleDeleteJurusan = async (id, nama) => {
    if (!window.confirm(`Yakin ingin menghapus jurusan ${nama}?`)) return;
    try {
      const { error } = await supabase.from('tb_jurusan').delete().eq('id', id);
      if (error) throw error;
      setMsg({ type: 'success', text: `Jurusan ${nama} berhasil dihapus.` });
      fetchAllMasterData();
    } catch (err) {
      console.error("Delete Jurusan Error:", err);
      setMsg({ type: 'error', text: 'Gagal menghapus data jurusan.' });
    }
  };

  // ---------------- 8. HANDLER CRUD GURU ----------------
  const openModalGuru = (guru = null) => {
    if (guru) {
      setIsEditMode(true);
      setFormGuru({
        id: guru.id,
        nip: guru.nip || '',
        nama_lengkap: guru.nama_lengkap || '',
        username: guru.username || '',
        password: ''
      });
    } else {
      setIsEditMode(false);
      setFormGuru({ id: '', nip: '', nama_lengkap: '', username: '', password: '' });
    }
    setModalType('guru');
  };

  const handleSaveGuru = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const payload = {
        nip: formGuru.nip,
        nama_lengkap: formGuru.nama_lengkap,
        username: formGuru.username || formGuru.nip
      };
      if (formGuru.password) payload.password = formGuru.password;

      if (isEditMode) {
        const { error } = await supabase.from('tb_guru').update(payload).eq('id', formGuru.id);
        if (error) throw error;
        setMsg({ type: 'success', text: 'Data guru berhasil diperbarui!' });
      } else {
        const { error } = await supabase.from('tb_guru').insert([{ ...payload, password: formGuru.password || '123456' }]);
        if (error) throw error;
        setMsg({ type: 'success', text: 'Guru baru berhasil ditambahkan!' });
      }

      setModalType(null);
      fetchAllMasterData();
    } catch (err) {
      console.error("Save Guru Error:", err);
      setMsg({ type: 'error', text: 'Gagal menyimpan data guru.' });
    }
  };

  const handleDeleteGuru = async (id, nama) => {
    if (!window.confirm(`Yakin ingin menghapus guru ${nama}?`)) return;
    try {
      const { error } = await supabase.from('tb_guru').delete().eq('id', id);
      if (error) throw error;
      setMsg({ type: 'success', text: `Guru ${nama} berhasil dihapus.` });
      fetchAllMasterData();
    } catch (err) {
      console.error("Delete Guru Error:", err);
      setMsg({ type: 'error', text: 'Gagal menghapus data guru.' });
    }
  };

  // ---------------- 9. HANDLER CRUD INDUSTRI ----------------
  const openModalIndustri = (industri = null) => {
    if (industri) {
      setIsEditMode(true);
      setFormIndustri({ 
        id: industri.id, 
        nama_industri: industri.nama_industri || '', 
        alamat: industri.alamat || '',
        latitude: industri.latitude !== null && industri.latitude !== undefined ? String(industri.latitude) : '',
        longitude: industri.longitude !== null && industri.longitude !== undefined ? String(industri.longitude) : '',
        radius_meter: industri.radius_meter || 100
      });
    } else {
      setIsEditMode(false);
      setFormIndustri({ id: '', nama_industri: '', alamat: '', latitude: '', longitude: '', radius_meter: 100 });
    }
    setModalType('industri');
  };

  const handleGetGpsForIndustri = () => {
    if (!navigator.geolocation) {
      alert("Browser Anda tidak mendukung fitur Geolocation GPS.");
      return;
    }
    setGettingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFormIndustri(prev => ({
          ...prev,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6)
        }));
        setGettingGps(false);
        setMsg({ type: 'success', text: 'Koordinat GPS industri berhasil didapatkan!' });
      },
      (err) => {
        console.error("GPS Error:", err);
        setGettingGps(false);
        alert("Gagal mengambil GPS. Pastikan izin akses lokasi di browser diaktifkan.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSaveIndustri = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const latVal = formIndustri.latitude.trim() !== '' ? parseFloat(formIndustri.latitude) : null;
      const longVal = formIndustri.longitude.trim() !== '' ? parseFloat(formIndustri.longitude) : null;
      const radVal = parseInt(formIndustri.radius_meter) || 100;

      const payload = {
        nama_industri: formIndustri.nama_industri.trim(),
        alamat: formIndustri.alamat.trim(),
        latitude: latVal,
        longitude: longVal,
        radius_meter: radVal
      };

      if (isEditMode) {
        const { error } = await supabase.from('tb_industri').update(payload).eq('id', formIndustri.id);
        if (error) throw error;
        setMsg({ type: 'success', text: 'Data Industri berhasil diperbarui!' });
      } else {
        const { error } = await supabase.from('tb_industri').insert([payload]);
        if (error) throw error;
        setMsg({ type: 'success', text: 'Industri baru berhasil ditambahkan!' });
      }

      setModalType(null);
      fetchAllMasterData();
    } catch (err) {
      console.error("Save Industri Error:", err);
      setMsg({ type: 'error', text: 'Gagal menyimpan data Industri: ' + err.message });
    }
  };

  const handleDeleteIndustri = async (id, nama) => {
    if (!window.confirm(`Yakin ingin menghapus industri ${nama}?`)) return;
    try {
      const { error } = await supabase.from('tb_industri').delete().eq('id', id);
      if (error) throw error;
      setMsg({ type: 'success', text: `Industri ${nama} berhasil dihapus.` });
      fetchAllMasterData();
    } catch (err) {
      console.error("Delete Industri Error:", err);
      setMsg({ type: 'error', text: 'Gagal menghapus Industri.' });
    }
  };

  // ---------------- 10. HANDLER ROLLING PEMBIMBING ----------------
  const openModalRolling = (rolling = null) => {
    if (rolling) {
      setIsEditMode(true);
      setFormRolling({
        id: rolling.id,
        id_guru: rolling.id_guru || (guruList[0]?.id || ''),
        id_siswa: rolling.id_siswa || (siswaList[0]?.id || ''),
        id_industri: rolling.id_industri || (dudiList[0]?.id || ''),
        tahun_ajaran: rolling.tahun_ajaran || '2026/2027'
      });
    } else {
      setIsEditMode(false);
      setFormRolling({
        id: '',
        id_guru: guruList[0]?.id || '',
        id_siswa: siswaList[0]?.id || '',
        id_industri: dudiList[0]?.id || '',
        tahun_ajaran: '2026/2027'
      });
    }
    setModalType('rolling');
  };

  const handleSaveRolling = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const payload = {
        id_guru: formRolling.id_guru,
        id_siswa: formRolling.id_siswa,
        id_industri: formRolling.id_industri,
        tahun_ajaran: formRolling.tahun_ajaran,
        status_aktif: true
      };

      if (isEditMode) {
        // Proses Update / Edit Data
        const { error } = await supabase.from('tb_guru_rolling').update(payload).eq('id', formRolling.id);
        if (error) throw error;
        setMsg({ type: 'success', text: 'Mapping rolling pembimbing berhasil diperbarui!' });
      } else {
        // Proses Insert / Tambah Data Baru
        const { error } = await supabase.from('tb_guru_rolling').insert([payload]);
        if (error) throw error;
        setMsg({ type: 'success', text: 'Mapping rolling pembimbing berhasil disimpan!' });
      }

      setModalType(null);
      fetchAllMasterData();
    } catch (err) {
      console.error("Save Rolling Error:", err);
      setMsg({ type: 'error', text: 'Gagal menyimpan pemetaan rolling.' });
    }
  };

  const handleDeleteRolling = async (id) => {
    if (!window.confirm('Yakin ingin menghapus mapping rolling ini?')) return;
    try {
      const { error } = await supabase.from('tb_guru_rolling').delete().eq('id', id);
      if (error) throw error;
      setMsg({ type: 'success', text: 'Mapping rolling berhasil dihapus.' });
      fetchAllMasterData();
    } catch (err) {
      console.error("Delete Rolling Error:", err);
      setMsg({ type: 'error', text: 'Gagal menghapus rolling.' });
    }
  };

  // OLAH DATA PRESENSI MENTAH SISWA
  const getRawProcessedRekap = () => {
    const absMap = {};
    absensiLogs.forEach(a => { if (a.id_siswa) absMap[a.id_siswa] = a; });

    return siswaList.map(s => {
      const ab = absMap[s.id];
      const dudiNama = (Array.isArray(s.tb_industri) ? s.tb_industri[0]?.nama_industri : s.tb_industri?.nama_industri) || 'PT. Bagus Java IT Next Gen';
      const jurusanNama = (Array.isArray(s.tb_jurusan) ? s.tb_jurusan[0]?.nama_jurusan : s.tb_jurusan?.nama_jurusan) || 'Rekayasa Perangkat Lunak';
      const kelasNama = (Array.isArray(s.tb_kelas) ? s.tb_kelas[0]?.nama_kelas : s.tb_kelas?.nama_kelas) || 'XI RPL 1';

      // Ambil status mentah
      const rawSt = ab ? (ab.status || '').toUpperCase() : '';

      // Set status persetujuan dari DB
      let statusPersetujuan = ab?.status_konfirmasi || ab?.status_approval || ab?.status_persetujuan || 'DISETUJUI';

      // FIX BYPASS: Auto DISETUJUI khusus jika statusnya HADIR (WFO/WFA) supaya tidak tampil MENUNGGU
      if (rawSt === 'HADIR' && statusPersetujuan === 'MENUNGGU') {
        statusPersetujuan = 'DISETUJUI';
      }

      let finalStatus = 'BELUM ABSEN';
      if (ab) {
        if (statusPersetujuan === 'DITOLAK') {
          finalStatus = 'ALPHA';
        } else {
          finalStatus = rawSt;
        }
      }

      return {
        id: s.id,
        nisn: s.nisn || '-',
        nama: s.nama_lengkap || 'Tanpa Nama',
        kelas: kelasNama,
        jurusan: jurusanNama,
        industri: dudiNama,
        jamMasuk: ab?.waktu_masuk ? `${ab.waktu_masuk} WIB` : '-',
        status: finalStatus,
        statusPersetujuan: statusPersetujuan,
        modeKerja: ab?.mode_kerja || 'WFO',
        latitude: ab?.latitude || '-',
        longitude: ab?.longitude || '-',
        waktuMasuk: ab?.waktu_masuk || '-',
        foto: ab?.foto_masuk || ab?.foto_pulang || ab?.foto_izin || ab?.foto || ab?.lampiran || null,
        keterangan: ab?.keterangan || null,
        tanggal: ab?.tanggal || filterTanggal,
        hasAbsenLog: !!ab
      };
    });
  };

  // COMBINED REKAP UTAMA SETELAH FILTER
  const rekapDataFiltered = getRawProcessedRekap().filter(item => {
    if (filterDudi !== 'SEMUA' && item.industri !== filterDudi) return false;
    if (filterStatus !== 'SEMUA' && item.status !== filterStatus) return false;
    if (filterQuery.trim()) {
      const q = filterQuery.toLowerCase();
      return item.nama.toLowerCase().includes(q) || item.nisn.toLowerCase().includes(q) || item.kelas.toLowerCase().includes(q) || item.jurusan.toLowerCase().includes(q);
    }
    return true;
  });

  // FILTERED DATASETS FOR TABULAR SEARCHES
  const filteredSiswaList = siswaList.filter(s => {
    if (!searchSiswa.trim()) return true;
    const q = searchSiswa.toLowerCase();
    const kelasNama = (Array.isArray(s.tb_kelas) ? s.tb_kelas[0]?.nama_kelas : s.tb_kelas?.nama_kelas) || '';
    const jurusanNama = (Array.isArray(s.tb_jurusan) ? s.tb_jurusan[0]?.nama_jurusan : s.tb_jurusan?.nama_jurusan) || '';
    const industriNama = (Array.isArray(s.tb_industri) ? s.tb_industri[0]?.nama_industri : s.tb_industri?.nama_industri) || '';
    return (s.nama_lengkap || '').toLowerCase().includes(q) || 
           (s.nisn || '').toLowerCase().includes(q) ||
           kelasNama.toLowerCase().includes(q) ||
           jurusanNama.toLowerCase().includes(q) ||
           industriNama.toLowerCase().includes(q);
  });

  const filteredKelasList = kelasList.filter(k => {
    if (!searchKelas.trim()) return true;
    return (k.nama_kelas || '').toLowerCase().includes(searchKelas.toLowerCase());
  });

  const filteredJurusanList = jurusanList.filter(j => {
    if (!searchJurusan.trim()) return true;
    return (j.nama_jurusan || '').toLowerCase().includes(searchJurusan.toLowerCase());
  });

  const filteredGuruList = guruList.filter(g => {
    if (!searchGuru.trim()) return true;
    const q = searchGuru.toLowerCase();
    return (g.nama_lengkap || '').toLowerCase().includes(q) ||
           (g.nip || '').toLowerCase().includes(q) ||
           (g.username || '').toLowerCase().includes(q);
  });

  const filteredIndustriList = dudiList.filter(d => {
    if (!searchIndustri.trim()) return true;
    const q = searchIndustri.toLowerCase();
    return (d.nama_industri || '').toLowerCase().includes(q) ||
           (d.alamat || '').toLowerCase().includes(q);
  });

  const filteredRollingList = rollingList.filter(r => {
    if (!searchRolling.trim()) return true;
    const q = searchRolling.toLowerCase();
    const guruNama = (Array.isArray(r.tb_guru) ? r.tb_guru[0]?.nama_lengkap : r.tb_guru?.nama_lengkap) || '';
    const siswaNama = (Array.isArray(r.tb_siswa) ? r.tb_siswa[0]?.nama_lengkap : r.tb_siswa?.nama_lengkap) || '';
    const industriNama = (Array.isArray(r.tb_industri) ? r.tb_industri[0]?.nama_industri : r.tb_industri?.nama_industri) || '';
    return guruNama.toLowerCase().includes(q) ||
           siswaNama.toLowerCase().includes(q) ||
           industriNama.toLowerCase().includes(q) ||
           (r.tahun_ajaran || '').toLowerCase().includes(q);
  });

  const filteredUserList = userList.filter(u => {
    if (!searchUser.trim()) return true;
    const q = searchUser.toLowerCase();
    return (u.username || '').toLowerCase().includes(q) ||
           (u.nama_lengkap || '').toLowerCase().includes(q) ||
           (u.role || '').toLowerCase().includes(q);
  });

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-sans pb-12 transition-colors duration-300 print:bg-white print:p-0">
      
      {/* HEADER SUPER ADMIN */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30 px-4 py-3 shadow-sm print:hidden">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-md font-black">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold text-slate-900 dark:text-white leading-tight">
                DASHBOARD SUPER ADMIN
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                Selamat Datang, <span className="font-bold text-blue-600 dark:text-blue-400">{superAdminDetail.nama}</span>
              </p>
            </div>
          </div>

          <button
            onClick={() => setModalType('logout')}
            className="p-2.5 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50 rounded-xl hover:bg-rose-600 hover:text-white transition-all active:scale-95 flex items-center gap-1.5 text-xs font-bold"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-3 sm:p-6 space-y-5">

        {/* NOTIFIKASI PESAN BERHASIL / GAGAL */}
        {msg.text && (
          <div className={`p-4 rounded-2xl border flex items-center justify-between text-xs font-bold print:hidden ${
            msg.type === 'success' 
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300' 
              : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300'
          }`}>
            <span>{msg.text}</span>
            <button onClick={() => setMsg({ type: '', text: '' })}><X className="w-4 h-4" /></button>
          </div>
        )}

        {/* STATISTIK 6 KOTAK */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 sm:gap-3 print:hidden">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 text-center shadow-sm space-y-1 flex flex-col justify-center min-w-0">
            <div className="text-[9px] sm:text-[10px] font-black uppercase text-slate-400 tracking-tight sm:tracking-wider truncate">TOTAL SISWA</div>
            <div className="text-xl sm:text-3xl font-black text-slate-900 dark:text-white font-mono">{stats.totalSiswa}</div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 text-center shadow-sm space-y-1 flex flex-col justify-center min-w-0">
            <div className="text-[9px] sm:text-[10px] font-black uppercase text-slate-400 tracking-tight sm:tracking-wider truncate">HADIR HARI INI</div>
            <div className="text-xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 font-mono">{stats.hadirHariIni}</div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 text-center shadow-sm space-y-1 flex flex-col justify-center min-w-0">
            <div className="text-[9px] sm:text-[10px] font-black uppercase text-slate-400 tracking-tight sm:tracking-wider truncate">BELUM ABSEN</div>
            <div className="text-xl sm:text-3xl font-black text-rose-600 dark:text-rose-400 font-mono">{stats.belumAbsenHariIni}</div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 text-center shadow-sm space-y-1 flex flex-col justify-center min-w-0">
            <div className="text-[9px] sm:text-[10px] font-black uppercase text-slate-400 tracking-tight sm:tracking-wider truncate">IZIN</div>
            <div className="text-xl sm:text-3xl font-black text-amber-500 font-mono">{stats.izinHariIni}</div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 text-center shadow-sm space-y-1 flex flex-col justify-center min-w-0">
            <div className="text-[9px] sm:text-[10px] font-black uppercase text-slate-400 tracking-tight sm:tracking-wider truncate">SAKIT</div>
            <div className="text-xl sm:text-3xl font-black text-pink-500 font-mono">{stats.sakitHariIni}</div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 text-center shadow-sm space-y-1 flex flex-col justify-center min-w-0">
            <div className="text-[9px] sm:text-[10px] font-black uppercase text-slate-400 tracking-tight sm:tracking-wider truncate">ALPHA</div>
            <div className="text-xl sm:text-3xl font-black text-slate-600 dark:text-slate-400 font-mono">{stats.alphaHariIni}</div>
          </div>
        </div>

        {/* MENU TABS NAVIGASI RESPONSIVE 2 BARIS (DESKTOP/WEB/MOBILE) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-2.5 shadow-sm print:hidden">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
            
            {/* 1. Rekap */}
            <button
              onClick={() => setActiveTab('rekap')}
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all w-full ${
                activeTab === 'rekap' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 bg-slate-50/60 dark:bg-slate-800/40'
              }`}
            >
              <FileText className="w-4 h-4 shrink-0" /> <span className="truncate">Rekap</span>
            </button>

            {/* 2. Siswa */}
            <button
              onClick={() => setActiveTab('siswa')}
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all w-full ${
                activeTab === 'siswa' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 bg-slate-50/60 dark:bg-slate-800/40'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" /> <span className="truncate">Siswa</span>
            </button>

            {/* 3. Kelas */}
            <button
              onClick={() => setActiveTab('kelas')}
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all w-full ${
                activeTab === 'kelas' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 bg-slate-50/60 dark:bg-slate-800/40'
              }`}
            >
              <School className="w-4 h-4 shrink-0" /> <span className="truncate">Kelas</span>
            </button>

            {/* 4. Jurusan */}
            <button
              onClick={() => setActiveTab('jurusan')}
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all w-full ${
                activeTab === 'jurusan' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 bg-slate-50/60 dark:bg-slate-800/40'
              }`}
            >
              <Layers className="w-4 h-4 shrink-0" /> <span className="truncate">Jurusan</span>
            </button>

            {/* 5. Guru */}
            <button
              onClick={() => setActiveTab('guru')}
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all w-full ${
                activeTab === 'guru' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 bg-slate-50/60 dark:bg-slate-800/40'
              }`}
            >
              <GraduationCap className="w-4 h-4 shrink-0" /> <span className="truncate">Guru</span>
            </button>

            {/* 6. Industri */}
            <button
              onClick={() => setActiveTab('industri')}
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all w-full ${
                activeTab === 'industri' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 bg-slate-50/60 dark:bg-slate-800/40'
              }`}
            >
              <Briefcase className="w-4 h-4 shrink-0" /> <span className="truncate">Industri</span>
            </button>

            {/* 7. Rolling Pembimbing */}
            <button
              onClick={() => setActiveTab('rolling')}
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all w-full ${
                activeTab === 'rolling' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 bg-slate-50/60 dark:bg-slate-800/40'
              }`}
            >
              <RefreshCw className="w-4 h-4 shrink-0" /> <span className="truncate">Rolling Pembimbing</span>
            </button>

            {/* 8. User */}
            <button
              onClick={() => setActiveTab('user')}
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all w-full ${
                activeTab === 'user' ? 'bg-indigo-600 text-white shadow-md' : 'text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 bg-indigo-50/40 dark:bg-indigo-950/20'
              }`}
            >
              <UserCheck className="w-4 h-4 shrink-0" /> <span className="truncate">User</span>
            </button>

            {/* 9. Sistem */}
            <button
              onClick={() => setActiveTab('setting')}
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all w-full ${
                activeTab === 'setting' ? 'bg-emerald-600 text-white shadow-md' : 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 bg-emerald-50/40 dark:bg-emerald-950/20'
              }`}
            >
              <Settings className="w-4 h-4 shrink-0" /> <span className="truncate">Sistem</span>
            </button>

          </div>
        </div>

        {/* ----------------- TAB 1: REKAP & PDF ----------------- */}
        {activeTab === 'rekap' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-6 shadow-xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4 print:hidden">
              <div className="flex items-center gap-2">
                <Filter className="w-5 h-5 text-blue-600" />
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">Filter Laporan Kehadiran</h2>
              </div>
              <button
                onClick={() => window.print()}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg transition-all"
              >
                <Printer className="w-4 h-4" /> <span>Cetak Laporan PDF</span>
              </button>
            </div>

            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/80 dark:border-slate-700/60 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 print:hidden">
              <div className="space-y-1 text-left">
                <label className="text-[10px] font-black uppercase text-slate-400">TANGGAL</label>
                <input
                  type="date"
                  value={filterTanggal}
                  onChange={(e) => setFilterTanggal(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold"
                />
              </div>
              <div className="space-y-1 text-left">
                <label className="text-[10px] font-black uppercase text-slate-400">TEMPAT INDUSTRI</label>
                <select
                  value={filterDudi}
                  onChange={(e) => setFilterDudi(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold"
                >
                  <option value="SEMUA">Semua Tempat Industri</option>
                  {dudiList.map(d => <option key={d.id} value={d.nama_industri}>{d.nama_industri}</option>)}
                </select>
              </div>
              <div className="space-y-1 text-left">
                <label className="text-[10px] font-black uppercase text-slate-400">STATUS</label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold"
                >
                  <option value="SEMUA">Semua Status</option>
                  <option value="HADIR">HADIR</option>
                  <option value="IZIN">IZIN</option>
                  <option value="SAKIT">SAKIT</option>
                  <option value="ALPHA">ALPHA</option>
                  <option value="BELUM ABSEN">BELUM ABSEN</option>
                </select>
              </div>
              <div className="space-y-1 text-left">
                <label className="text-[10px] font-black uppercase text-slate-400">CARI NAMA / NISN</label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={filterQuery}
                    onChange={(e) => setFilterQuery(e.target.value)}
                    placeholder="Ketik kunci..."
                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs font-semibold"
                  />
                </div>
              </div>
            </div>

            <div className="text-center space-y-1 pt-2 pb-4">
              <h3 className="text-sm sm:text-base font-black uppercase tracking-wider">LAPORAN REKAPITULASI PRESENSI PKL SISWA</h3>
              <p className="text-xs font-extrabold text-slate-500 uppercase">SMKN 1 KEPANJEN</p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse min-w-[750px]">
                <thead>
                  <tr className="border-b-2 border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase text-slate-400">
                    <th className="py-3 px-3">NISN</th>
                    <th className="py-3 px-3">NAMA SISWA</th>
                    <th className="py-3 px-3 font-black">KELAS</th>
                    <th className="py-3 px-3">JURUSAN</th>
                    <th className="py-3 px-3">TEMPAT INDUSTRI</th>
                    <th className="py-3 px-3">STATUS</th>
                    <th className="py-3 px-3 text-center print:hidden">FOTO ABSEN</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rekapDataFiltered.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-8 text-center text-slate-400 font-bold">Data rekap presensi tidak ditemukan.</td>
                    </tr>
                  ) : (
                    rekapDataFiltered.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3.5 px-3 font-mono font-extrabold">{row.nisn}</td>
                        <td className="py-3.5 px-3 font-extrabold">{row.nama}</td>
                        <td className="py-3.5 px-3 font-black text-slate-700 dark:text-slate-200">
                          {row.kelas}
                        </td>

                        <td className={`py-3.5 px-3 font-semibold ${getJurusanColorClass(row.jurusan)}`}>
                          {row.jurusan}
                        </td>

                        <td className="py-3.5 px-3 font-semibold text-blue-600 dark:text-blue-400">{row.industri}</td>
                        
                        <td className="py-3.5 px-3">
                          <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase border ${
                            row.status === 'HADIR' ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-300' :
                            row.status === 'IZIN' ? 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/80 dark:text-amber-300' :
                            row.status === 'SAKIT' ? 'bg-pink-50 text-pink-700 border-pink-300 dark:bg-pink-950/80 dark:text-pink-300' :
                            row.status === 'ALPHA' ? 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700' :
                            'bg-slate-100 text-slate-500 border-slate-300 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                          }`}>{row.status}</span>
                        </td>

                        <td className="py-3.5 px-3 text-center print:hidden">
                          {row.hasAbsenLog ? (
                            <button 
                              onClick={() => setSelectedDetailItem(row) || setModalType('detail')} 
                              className="text-blue-600 dark:text-blue-400 font-extrabold text-[11px] hover:underline flex items-center justify-center gap-1 mx-auto"
                            >
                              <Eye className="w-3.5 h-3.5" /> Lihat Detail
                            </button>
                          ) : (
                            <span className="text-slate-300 dark:text-slate-600 font-mono text-[10px]">-</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ----------------- TAB 2: MASTER SISWA ----------------- */}
        {activeTab === 'siswa' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xl space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-600" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider">DATA MASTER SISWA ({filteredSiswaList.length})</h2>
              </div>
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Cari nama, NISN, kelas..."
                    value={searchSiswa}
                    onChange={(e) => setSearchSiswa(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <button
                  onClick={() => setImportTarget('siswa') || setModalType('import')}
                  className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
                >
                  <FileSpreadsheet className="w-4 h-4" /> <span>Import</span>
                </button>
                <button
                  onClick={() => openModalSiswa()}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
                >
                  <Plus className="w-4 h-4" /> <span>Tambah</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[700px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] font-black uppercase text-slate-400">
                    <th className="py-2.5 px-2">NO</th>
                    <th className="py-2.5 px-2">NISN</th>
                    <th className="py-2.5 px-2">NAMA LENGKAP</th>
                    <th className="py-2.5 px-2 font-black">KELAS</th>
                    <th className="py-2.5 px-2">JURUSAN</th>
                    <th className="py-2.5 px-2">TEMPAT INDUSTRI</th>
                    <th className="py-2.5 px-2 text-center">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredSiswaList.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-8 text-center text-slate-400 font-bold">Data siswa tidak ditemukan.</td>
                    </tr>
                  ) : (
                    filteredSiswaList.map((s, idx) => {
                      const kelasNama = (Array.isArray(s.tb_kelas) ? s.tb_kelas[0]?.nama_kelas : s.tb_kelas?.nama_kelas) || 'XI RPL 1';
                      const jurusanNama = (Array.isArray(s.tb_jurusan) ? s.tb_jurusan[0]?.nama_jurusan : s.tb_jurusan?.nama_jurusan) || 'Rekayasa Perangkat Lunak';
                      const industriNama = (Array.isArray(s.tb_industri) ? s.tb_industri[0]?.nama_industri : s.tb_industri?.nama_industri) || '-';

                      return (
                        <tr key={s.id || idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-2 font-bold text-slate-400">{idx + 1}</td>
                          <td className="py-3 px-2 font-mono font-bold">{s.nisn}</td>
                          <td className="py-3 px-2 font-extrabold text-slate-900 dark:text-white">{s.nama_lengkap}</td>
                          <td className="py-3 px-2 font-black text-slate-700 dark:text-slate-200">{kelasNama}</td>
                          <td className={`py-3 px-2 font-semibold ${getJurusanColorClass(jurusanNama)}`}>{jurusanNama}</td>
                          <td className="py-3 px-2 font-semibold text-blue-600 dark:text-blue-400">{industriNama}</td>
                          <td className="py-3 px-2 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button onClick={() => openModalSiswa(s)} className="p-1.5 bg-amber-50 text-amber-600 rounded-lg hover:bg-amber-600 hover:text-white transition-all"><Edit2 className="w-3.5 h-3.5" /></button>
                              <button onClick={() => handleDeleteSiswa(s.id, s.nama_lengkap)} className="p-1.5 bg-rose-50 text-rose-600 rounded-lg hover:bg-rose-600 hover:text-white transition-all"><Trash2 className="w-3.5 h-3.5" /></button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ----------------- TAB 3: MASTER KELAS ----------------- */}
        {activeTab === 'kelas' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xl space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <School className="w-5 h-5 text-blue-600" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider">DATA MASTER KELAS ({filteredKelasList.length})</h2>
              </div>
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Cari nama kelas..."
                    value={searchKelas}
                    onChange={(e) => setSearchKelas(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <button
                  onClick={() => setImportTarget('kelas') || setModalType('import')}
                  className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
                >
                  <FileSpreadsheet className="w-4 h-4" /> <span>Import</span>
                </button>
                <button
                  onClick={() => openModalKelas()}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
                >
                  <Plus className="w-4 h-4" /> <span>Tambah</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[500px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] font-black uppercase text-slate-400">
                    <th className="py-2.5 px-3">NO</th>
                    <th className="py-2.5 px-3">NAMA KELAS</th>
                    <th className="py-2.5 px-3">JUMLAH SISWA TERDAFTAR</th>
                    <th className="py-2.5 px-3 text-center">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredKelasList.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="py-8 text-center text-slate-400 font-bold">Data kelas tidak ditemukan.</td>
                    </tr>
                  ) : (
                    filteredKelasList.map((k, idx) => {
                      const countSiswa = siswaList.filter(s => s.id_kelas === k.id || (!s.id_kelas && k.nama_kelas === 'XI RPL 1')).length;
                      return (
                        <tr key={k.id || idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3.5 px-3 font-bold text-slate-400">{idx + 1}</td>
                          <td className="py-3.5 px-3 font-black text-blue-600 dark:text-blue-400 text-sm">
                            {k.nama_kelas}
                          </td>
                          <td className="py-3.5 px-3 font-semibold text-slate-600 dark:text-slate-300">
                            {countSiswa} Siswa
                          </td>
                          <td className="py-3.5 px-3 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button onClick={() => openModalKelas(k)} className="p-1.5 bg-amber-50 text-amber-600 rounded-lg hover:bg-amber-600 hover:text-white transition-all"><Edit2 className="w-3.5 h-3.5" /></button>
                              <button onClick={() => handleDeleteKelas(k.id, k.nama_kelas)} className="p-1.5 bg-rose-50 text-rose-600 rounded-lg hover:bg-rose-600 hover:text-white transition-all"><Trash2 className="w-3.5 h-3.5" /></button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ----------------- TAB 4: MASTER JURUSAN (tb_jurusan) ----------------- */}
        {activeTab === 'jurusan' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xl space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-blue-600" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider">DATA MASTER JURUSAN ({filteredJurusanList.length})</h2>
              </div>
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Cari jurusan..."
                    value={searchJurusan}
                    onChange={(e) => setSearchJurusan(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <button
                  onClick={() => setImportTarget('jurusan') || setModalType('import')}
                  className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
                >
                  <FileSpreadsheet className="w-4 h-4" /> <span>Import</span>
                </button>
                <button
                  onClick={() => openModalJurusan()}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
                >
                  <Plus className="w-4 h-4" /> <span>Tambah</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[500px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] font-black uppercase text-slate-400">
                    <th className="py-2.5 px-3">NO</th>
                    <th className="py-2.5 px-3">NAMA JURUSAN</th>
                    <th className="py-2.5 px-3">JUMLAH SISWA TERDAFTAR</th>
                    <th className="py-2.5 px-3 text-center">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredJurusanList.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="py-8 text-center text-slate-400 font-bold">Data jurusan tidak ditemukan.</td>
                    </tr>
                  ) : (
                    filteredJurusanList.map((j, idx) => {
                      const countSiswa = siswaList.filter(s => s.id_jurusan === j.id).length;
                      return (
                        <tr key={j.id || idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3.5 px-3 font-bold text-slate-400">{idx + 1}</td>
                          <td className={`py-3.5 px-3 font-black text-sm ${getJurusanColorClass(j.nama_jurusan)}`}>
                            {j.nama_jurusan}
                          </td>
                          <td className="py-3.5 px-3 font-semibold text-slate-600 dark:text-slate-300">
                            {countSiswa} Siswa
                          </td>
                          <td className="py-3.5 px-3 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button onClick={() => openModalJurusan(j)} className="p-1.5 bg-amber-50 text-amber-600 rounded-lg hover:bg-amber-600 hover:text-white transition-all"><Edit2 className="w-3.5 h-3.5" /></button>
                              <button onClick={() => handleDeleteJurusan(j.id, j.nama_jurusan)} className="p-1.5 bg-rose-50 text-rose-600 rounded-lg hover:bg-rose-600 hover:text-white transition-all"><Trash2 className="w-3.5 h-3.5" /></button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ----------------- TAB 5: MASTER GURU ----------------- */}
        {activeTab === 'guru' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xl space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-blue-600" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider">DATA MASTER GURU ({filteredGuruList.length})</h2>
              </div>
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Cari guru, NIP..."
                    value={searchGuru}
                    onChange={(e) => setSearchGuru(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <button
                  onClick={() => setImportTarget('guru') || setModalType('import')}
                  className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
                >
                  <FileSpreadsheet className="w-4 h-4" /> <span>Import</span>
                </button>
                <button
                  onClick={() => openModalGuru()}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
                >
                  <Plus className="w-4 h-4" /> <span>Tambah</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[550px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] font-black uppercase text-slate-400">
                    <th className="py-2.5 px-2">NO</th>
                    <th className="py-2.5 px-2">NIP</th>
                    <th className="py-2.5 px-2">NAMA GURU</th>
                    <th className="py-2.5 px-2">USERNAME</th>
                    <th className="py-2.5 px-2 text-center">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredGuruList.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="py-8 text-center text-slate-400 font-bold">Data guru tidak ditemukan.</td>
                    </tr>
                  ) : (
                    filteredGuruList.map((g, idx) => (
                      <tr key={g.id || idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-2 font-bold text-slate-400">{idx + 1}</td>
                        <td className="py-3 px-2 font-mono font-bold">{g.nip || '-'}</td>
                        <td className="py-3 px-2 font-extrabold text-slate-900 dark:text-white">{g.nama_lengkap}</td>
                        <td className="py-3 px-2 font-mono text-slate-500">{g.username || '-'}</td>
                        <td className="py-3 px-2 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button onClick={() => openModalGuru(g)} className="p-1.5 bg-amber-50 text-amber-600 rounded-lg hover:bg-amber-600 hover:text-white transition-all"><Edit2 className="w-3.5 h-3.5" /></button>
                            <button onClick={() => handleDeleteGuru(g.id, g.nama_lengkap)} className="p-1.5 bg-rose-50 text-rose-600 rounded-lg hover:bg-rose-600 hover:text-white transition-all"><Trash2 className="w-3.5 h-3.5" /></button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ----------------- TAB 6: MASTER INDUSTRI (tb_industri) ----------------- */}
        {activeTab === 'industri' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xl space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-blue-600" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider">DATA MASTER INDUSTRI ({filteredIndustriList.length})</h2>
              </div>
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Cari industri, alamat..."
                    value={searchIndustri}
                    onChange={(e) => setSearchIndustri(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <button
                  onClick={() => setImportTarget('industri') || setModalType('import')}
                  className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
                >
                  <FileSpreadsheet className="w-4 h-4" /> <span>Import</span>
                </button>
                <button
                  onClick={() => openModalIndustri()}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
                >
                  <Plus className="w-4 h-4" /> <span>Tambah</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[750px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] font-black uppercase text-slate-400">
                    <th className="py-2.5 px-3">NO</th>
                    <th className="py-2.5 px-3">NAMA INDUSTRI</th>
                    <th className="py-2.5 px-3">ALAMAT</th>
                    <th className="py-2.5 px-3">KOORDINAT (LAT, LONG)</th>
                    <th className="py-2.5 px-3 text-blue-600 dark:text-blue-400">RADIUS</th>
                    <th className="py-2.5 px-3 text-center">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredIndustriList.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-8 text-center text-slate-400 font-bold">Data industri tidak ditemukan.</td>
                    </tr>
                  ) : (
                    filteredIndustriList.map((d, idx) => (
                      <tr key={d.id || idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3.5 px-3 font-bold text-slate-400">{idx + 1}</td>
                        <td className="py-3.5 px-3 font-extrabold text-blue-600 dark:text-blue-400">{d.nama_industri}</td>
                        <td className="py-3.5 px-3 text-slate-600 dark:text-slate-300">{d.alamat || '-'}</td>
                        <td className="py-3.5 px-3 font-mono font-bold text-slate-500">
                          {d.latitude !== null && d.longitude !== null ? `${d.latitude}, ${d.longitude}` : <span className="text-slate-300 italic">Belum diatur</span>}
                        </td>
                        <td className="py-3.5 px-3 font-mono font-black text-blue-600 dark:text-blue-400">
                          {d.radius_meter ? `${d.radius_meter} M` : '100 M'}
                        </td>
                        <td className="py-3.5 px-3 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button onClick={() => openModalIndustri(d)} className="p-1.5 bg-amber-50 text-amber-600 rounded-lg hover:bg-amber-600 hover:text-white transition-all"><Edit2 className="w-3.5 h-3.5" /></button>
                            <button onClick={() => handleDeleteIndustri(d.id, d.nama_industri)} className="p-1.5 bg-rose-50 text-rose-600 rounded-lg hover:bg-rose-600 hover:text-white transition-all"><Trash2 className="w-3.5 h-3.5" /></button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ----------------- TAB 7: ROLLING PEMBIMBING ----------------- */}
        {activeTab === 'rolling' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xl space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <RefreshCw className="w-5 h-5 text-blue-600" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider">MAPPING ROLLING PEMBIMBING ({filteredRollingList.length})</h2>
              </div>
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Cari guru, siswa, industri..."
                    value={searchRolling}
                    onChange={(e) => setSearchRolling(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <button
                  onClick={() => openModalRolling()}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
                >
                  <Plus className="w-4 h-4" /> <span>Mapping Rolling</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[600px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] font-black uppercase text-slate-400">
                    <th className="py-2.5 px-2">NO</th>
                    <th className="py-2.5 px-2">GURU PEMBIMBING</th>
                    <th className="py-2.5 px-2">SISWA BIMBINGAN</th>
                    <th className="py-2.5 px-2">TEMPAT INDUSTRI</th>
                    <th className="py-2.5 px-2">THN AJARAN</th>
                    <th className="py-2.5 px-2 text-center">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredRollingList.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-8 text-center text-slate-400 font-bold">Data mapping rolling tidak ditemukan.</td>
                    </tr>
                  ) : (
                    filteredRollingList.map((r, idx) => {
                      const guruNama = (Array.isArray(r.tb_guru) ? r.tb_guru[0]?.nama_lengkap : r.tb_guru?.nama_lengkap) || '-';
                      const siswaNama = (Array.isArray(r.tb_siswa) ? r.tb_siswa[0]?.nama_lengkap : r.tb_siswa?.nama_lengkap) || '-';
                      const industriNama = (Array.isArray(r.tb_industri) ? r.tb_industri[0]?.nama_industri : r.tb_industri?.nama_industri) || '-';

                      return (
                        <tr key={r.id || idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-2 font-bold text-slate-400">{idx + 1}</td>
                          <td className="py-3 px-2 font-extrabold text-blue-600 dark:text-blue-400">{guruNama}</td>
                          <td className="py-3 px-2 font-bold text-slate-900 dark:text-white">{siswaNama}</td>
                          <td className="py-3 px-2 text-slate-600 dark:text-slate-300">{industriNama}</td>
                          <td className="py-3 px-2 font-mono">{r.tahun_ajaran || '2026/2027'}</td>
                          <td className="py-3 px-2 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button onClick={() => openModalRolling(r)} className="p-1.5 bg-amber-50 text-amber-600 rounded-lg hover:bg-amber-600 hover:text-white transition-all"><Edit2 className="w-3.5 h-3.5" /></button>
                              <button onClick={() => handleDeleteRolling(r.id)} className="p-1.5 bg-rose-50 text-rose-600 rounded-lg hover:bg-rose-600 hover:text-white transition-all"><Trash2 className="w-3.5 h-3.5" /></button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ----------------- TAB 8: MASTER USER (tb_user) ----------------- */}
        {activeTab === 'user' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xl space-y-4 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-indigo-600" />
                <h2 className="text-sm font-extrabold uppercase tracking-wider">DATA MASTER USER ({filteredUserList.length})</h2>
              </div>
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Cari user, username, role..."
                    value={searchUser}
                    onChange={(e) => setSearchUser(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <button
                  onClick={fetchUserData}
                  className="px-3 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> <span>Refresh</span>
                </button>
                <button
                  onClick={() => setImportTarget('user') || setModalType('import')}
                  className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
                >
                  <FileSpreadsheet className="w-4 h-4" /> <span>Import</span>
                </button>
                <button
                  onClick={() => openModalUser()}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
                >
                  <Plus className="w-4 h-4" /> <span>Tambah</span>
                </button>
              </div>
            </div>

            {userFetchError && (
              <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-2xl text-xs font-bold text-rose-800 dark:text-rose-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Gagal membaca data `tb_user`: {userFetchError}. Mohon matikan RLS atau buat SELECT policy pada tabel `tb_user` di Supabase.</span>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[550px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] font-black uppercase text-slate-400">
                    <th className="py-2.5 px-3">NO</th>
                    <th className="py-2.5 px-3">USERNAME</th>
                    <th className="py-2.5 px-3">NAMA LENGKAP</th>
                    <th className="py-2.5 px-3">ROLE</th>
                    <th className="py-2.5 px-3 text-center">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredUserList.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="py-8 text-center text-slate-400 space-y-2">
                        <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto" />
                        <p className="font-bold text-slate-600 dark:text-slate-300">Belum ada data user yang sesuai.</p>
                      </td>
                    </tr>
                  ) : (
                    filteredUserList.map((u, idx) => (
                      <tr key={u.id || idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3.5 px-3 font-bold text-slate-400">{idx + 1}</td>
                        <td className="py-3.5 px-3 font-mono font-bold text-indigo-600 dark:text-indigo-400">{u.username}</td>
                        <td className="py-3.5 px-3 font-extrabold text-slate-900 dark:text-white">{u.nama_lengkap || '-'}</td>
                        <td className="py-3.5 px-3">
                          <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase border ${
                            u.role === 'superadmin' ? 'bg-purple-50 text-purple-700 border-purple-300 dark:bg-purple-950/80 dark:text-purple-300' :
                            u.role === 'admin' ? 'bg-blue-50 text-blue-700 border-blue-300 dark:bg-blue-950/80 dark:text-blue-300' :
                            u.role === 'guru' ? 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/80 dark:text-amber-300' :
                            'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-300'
                          }`}>
                            {u.role}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button onClick={() => openModalUser(u)} className="p-1.5 bg-amber-50 text-amber-600 rounded-lg hover:bg-amber-600 hover:text-white transition-all"><Edit2 className="w-3.5 h-3.5" /></button>
                            <button onClick={() => handleDeleteUser(u.id, u.username)} className="p-1.5 bg-rose-50 text-rose-600 rounded-lg hover:bg-rose-600 hover:text-white transition-all"><Trash2 className="w-3.5 h-3.5" /></button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ----------------- TAB 9: PENGATURAN SISTEM ----------------- */}
        {activeTab === 'setting' && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-6 text-left">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 rounded-2xl">
                  <Settings className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                    PENGATURAN OPERASIONAL SISTEM  
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    Atur jam buka/tutup presensi siswa dan jam akses foto presensi oleh guru pembimbing.
                  </p>
                </div>
              </div>
              
              <button
                onClick={fetchAppSettings}
                className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-200 transition-all flex items-center gap-1.5 self-start sm:self-auto"
              >
                <RefreshCw className="w-3.5 h-3.5" /> <span>Refresh Data</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              
              {/* KARTU 1: JAM PRESENSI SISWA */}
              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-2xl p-4 space-y-4 shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-700 pb-3">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <h3 className="text-xs font-black uppercase text-slate-900 dark:text-white">1. Jam Presensi Siswa</h3>
                  </div>
                  <span className="text-[10px] font-mono bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 px-2 py-0.5 rounded-md font-bold">
                    SISWA
                  </span>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
                  Rentang jam siswa diperbolehkan melakukan presensi harian di aplikasi.
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-slate-400">Jam Mulai Buka</label>
                    <div className="relative">
                      <input 
                        type="text" 
                        value={settings.absen_start || '07:00'}
                        onChange={(e) => setSettings({ ...settings, absen_start: e.target.value })}
                        className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-xs font-black text-slate-900 dark:text-white text-center shadow-inner"
                        placeholder="07:00"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-slate-400">Jam Batas Akhir</label>
                    <div className="relative">
                      <input 
                        type="text" 
                        value={settings.absen_end || '17:00'}
                        onChange={(e) => setSettings({ ...settings, absen_end: e.target.value })}
                        className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-xs font-black text-slate-900 dark:text-white text-center shadow-inner"
                        placeholder="17:00"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleSaveSettingsGroup(['absen_start', 'absen_end'], 'siswa')}
                  disabled={savingSection === 'siswa'}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-xl text-xs font-extrabold shadow-md transition-all flex items-center justify-center gap-2"
                >
                  {savingSection === 'siswa' ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>Simpan Jam Presensi Siswa</span>
                </button>
              </div>

              {/* KARTU 2: JAM AKSES FOTO GURU & ADMIN */}
              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-2xl p-4 space-y-4 shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-700 pb-3">
                  <div className="flex items-center gap-2">
                    <Camera className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <h3 className="text-xs font-black uppercase text-slate-900 dark:text-white">2. Akses Foto (Guru & Admin)</h3>
                  </div>
                  <span className="text-[10px] font-mono bg-blue-100 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300 px-2 py-0.5 rounded-md font-bold">
                    GURU & ADMIN
                  </span>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
                  Batasi rentang jam Role Guru & Admin untuk melihat/membuka detail foto presensi.
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-slate-400">Jam Mulai Akses</label>
                    <div className="relative">
                      <input 
                        type="text" 
                        value={settings.guru_photo_access_start || '08:00'}
                        onChange={(e) => setSettings({ ...settings, guru_photo_access_start: e.target.value })}
                        className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-xs font-black text-slate-900 dark:text-white text-center shadow-inner"
                        placeholder="08:00"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-black uppercase text-slate-400">Jam Batas Akses</label>
                    <div className="relative">
                      <input 
                        type="text" 
                        value={settings.guru_photo_access_end || '18:00'}
                        onChange={(e) => setSettings({ ...settings, guru_photo_access_end: e.target.value })}
                        className="w-full p-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-xs font-black text-slate-900 dark:text-white text-center shadow-inner"
                        placeholder="18:00"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleSaveSettingsGroup(['guru_photo_access_start', 'guru_photo_access_end'], 'foto')}
                  disabled={savingSection === 'foto'}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white rounded-xl text-xs font-extrabold shadow-md transition-all flex items-center justify-center gap-2"
                >
                  {savingSection === 'foto' ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>Simpan Akses Foto Guru & Admin</span>
                </button>
              </div>

            </div>

            <div className="p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 rounded-2xl text-xs font-medium text-amber-900 dark:text-amber-200 flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0 text-amber-600" />
              <span>
                <strong>Privasi & Keamanan:</strong> Foto bukti presensi hanya dapat dibuka oleh role <strong>Guru Pembimbing</strong> dan <strong>Admin</strong> apabila waktu sistem berada dalam rentang jam yang ditentukan di atas.
              </span>
            </div>
          </div>
        )}

      </div>

      {/* ================= MODAL FORM USER (tb_user) ================= */}
      {modalType === 'user' && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-left relative">
            <button onClick={() => setModalType(null)} className="absolute top-4 right-4 p-1 text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            <div className="flex items-center gap-2 text-indigo-600 font-extrabold text-sm uppercase">
              <UserCheck className="w-5 h-5" />
              <span>{isEditMode ? 'Edit Data User' : 'Tambah User Baru'}</span>
            </div>

            <form onSubmit={handleSaveUser} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Username Login</label>
                <input 
                  type="text" 
                  required 
                  value={formUser.username} 
                  onChange={e => setFormUser({...formUser, username: e.target.value})} 
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl font-mono font-bold" 
                  placeholder="Contoh: admin_rpl" 
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Nama Lengkap User</label>
                <input 
                  type="text" 
                  required 
                  value={formUser.nama_lengkap} 
                  onChange={e => setFormUser({...formUser, nama_lengkap: e.target.value})} 
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl" 
                  placeholder="Contoh: Bagus Java S.Kom" 
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Role / Hak Akses Pengguna</label>
                <select 
                  value={formUser.role} 
                  onChange={e => setFormUser({...formUser, role: e.target.value})} 
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl font-bold"
                >
                  <option value="admin">Admin</option>
                  <option value="superadmin">Super Admin</option>
                  <option value="guru">Guru Pembimbing</option>
                  <option value="siswa">Siswa</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Password {isEditMode && '(Kosongkan jika tidak ingin mengubah)'}
                </label>
                <input 
                  type="password" 
                  required={!isEditMode}
                  value={formUser.password} 
                  onChange={e => setFormUser({...formUser, password: e.target.value})} 
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl" 
                  placeholder="Ketik password baru..." 
                />
              </div>

              <div className="pt-2 flex gap-2">
                <button type="button" onClick={() => setModalType(null)} className="w-1/2 py-2.5 bg-slate-100 dark:bg-slate-800 rounded-xl font-bold">Batal</button>
                <button type="submit" className="w-1/2 py-2.5 bg-indigo-600 text-white rounded-xl font-extrabold shadow-md">Simpan Ke Database</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL FORM JURUSAN ================= */}
      {modalType === 'jurusan' && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-left relative">
            <button onClick={() => setModalType(null)} className="absolute top-4 right-4 p-1 text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            <h3 className="text-sm font-extrabold uppercase tracking-wider">{isEditMode ? 'Edit Nama Jurusan' : 'Tambah Jurusan Baru'}</h3>
            <form onSubmit={handleSaveJurusan} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-blue-600 dark:text-blue-400 block mb-1">Nama Jurusan</label>
                <input type="text" required value={formJurusan.nama_jurusan} onChange={e => setFormJurusan({...formJurusan, nama_jurusan: e.target.value})} className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl font-bold text-sm" placeholder="Contoh: Rekayasa Perangkat Lunak" />
              </div>
              <div className="pt-2 flex gap-2">
                <button type="button" onClick={() => setModalType(null)} className="w-1/2 py-2.5 bg-slate-100 dark:bg-slate-800 rounded-xl font-bold">Batal</button>
                <button type="submit" className="w-1/2 py-2.5 bg-blue-600 text-white rounded-xl font-extrabold shadow-md">Simpan Ke Database</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL IMPORT BULK DATA ================= */}
      {modalType === 'import' && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-left relative">
            <button onClick={() => setModalType(null)} className="absolute top-4 right-4 p-1 text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-extrabold text-sm uppercase">
              <FileSpreadsheet className="w-5 h-5" />
              <span>Import Data {importTarget.toUpperCase()} Bulk</span>
            </div>
            
            <div className="space-y-3 text-xs">
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 rounded-2xl text-emerald-800 dark:text-emerald-300">
                📌 <strong>Format Header CSV:</strong> Baris pertama berisi nama kolom database.
                <br />
                <em>Contoh: username,password,nama_lengkap,role</em>
              </div>

              <div>
                <label className="font-bold text-slate-500 block mb-1">Pilih File CSV/Excel</label>
                <input 
                  type="file" 
                  accept=".csv,.txt"
                  onChange={handleFileUpload}
                  className="w-full p-2 bg-slate-50 dark:bg-slate-800 border rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="font-bold text-slate-500 block mb-1">Atau Tempelkan Teks CSV / Raw Data</label>
                <textarea 
                  rows="6"
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder="username,password,nama_lengkap,role&#10;admin_rpl,123456,Bagus Java,admin"
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl font-mono text-xs"
                />
              </div>

              <div className="pt-2 flex gap-2">
                <button type="button" onClick={() => setModalType(null)} className="w-1/2 py-2.5 bg-slate-100 dark:bg-slate-800 rounded-xl font-bold">Batal</button>
                <button type="button" onClick={handleExecuteImport} className="w-1/2 py-2.5 bg-emerald-600 text-white rounded-xl font-extrabold shadow-md flex items-center justify-center gap-1.5">
                  <Upload className="w-4 h-4" /> Impor Ke Supabase
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL DETAIL PRESENSI SISWA ================= */}
      {modalType === 'detail' && selectedDetailItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-left relative max-h-[90vh] overflow-y-auto">
            <button onClick={() => setModalType(null)} className="absolute top-4 right-4 p-1 text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            
            <div className="space-y-1 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-extrabold text-xs">
                <Building2 className="w-4 h-4 shrink-0" />
                <span className="uppercase tracking-wider">{selectedDetailItem.industri}</span>
              </div>
              <h3 className="text-base font-black text-slate-900 dark:text-white leading-tight">{selectedDetailItem.nama}</h3>
              <p className="text-xs font-mono font-bold text-slate-400">NISN: {selectedDetailItem.nisn}</p>
              <p className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                <span>{selectedDetailItem.kelas}</span>
                <span>•</span>
                <span className={getJurusanColorClass(selectedDetailItem.jurusan)}>{selectedDetailItem.jurusan}</span>
              </p>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                  <Calendar className="w-4 h-4 text-amber-600 shrink-0" />
                  <span className="font-mono">{selectedDetailItem.tanggal}</span>
                  {selectedDetailItem.waktuMasuk !== '-' && (
                    <span className="font-mono text-amber-600 dark:text-amber-400 font-extrabold">
                      ({selectedDetailItem.waktuMasuk} WIB)
                    </span>
                  )}
                  <span>•</span>
                  <span className={`font-black uppercase ${selectedDetailItem.status === 'ALPHA' ? 'text-slate-600 dark:text-slate-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                    {selectedDetailItem.status}: <span className="text-indigo-600 dark:text-indigo-400">{selectedDetailItem.modeKerja || 'WFO'}</span>
                  </span>
                </div>

                <div>
                  {selectedDetailItem.statusPersetujuan === 'DITOLAK' ? (
                    <span className="px-3 py-1 bg-rose-50 text-rose-700 border border-rose-300 dark:bg-rose-950/80 rounded-full font-black text-[10px] flex items-center gap-1 w-fit">
                      <XCircle className="w-3.5 h-3.5 text-rose-600" />
                      <span>STATUS: DITOLAK</span>
                    </span>
                  ) : selectedDetailItem.statusPersetujuan === 'MENUNGGU' ? (
                    <span className="px-3 py-1 bg-amber-50 text-amber-600 border border-amber-300 dark:bg-amber-950/50 rounded-full font-black text-[10px] flex items-center gap-1 w-fit">
                      <Clock className="w-3.5 h-3.5" />
                      <span>STATUS: MENUNGGU</span>
                    </span>
                  ) : (
                    <span className="px-3 py-1 bg-emerald-50 text-emerald-600 border border-emerald-300 dark:bg-emerald-950/50 rounded-full font-black text-[10px] flex items-center gap-1 w-fit">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>STATUS: {selectedDetailItem.statusPersetujuan || 'DISETUJUI'}</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl space-y-1">
                <div className="font-extrabold flex items-center gap-1.5 text-xs text-emerald-800 dark:text-emerald-300">
                  <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Geotag: {selectedDetailItem.latitude}, {selectedDetailItem.longitude}</span>
                </div>
              </div>

              {selectedDetailItem.foto && (
                <div className="space-y-1.5 pt-1">
                  <span className="text-xs font-extrabold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    📸 Lampiran Bukti Foto Presensi:
                  </span>
                  <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 aspect-video bg-black shadow-inner">
                    <img src={selectedDetailItem.foto} alt="Lampiran Presensi" className="w-full h-full object-cover" />
                  </div>
                </div>
              )}

              {(selectedDetailItem.status === 'IZIN' || selectedDetailItem.status === 'SAKIT' || selectedDetailItem.status === 'ALPHA' || selectedDetailItem.keterangan) && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 rounded-2xl">
                  <p className="italic font-bold text-amber-900 dark:text-amber-200 text-xs">
                    "{selectedDetailItem.keterangan || 'Keperluan keluarga / Pengajuan ditolak'}"
                  </p>
                </div>
              )}
            </div>

            <button 
              onClick={() => setModalType(null)} 
              className="w-full py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-2xl text-xs font-extrabold transition-all active:scale-95 mt-2"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* ================= MODAL FORM SISWA ================= */}
      {modalType === 'siswa' && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-left relative">
            <button onClick={() => setModalType(null)} className="absolute top-4 right-4 p-1 text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            <h3 className="text-sm font-extrabold uppercase tracking-wider">{isEditMode ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}</h3>
            <form onSubmit={handleSaveSiswa} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-500 block mb-1">NISN Siswa</label>
                <input type="text" required value={formSiswa.nisn} onChange={e => setFormSiswa({...formSiswa, nisn: e.target.value})} className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl font-mono" placeholder="Contoh: 0123456789" />
              </div>
              <div>
                <label className="font-bold text-slate-500 block mb-1">Nama Lengkap Siswa</label>
                <input type="text" required value={formSiswa.nama_lengkap} onChange={e => setFormSiswa({...formSiswa, nama_lengkap: e.target.value})} className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl" placeholder="Nama lengkap siswa..." />
              </div>
              <div>
                <label className="font-bold text-slate-500 block mb-1">Pilih Kelas Siswa</label>
                <select value={formSiswa.id_kelas} onChange={e => setFormSiswa({...formSiswa, id_kelas: e.target.value})} className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl font-bold">
                  <option value="">Pilih Kelas</option>
                  {kelasList.map(k => <option key={k.id} value={k.id}>{k.nama_kelas}</option>)}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-500 block mb-1">Jurusan</label>
                <select value={formSiswa.id_jurusan} onChange={e => setFormSiswa({...formSiswa, id_jurusan: e.target.value})} className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl">
                  <option value="">Pilih Jurusan</option>
                  {jurusanList.map(j => <option key={j.id} value={j.id}>{j.nama_jurusan}</option>)}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-500 block mb-1">Tempat Industri PKL</label>
                <select value={formSiswa.id_industri} onChange={e => setFormSiswa({...formSiswa, id_industri: e.target.value})} className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl">
                  <option value="">Pilih Industri</option>
                  {dudiList.map(d => <option key={d.id} value={d.id}>{d.nama_industri}</option>)}
                </select>
              </div>
              <div className="pt-2 flex gap-2">
                <button type="button" onClick={() => setModalType(null)} className="w-1/2 py-2.5 bg-slate-100 dark:bg-slate-800 rounded-xl font-bold">Batal</button>
                <button type="submit" className="w-1/2 py-2.5 bg-blue-600 text-white rounded-xl font-extrabold shadow-md">Simpan Ke Database</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL FORM KELAS ================= */}
      {modalType === 'kelas' && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-left relative">
            <button onClick={() => setModalType(null)} className="absolute top-4 right-4 p-1 text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            <h3 className="text-sm font-extrabold uppercase tracking-wider">{isEditMode ? 'Edit Nama Kelas' : 'Tambah Kelas Baru'}</h3>
            <form onSubmit={handleSaveKelas} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-blue-600 dark:text-blue-400 block mb-1">Nama Kelas</label>
                <input type="text" required value={formKelas.nama_kelas} onChange={e => setFormKelas({...formKelas, nama_kelas: e.target.value})} className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl font-bold text-sm" placeholder="Contoh: XI RPL 1" />
              </div>
              <div className="pt-2 flex gap-2">
                <button type="button" onClick={() => setModalType(null)} className="w-1/2 py-2.5 bg-slate-100 dark:bg-slate-800 rounded-xl font-bold">Batal</button>
                <button type="submit" className="w-1/2 py-2.5 bg-blue-600 text-white rounded-xl font-extrabold shadow-md">Simpan Ke Database</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL FORM GURU ================= */}
      {modalType === 'guru' && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-left relative">
            <button onClick={() => setModalType(null)} className="absolute top-4 right-4 p-1 text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            <h3 className="text-sm font-extrabold uppercase tracking-wider">{isEditMode ? 'Edit Data Guru' : 'Tambah Guru Baru'}</h3>
            <form onSubmit={handleSaveGuru} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-500 block mb-1">NIP Guru</label>
                <input type="text" required value={formGuru.nip} onChange={e => setFormGuru({...formGuru, nip: e.target.value})} className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl font-mono" placeholder="Contoh: 199201192025081001" />
              </div>
              <div>
                <label className="font-bold text-slate-500 block mb-1">Nama Lengkap Guru (Gelar)</label>
                <input type="text" required value={formGuru.nama_lengkap} onChange={e => setFormGuru({...formGuru, nama_lengkap: e.target.value})} className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl" placeholder="Nama lengkap dengan gelar..." />
              </div>
              <div>
                <label className="font-bold text-slate-500 block mb-1">Username Login</label>
                <input type="text" value={formGuru.username} onChange={e => setFormGuru({...formGuru, username: e.target.value})} className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl" placeholder="Username login guru..." />
              </div>
              <div>
                <label className="font-bold text-slate-500 block mb-1">Password {isEditMode && '(Kosongkan jika tidak diubah)'}</label>
                <input type="password" value={formGuru.password} onChange={e => setFormGuru({...formGuru, password: e.target.value})} className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl" placeholder="Password login..." />
              </div>
              <div className="pt-2 flex gap-2">
                <button type="button" onClick={() => setModalType(null)} className="w-1/2 py-2.5 bg-slate-100 dark:bg-slate-800 rounded-xl font-bold">Batal</button>
                <button type="submit" className="w-1/2 py-2.5 bg-blue-600 text-white rounded-xl font-extrabold shadow-md">Simpan Ke Database</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL FORM INDUSTRI ================= */}
      {modalType === 'industri' && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-left relative max-h-[90vh] overflow-y-auto">
            <button onClick={() => setModalType(null)} className="absolute top-4 right-4 p-1 text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            <h3 className="text-sm font-extrabold uppercase tracking-wider">{isEditMode ? 'Edit Data Industri' : 'Tambah Industri Baru'}</h3>
            <form onSubmit={handleSaveIndustri} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Nama Industri / Perusahaan</label>
                <input type="text" required value={formIndustri.nama_industri} onChange={e => setFormIndustri({...formIndustri, nama_industri: e.target.value})} className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl font-extrabold" placeholder="Contoh: PT. Bagus Java IT Next Gen" />
              </div>
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Alamat Industri</label>
                <textarea value={formIndustri.alamat} onChange={e => setFormIndustri({...formIndustri, alamat: e.target.value})} className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl" placeholder="Jl. Sudirman No. 123, Malang" rows="2" />
              </div>
              <div className="p-3 bg-blue-50/50 dark:bg-blue-950/30 rounded-2xl border border-blue-100 dark:border-blue-900/50 space-y-3">
                <div className="font-extrabold text-blue-600 dark:text-blue-400 flex items-center justify-between">
                  <span>📍 KOORDINAT GPS & RADIUS</span>
                  <button type="button" onClick={handleGetGpsForIndustri} disabled={gettingGps} className="px-2.5 py-1 bg-blue-600 text-white rounded-lg font-bold text-[10px] flex items-center gap-1 active:scale-95">
                    <Navigation className={`w-3 h-3 ${gettingGps ? 'animate-spin' : ''}`} />
                    <span>{gettingGps ? 'GPS...' : 'Ambil GPS'}</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-bold text-slate-500 block mb-1">Latitude</label>
                    <input type="text" value={formIndustri.latitude} onChange={e => setFormIndustri({...formIndustri, latitude: e.target.value})} className="w-full p-2 bg-white dark:bg-slate-900 border rounded-xl font-mono" placeholder="-8.05231" />
                  </div>
                  <div>
                    <label className="font-bold text-slate-500 block mb-1">Longitude</label>
                    <input type="text" value={formIndustri.longitude} onChange={e => setFormIndustri({...formIndustri, longitude: e.target.value})} className="w-full p-2 bg-white dark:bg-slate-900 border rounded-xl font-mono" placeholder="112.600234" />
                  </div>
                </div>
                <div>
                  <label className="font-bold text-slate-500 block mb-1">Radius Toleransi Absensi (Meter)</label>
                  <input type="number" min="10" max="10000" value={formIndustri.radius_meter} onChange={e => setFormIndustri({...formIndustri, radius_meter: e.target.value})} className="w-full p-2 bg-white dark:bg-slate-900 border rounded-xl font-mono font-bold" placeholder="100" />
                </div>
              </div>
              <div className="pt-2 flex gap-2">
                <button type="button" onClick={() => setModalType(null)} className="w-1/2 py-2.5 bg-slate-100 dark:bg-slate-800 rounded-xl font-bold">Batal</button>
                <button type="submit" className="w-1/2 py-2.5 bg-blue-600 text-white rounded-xl font-extrabold shadow-md">Simpan Ke Database</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL FORM ROLLING PEMBIMBING ================= */}
      {modalType === 'rolling' && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4 text-left relative">
            <button onClick={() => setModalType(null)} className="absolute top-4 right-4 p-1 text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            <h3 className="text-sm font-extrabold uppercase tracking-wider">
              {isEditMode ? 'Edit Pemetaan Rolling' : 'Pemetaan Rolling Baru'}
            </h3>
            <form onSubmit={handleSaveRolling} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-500 block mb-1">Pilih Guru Pembimbing</label>
                <select value={formRolling.id_guru} onChange={e => setFormRolling({...formRolling, id_guru: e.target.value})} className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl">
                  {guruList.map(g => <option key={g.id} value={g.id}>{g.nama_lengkap}</option>)}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-500 block mb-1">Pilih Siswa Bimbingan</label>
                <select value={formRolling.id_siswa} onChange={e => setFormRolling({...formRolling, id_siswa: e.target.value})} className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl">
                  {siswaList.map(s => <option key={s.id} value={s.id}>{s.nama_lengkap} ({s.nisn})</option>)}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-500 block mb-1">Pilih Lokasi Tempat Industri</label>
                <select value={formRolling.id_industri} onChange={e => setFormRolling({...formRolling, id_industri: e.target.value})} className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl">
                  {dudiList.map(d => <option key={d.id} value={d.id}>{d.nama_industri}</option>)}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-500 block mb-1">Tahun Ajaran</label>
                <input type="text" value={formRolling.tahun_ajaran} onChange={e => setFormRolling({...formRolling, tahun_ajaran: e.target.value})} className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl font-mono" placeholder="2026/2027" />
              </div>
              <div className="pt-2 flex gap-2">
                <button type="button" onClick={() => setModalType(null)} className="w-1/2 py-2.5 bg-slate-100 dark:bg-slate-800 rounded-xl font-bold">Batal</button>
                <button type="submit" className="w-1/2 py-2.5 bg-blue-600 text-white rounded-xl font-extrabold shadow-md">Simpan Mapping</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL LOGOUT ================= */}
      {modalType === 'logout' && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-5 text-center relative">
            <button onClick={() => setModalType(null)} className="absolute top-4 right-4 p-1 text-slate-400"><X className="w-5 h-5" /></button>
            <div className="w-12 h-12 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mx-auto"><LogOut className="w-6 h-6" /></div>
            <div className="space-y-1">
              <h3 className="text-base font-extrabold">Konfirmasi Keluar</h3>
              <p className="text-xs text-slate-500">Apakah Anda yakin ingin keluar dari aplikasi presensi ini?</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => setModalType(null)} className="py-3 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-bold">Batal</button>
              <button onClick={() => { setModalType(null); onLogout(); }} className="py-3 bg-rose-600 text-white rounded-xl text-xs font-extrabold shadow-md">Ya, Keluar</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}