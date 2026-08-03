import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';

export default function DashboardAdmin() {
  const [profilAdmin, setProfilAdmin] = useState({ nama: 'Admin Sekolah', role: 'ADMIN' });
  const [usulanList, setUsulanList] = useState([]);
  const [statistikGlobal, setStatistikGlobal] = useState({ totalSiswa: 0, totalHadir: 0, totalIzinSakit: 0, totalAlfa: 0 });
  const [rekapGlobal, setRekapGlobal] = useState([]);
  const [filterTanggal, setFilterTanggal] = useState(new Date().toISOString().split('T')[0]);
  const [modalNotif, setModalNotif] = useState({ show: false, judul: '', pesan: '', tipe: 'success' });

  useEffect(() => { muatDataAdmin(); }, [filterTanggal]);

  const muatDataAdmin = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) setProfilAdmin({ nama: user.email ? user.email.split('@')[0].toUpperCase() : 'ADMIN', role: 'ADMIN SEKOLAH' });

      const { data: dataUsulan } = await supabase.from('usulan_lokasi_industri').select(`id, latitude, longitude, status, created_at, industri ( id, nama_industri, alamat )`).eq('status', 'pending').order('created_at', { ascending: false });
      setUsulanList(dataUsulan || []);

      const { data: dataSiswa } = await supabase.from('siswa').select(`id, nisn, nama_lengkap, industri ( nama_industri )`);
      const { data: dataAbsen } = await supabase.from('absensi').select('*').eq('tanggal', filterTanggal);

      if (dataSiswa) {
        const listAbsenHariIni = dataAbsen || [];
        setStatistikGlobal({ totalSiswa: dataSiswa.length, totalHadir: listAbsenHariIni.filter(a => a.status === 'hadir').length, totalIzinSakit: listAbsenHariIni.filter(a => a.status === 'sakit' || a.status === 'izin').length, totalAlfa: listAbsenHariIni.filter(a => a.status === 'alfa').length });

        const gabungRekap = dataSiswa.map(siswa => {
          const abs = listAbsenHariIni.find(a => a.id_siswa === siswa.id);
          return { ...siswa, status: abs ? abs.status : 'belum absen', waktu: abs?.waktu_masuk || '-', keterangan: abs?.keterangan || '-' };
        });
        setRekapGlobal(gabungRekap);
      }
    } catch (err) { console.error(err); }
  };

  const handleAksiUsulan = async (usulan, aksi) => {
    try {
      if (aksi === 'setujui') {
        await supabase.from('usulan_lokasi_industri').update({ status: 'approved' }).eq('id', usulan.id);
        await supabase.from('industri').update({ latitude: usulan.latitude, longitude: usulan.longitude }).eq('id', usulan.industri.id);
        setModalNotif({ show: true, judul: 'Disetujui', pesan: `Koordinat GPS diperbarui.`, tipe: 'success' });
      } else {
        await supabase.from('usulan_lokasi_industri').update({ status: 'rejected' }).eq('id', usulan.id);
        setModalNotif({ show: true, judul: 'Ditolak', pesan: 'Usulan ditolak.', tipe: 'danger' });
      }
      muatDataAdmin();
    } catch (err) { setModalNotif({ show: true, judul: 'Error', pesan: err.message, tipe: 'danger' }); }
  };

  const cetakPDF = () => { window.print(); };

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
            <button onClick={() => setModalNotif({ show: false, judul: '', pesan: '', tipe: 'success' })} className="w-full font-bold py-3.5 rounded-2xl shadow-md text-white bg-blue-600 hover:bg-blue-700 transition-all">Tutup</button>
          </div>
        </div>
      )}

      {/* 1. PROFIL ADMIN */}
      <div className="bg-gradient-to-br from-indigo-600 to-indigo-500 dark:from-indigo-900 dark:to-indigo-800 p-8 rounded-[2rem] shadow-lg shadow-indigo-500/30 text-white flex flex-col sm:flex-row justify-between items-center gap-6 print:hidden">
        <div className="text-center sm:text-left">
          <h2 className="text-2xl font-bold mb-1">Dashboard Admin</h2>
          <p className="text-indigo-100 text-sm">Pusat kontrol absensi dan usulan koordinat.</p>
        </div>
        <div className="bg-white/20 backdrop-blur-md px-6 py-4 rounded-2xl text-center border border-white/20">
          <p className="text-indigo-100 text-xs uppercase font-semibold mb-1">Role Akun</p>
          <p className="font-bold text-lg">{profilAdmin.nama}</p>
        </div>
      </div>

      {/* 2. STATISTIK */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 print:hidden">
        <div className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 p-6 rounded-[2rem] shadow-sm text-center">
          <p className="text-gray-500 dark:text-slate-400 text-xs font-bold uppercase mb-2">Total Siswa</p>
          <p className="text-3xl font-black text-gray-900 dark:text-white">{statistikGlobal.totalSiswa}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 p-6 rounded-[2rem] shadow-sm text-center">
          <p className="text-gray-500 dark:text-slate-400 text-xs font-bold uppercase mb-2">Hadir</p>
          <p className="text-3xl font-black text-green-500 dark:text-emerald-400">{statistikGlobal.totalHadir}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 p-6 rounded-[2rem] shadow-sm text-center">
          <p className="text-gray-500 dark:text-slate-400 text-xs font-bold uppercase mb-2">Izin/Sakit</p>
          <p className="text-3xl font-black text-yellow-500 dark:text-amber-400">{statistikGlobal.totalIzinSakit}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 p-6 rounded-[2rem] shadow-sm text-center">
          <p className="text-gray-500 dark:text-slate-400 text-xs font-bold uppercase mb-2">Alfa</p>
          <p className="text-3xl font-black text-red-500 dark:text-rose-400">{statistikGlobal.totalAlfa}</p>
        </div>
      </div>

      {/* 3. USULAN KOORDINAT */}
      <div className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 p-6 sm:p-8 rounded-[2rem] shadow-sm print:hidden">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">Usulan Koordinat Baru</h3>
          <span className="text-xs text-yellow-700 bg-yellow-100 dark:bg-amber-500/10 dark:text-amber-400 px-4 py-2 rounded-full font-bold">
            {usulanList.length} Pending
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-700 dark:text-slate-300">
            <thead className="bg-gray-50 dark:bg-slate-800/80 text-gray-500 dark:text-slate-400 uppercase text-xs font-bold">
              <tr>
                <th className="p-4 rounded-l-2xl">Industri & Alamat</th>
                <th className="p-4">Koordinat GPS</th>
                <th className="p-4 rounded-r-2xl text-center">Aksi Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-slate-800/60">
              {usulanList.length > 0 ? usulanList.map((item) => (
                <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/40">
                  <td className="p-4"><p className="font-bold text-gray-900 dark:text-white">{item.industri?.nama_industri}</p><p className="text-xs text-gray-500">{item.industri?.alamat}</p></td>
                  <td className="p-4 text-xs font-mono text-indigo-600 dark:text-indigo-400">Lat: {item.latitude}<br/>Lng: {item.longitude}</td>
                  <td className="p-4 text-center">
                    <div className="flex justify-center gap-2">
                      <button onClick={() => handleAksiUsulan(item, 'setujui')} className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-sm">Setujui</button>
                      <button onClick={() => handleAksiUsulan(item, 'tolak')} className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-sm">Tolak</button>
                    </div>
                  </td>
                </tr>
              )) : <tr><td colSpan="3" className="p-6 text-center text-gray-400 font-medium">Tidak ada usulan baru.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. REKAP ABSEN & CETAK */}
      <div className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 p-6 sm:p-8 rounded-[2rem] shadow-sm">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 print:hidden">
          <div><h3 className="text-lg font-bold text-gray-900 dark:text-white">Rekap Kehadiran Harian</h3></div>
          <div className="flex gap-3">
            <input type="date" value={filterTanggal} onChange={(e) => setFilterTanggal(e.target.value)} className="bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-gray-900 dark:text-white px-4 py-2.5 rounded-2xl text-sm font-bold focus:outline-none" />
            <button onClick={cetakPDF} className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 rounded-2xl font-bold text-sm shadow-md shadow-indigo-600/30">🖨️ Cetak</button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-700 dark:text-slate-300">
            <thead className="bg-gray-50 dark:bg-slate-800/80 text-gray-500 dark:text-slate-400 uppercase text-xs font-bold">
              <tr>
                <th className="p-4 rounded-l-2xl">Siswa / NISN</th>
                <th className="p-4">Industri</th>
                <th className="p-4">Status</th>
                <th className="p-4">Masuk</th>
                <th className="p-4 rounded-r-2xl">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-slate-800/60">
              {rekapGlobal.length > 0 ? rekapGlobal.map((item) => (
                <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/40">
                  <td className="p-4"><p className="font-bold text-gray-900 dark:text-white">{item.nama_lengkap}</p><p className="text-xs text-gray-500">{item.nisn}</p></td>
                  <td className="p-4 font-medium text-gray-600 dark:text-slate-400">{item.industri?.nama_industri || '-'}</td>
                  <td className="p-4"><span className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase ${item.status === 'hadir' ? 'bg-green-100 text-green-700 dark:bg-emerald-500/10 dark:text-emerald-400' : item.status.includes('sakit') || item.status.includes('izin') ? 'bg-yellow-100 text-yellow-700 dark:bg-amber-500/10 dark:text-amber-400' : 'bg-red-100 text-red-700 dark:bg-rose-500/10 dark:text-rose-400'}`}>{item.status}</span></td>
                  <td className="p-4 font-mono text-xs">{item.waktu}</td>
                  <td className="p-4 text-xs text-gray-500 dark:text-slate-400">{item.keterangan}</td>
                </tr>
              )) : <tr><td colSpan="5" className="p-6 text-center text-gray-400">Belum ada data untuk tanggal ini.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}