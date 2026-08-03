 import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';

export default function DashboardSuperAdmin() {
  const [profilSuperAdmin, setProfilSuperAdmin] = useState({ nama: 'Super Admin', role: 'SUPERADMIN' });
  const [daftarUser, setDaftarUser] = useState([]);
  const [usulanList, setUsulanList] = useState([]);
  const [statistikGlobal, setStatistikGlobal] = useState({ totalSiswa: 0, totalHadir: 0, totalIzinSakit: 0, totalAlfa: 0 });
  const [rekapGlobal, setRekapGlobal] = useState([]);
  const [filterTanggal, setFilterTanggal] = useState(new Date().toISOString().split('T')[0]);
  const [modalNotif, setModalNotif] = useState({ show: false, judul: '', pesan: '', tipe: 'success' });

  useEffect(() => { muatDataSuperAdmin(); }, [filterTanggal]);

  const muatDataSuperAdmin = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) setProfilSuperAdmin({ nama: user.email ? user.email.split('@')[0].toUpperCase() : 'SUPERADMIN', role: 'PUSAT KENDALI' });

      const { data: dataProfiles } = await supabase.from('profiles').select(`id, role`);
      const { data: dataSiswa } = await supabase.from('siswa').select('id, nama_lengkap, nisn, industri(nama_industri)');
      const { data: dataGuru } = await supabase.from('guru').select('id, nama_lengkap, nip');

      const mappedUsers = (dataProfiles || []).map(p => {
        const siswaInfo = (dataSiswa || []).find(s => s.id === p.id);
        const guruInfo = (dataGuru || []).find(g => g.id === p.id);
        return {
          id: p.id, role: p.role,
          nama: siswaInfo ? siswaInfo.nama_lengkap : (guruInfo ? guruInfo.nama_lengkap : 'System Admin'),
          identitas: siswaInfo ? `NISN: ${siswaInfo.nisn}` : (guruInfo ? `NIP: ${guruInfo.nip}` : '-')
        };
      });
      setDaftarUser(mappedUsers);

      const { data: dataUsulan } = await supabase.from('usulan_lokasi_industri').select(`id, latitude, longitude, status, created_at, industri(nama_industri, alamat)`).eq('status', 'pending');
      setUsulanList(dataUsulan || []);

      const { data: dataAbsen } = await supabase.from('absensi').select('*').eq('tanggal', filterTanggal);
      if (dataSiswa) {
        const listAbsen = dataAbsen || [];
        setStatistikGlobal({ totalSiswa: dataSiswa.length, totalHadir: listAbsen.filter(a => a.status === 'hadir').length, totalIzinSakit: listAbsen.filter(a => a.status === 'sakit' || a.status === 'izin').length, totalAlfa: listAbsen.filter(a => a.status === 'alfa').length });

        const gabung = dataSiswa.map(siswa => {
          const abs = listAbsen.find(a => a.id_siswa === siswa.id);
          return { ...siswa, status: abs ? abs.status : 'belum absen', waktu: abs?.waktu_masuk || '-', keterangan: abs?.keterangan || '-' };
        });
        setRekapGlobal(gabung);
      }
    } catch (err) { console.error(err); }
  };

  const handleUbahRole = async (userId, roleBaru) => {
    try {
      await supabase.from('profiles').update({ role: roleBaru }).eq('id', userId);
      setModalNotif({ show: true, judul: 'Berhasil', pesan: `Role diubah menjadi ${roleBaru.toUpperCase()}`, tipe: 'success' });
      muatDataSuperAdmin();
    } catch (err) { setModalNotif({ show: true, judul: 'Gagal', pesan: err.message, tipe: 'danger' }); }
  };

  const handleAksiUsulan = async (usulan, aksi) => {
    try {
      if (aksi === 'setujui') {
        await supabase.from('usulan_lokasi_industri').update({ status: 'approved' }).eq('id', usulan.id);
        await supabase.from('industri').update({ latitude: usulan.latitude, longitude: usulan.longitude }).eq('id', usulan.industri.id);
        setModalNotif({ show: true, judul: 'Disetujui', pesan: `Koordinat industri diperbarui.`, tipe: 'success' });
      } else {
        await supabase.from('usulan_lokasi_industri').update({ status: 'rejected' }).eq('id', usulan.id);
        setModalNotif({ show: true, judul: 'Ditolak', pesan: 'Usulan ditolak.', tipe: 'danger' });
      }
      muatDataSuperAdmin();
    } catch (err) { setModalNotif({ show: true, judul: 'Error', pesan: err.message, tipe: 'danger' }); }
  };

  return (
    <div className="space-y-6 font-sans transition-colors duration-300">
      {modalNotif.show && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 p-8 rounded-[2rem] max-w-sm w-full shadow-2xl text-center border border-gray-100 dark:border-slate-800">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto text-3xl font-bold mb-4 ${modalNotif.tipe === 'success' ? 'bg-green-100 text-green-600 dark:bg-emerald-500/10 dark:text-emerald-400' : 'bg-red-100 text-red-600 dark:bg-rose-500/10 dark:text-rose-400'}`}>
              {modalNotif.tipe === 'success' ? '✓' : '✕'}
            </div>
            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{modalNotif.judul}</h3>
            <p className="text-gray-500 dark:text-slate-400 text-sm mb-6">{modalNotif.pesan}</p>
            <button onClick={() => setModalNotif({ show: false, judul: '', pesan: '', tipe: 'success' })} className="w-full font-bold py-3.5 rounded-2xl shadow-md text-white bg-blue-600 hover:bg-blue-700">Tutup</button>
          </div>
        </div>
      )}

      {/* HEADER SUPER ADMIN */}
      <div className="bg-[#2a75f3] dark:bg-blue-900 p-8 rounded-[2rem] shadow-lg shadow-blue-500/30 text-white flex flex-col sm:flex-row justify-between items-center gap-6 print:hidden">
        <div className="text-center sm:text-left">
          <h2 className="text-2xl font-bold mb-1">Super Admin Pusat</h2>
          <p className="text-blue-100 text-sm">Kendali Role User & Data Master</p>
        </div>
        <div className="bg-white/20 backdrop-blur-md px-6 py-4 rounded-2xl text-center">
          <p className="text-blue-100 text-xs uppercase font-bold mb-1">Identitas</p>
          <p className="font-bold text-lg">{profilSuperAdmin.nama}</p>
        </div>
      </div>

      {/* STATISTIK */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 print:hidden">
        <div className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 p-6 rounded-[2rem] text-center shadow-sm">
          <p className="text-gray-500 dark:text-slate-400 text-xs font-bold uppercase mb-2">Total Siswa</p>
          <p className="text-3xl font-black text-gray-900 dark:text-white">{statistikGlobal.totalSiswa}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 p-6 rounded-[2rem] text-center shadow-sm">
          <p className="text-gray-500 dark:text-slate-400 text-xs font-bold uppercase mb-2">Hadir</p>
          <p className="text-3xl font-black text-green-500 dark:text-emerald-400">{statistikGlobal.totalHadir}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 p-6 rounded-[2rem] text-center shadow-sm">
          <p className="text-gray-500 dark:text-slate-400 text-xs font-bold uppercase mb-2">Izin/Sakit</p>
          <p className="text-3xl font-black text-yellow-500 dark:text-amber-400">{statistikGlobal.totalIzinSakit}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 p-6 rounded-[2rem] text-center shadow-sm">
          <p className="text-gray-500 dark:text-slate-400 text-xs font-bold uppercase mb-2">Alfa</p>
          <p className="text-3xl font-black text-red-500 dark:text-rose-400">{statistikGlobal.totalAlfa}</p>
        </div>
      </div>

      {/* MANAJEMEN ROLE */}
      <div className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 p-6 sm:p-8 rounded-[2rem] shadow-sm print:hidden">
        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Manajemen Hak Akses (Role)</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-700 dark:text-slate-300">
            <thead className="bg-gray-50 dark:bg-slate-800/80 text-gray-500 dark:text-slate-400 uppercase text-xs font-bold">
              <tr>
                <th className="p-4 rounded-l-2xl">Nama Pengguna</th>
                <th className="p-4">Identitas</th>
                <th className="p-4">Role Saat Ini</th>
                <th className="p-4 rounded-r-2xl text-center">Ubah Menjadi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-slate-800/60">
              {daftarUser.map((usr) => (
                <tr key={usr.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/40">
                  <td className="p-4 font-bold text-gray-900 dark:text-white">{usr.nama}</td>
                  <td className="p-4 text-xs">{usr.identitas}</td>
                  <td className="p-4"><span className="px-3 py-1.5 bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 rounded-full text-xs font-bold uppercase">{usr.role}</span></td>
                  <td className="p-4 text-center">
                    <select value={usr.role} onChange={(e) => handleUbahRole(usr.id, e.target.value)} className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-gray-900 dark:text-white text-xs px-4 py-2 rounded-xl focus:ring-2 focus:ring-blue-500">
                      <option value="siswa">Siswa</option>
                      <option value="guru">Guru</option>
                      <option value="admin">Admin</option>
                      <option value="superadmin">Superadmin</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* PERSETUJUAN KOORDINAT & REKAP (Singkat) */}
      <div className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 p-6 sm:p-8 rounded-[2rem] shadow-sm print:hidden">
        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Verifikasi Titik GPS</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-700 dark:text-slate-300">
            <thead className="bg-gray-50 dark:bg-slate-800/80 text-gray-500 dark:text-slate-400 uppercase text-xs font-bold">
              <tr><th className="p-4 rounded-l-2xl">Industri</th><th className="p-4">Koordinat Usulan</th><th className="p-4 rounded-r-2xl text-center">Aksi</th></tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-slate-800/60">
              {usulanList.length > 0 ? usulanList.map((item) => (
                <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/40">
                  <td className="p-4 font-bold text-gray-900 dark:text-white">{item.industri?.nama_industri}</td>
                  <td className="p-4 text-xs font-mono text-blue-600 dark:text-blue-400">Lat: {item.latitude} <br/> Lng: {item.longitude}</td>
                  <td className="p-4 text-center">
                    <button onClick={() => handleAksiUsulan(item, 'setujui')} className="bg-green-500 text-white px-3 py-1.5 rounded-lg text-xs font-bold mr-2">Setujui</button>
                    <button onClick={() => handleAksiUsulan(item, 'tolak')} className="bg-red-500 text-white px-3 py-1.5 rounded-lg text-xs font-bold">Tolak</button>
                  </td>
                </tr>
              )) : <tr><td colSpan="3" className="p-6 text-center text-gray-400">Tidak ada usulan koordinat baru.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      
    </div>
  );
}