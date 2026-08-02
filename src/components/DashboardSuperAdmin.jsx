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

  useEffect(() => {
    muatDataSuperAdmin();
  }, [filterTanggal]);

  const muatDataSuperAdmin = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setProfilSuperAdmin({
          nama: user.email ? user.email.split('@')[0].toUpperCase() : 'SUPERADMIN',
          role: 'PUSAT KENDALI UTAMA'
        });
      }

      // 1. Ambil semua data profiles user di sistem
      const { data: dataProfiles } = await supabase
        .from('profiles')
        .select(`id, role`);

      const { data: dataSiswa } = await supabase.from('siswa').select('id, nama_lengkap, nisn, industri(nama_industri)');
      const { data: dataGuru } = await supabase.from('guru').select('id, nama_lengkap, nip');

      const mappedUsers = (dataProfiles || []).map(p => {
        const siswaInfo = (dataSiswa || []).find(s => s.id === p.id);
        const guruInfo = (dataGuru || []).find(g => g.id === p.id);
        let nama = 'Administrator / System';
        let identitas = '-';

        if (siswaInfo) {
          nama = siswaInfo.nama_lengkap;
          identitas = `NISN: ${siswaInfo.nisn} (${siswaInfo.industri?.nama_industri || 'Tanpa Industri'})`;
        } else if (guruInfo) {
          nama = guruInfo.nama_lengkap;
          identitas = `NIP: ${guruInfo.nip}`;
        }

        return {
          id: p.id,
          role: p.role,
          nama: nama,
          identitas: identitas
        };
      });

      setDaftarUser(mappedUsers);

      // 2. Ambil daftar usulan koordinat industri
      const { data: dataUsulan } = await supabase
        .from('usulan_lokasi_industri')
        .select(`
          id,
          latitude,
          longitude,
          status,
          created_at,
          industri ( id, nama_industri, alamat )
        `)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      setUsulanList(dataUsulan || []);

      // 3. Statistik Global & Rekap Absen
      const { data: allSiswa } = await supabase.from('siswa').select(`id, nisn, nama_lengkap, industri ( nama_industri )`);
      const { data: dataAbsen } = await supabase.from('absensi').select('*').eq('tanggal', filterTanggal);

      if (allSiswa) {
        const totalS = allSiswa.length;
        const listAbsenHariIni = dataAbsen || [];
        
        const totalH = listAbsenHariIni.filter(a => a.status === 'hadir').length;
        const totalIS = listAbsenHariIni.filter(a => a.status === 'sakit' || a.status === 'izin').length;
        const totalA = listAbsenHariIni.filter(a => a.status === 'alfa').length;

        setStatistikGlobal({
          totalSiswa: totalS,
          totalHadir: totalH,
          totalIzinSakit: totalIS,
          totalAlfa: totalA
        });

        const gabungRekap = allSiswa.map(siswa => {
          const abs = listAbsenHariIni.find(a => a.id_siswa === siswa.id);
          return {
            ...siswa,
            status: abs ? abs.status : 'belum absen',
            waktu: abs?.waktu_masuk || '-',
            keterangan: abs?.keterangan || '-'
          };
        });
        setRekapGlobal(gabungRekap);
      }

    } catch (err) {
      console.error("Gagal memuat data superadmin:", err.message);
    }
  };

  // Ubah Role User (Promosi/Demosi Hak Akses)
  const handleUbahRole = async (userId, roleBaru) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ role: roleBaru })
        .eq('id', userId);

      if (error) throw error;

      setModalNotif({
        show: true,
        judul: 'Role Berhasil Diubah',
        pesan: `Hak akses pengguna berhasil diperbarui menjadi ${roleBaru.toUpperCase()}.`,
        tipe: 'success'
      });
      muatDataSuperAdmin();
    } catch (err) {
      setModalNotif({
        show: true,
        judul: 'Gagal Mengubah Role',
        pesan: err.message,
        tipe: 'danger'
      });
    }
  };

  const handleAksiUsulan = async (usulan, aksi) => {
    try {
      if (aksi === 'setujui') {
        await supabase.from('usulan_lokasi_industri').update({ status: 'approved' }).eq('id', usulan.id);
        await supabase.from('industri').update({ latitude: usulan.latitude, longitude: usulan.longitude }).eq('id', usulan.industri.id);

        setModalNotif({
          show: true,
          judul: 'Usulan Disetujui',
          pesan: `Koordinat GPS untuk ${usulan.industri.nama_industri} berhasil diperbarui secara resmi.`,
          tipe: 'success'
        });
      } else {
        await supabase.from('usulan_lokasi_industri').update({ status: 'rejected' }).eq('id', usulan.id);
        setModalNotif({
          show: true,
          judul: 'Usulan Ditolak',
          pesan: 'Usulan titik koordinat ditolak.',
          tipe: 'danger'
        });
      }
      muatDataSuperAdmin();
    } catch (err) {
      setModalNotif({ show: true, judul: 'Error', pesan: err.message, tipe: 'danger' });
    }
  };

  const cetakPDF = () => { window.print(); };

  return (
    <div className="space-y-6 text-white font-sans relative">
      {/* MODAL NOTIFIKASI */}
      {modalNotif.show && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-700 p-6 sm:p-8 rounded-3xl max-w-md w-full shadow-2xl text-center space-y-5">
            <div className={`w-14 h-14 rounded-full flex items-center justify-center mx-auto text-2xl font-bold border shadow-inner ${
              modalNotif.tipe === 'success' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
            }`}>
              {modalNotif.tipe === 'success' ? '✓' : '✕'}
            </div>
            <div>
              <h3 className="text-xl font-bold text-white mb-1">{modalNotif.judul}</h3>
              <p className="text-slate-300 text-sm">{modalNotif.pesan}</p>
            </div>
            <button 
              onClick={() => setModalNotif({ show: false, judul: '', pesan: '', tipe: 'success' })}
              className={`w-full font-semibold py-3.5 rounded-2xl transition cursor-pointer shadow-lg text-white ${
                modalNotif.tipe === 'success' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'
              }`}
            >
              Mengerti & Tutup
            </button>
          </div>
        </div>
      )}

      {/* 1. PROFIL SUPER ADMIN */}
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl shadow-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 print:hidden">
        <div>
          <h2 className="text-xl font-bold text-rose-400 tracking-wide">Dashboard Super Admin Pusat</h2>
          <p className="text-slate-400 text-sm mt-0.5">Kontrol penuh sistem: Manajemen hak akses user, verifikasi koordinat, dan rekapitulasi.</p>
        </div>
        <div className="bg-slate-800/80 px-5 py-3 rounded-2xl border border-slate-700/60 text-sm shadow-inner">
          <p className="text-slate-400 text-xs">Pusat Kendali</p>
          <p className="font-bold text-white text-base mt-0.5">{profilSuperAdmin.nama}</p>
          <p className="text-xs text-rose-300 font-mono mt-0.5">ROLE: {profilSuperAdmin.role}</p>
        </div>
      </div>

      {/* 2. STATISTIK GLOBAL */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 print:hidden">
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-3xl shadow-lg">
          <p className="text-slate-400 text-xs font-medium">Total Siswa PKL</p>
          <p className="text-2xl font-bold text-white mt-1">{statistikGlobal.totalSiswa}</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-3xl shadow-lg">
          <p className="text-slate-400 text-xs font-medium">Hadir Hari Ini</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">{statistikGlobal.totalHadir}</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-3xl shadow-lg">
          <p className="text-slate-400 text-xs font-medium">Izin / Sakit</p>
          <p className="text-2xl font-bold text-amber-400 mt-1">{statistikGlobal.totalIzinSakit}</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-3xl shadow-lg">
          <p className="text-slate-400 text-xs font-medium">Alfa / Belum Absen</p>
          <p className="text-2xl font-bold text-rose-400 mt-1">{statistikGlobal.totalAlfa}</p>
        </div>
      </div>

      {/* 3. MANAJEMEN HAK AKSES USER (SUPERADMIN FEATURE) */}
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl shadow-xl print:hidden">
        <h3 className="text-lg font-bold text-white mb-1">Manajemen Hak Akses Pengguna (Role Management)</h3>
        <p className="text-slate-400 text-sm mb-4">Superadmin dapat mengubah hak akses pengguna di sistem secara instan.</p>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-800/80 text-slate-400 uppercase text-xs">
              <tr>
                <th className="p-3.5 rounded-l-2xl">Nama Pengguna</th>
                <th className="p-3.5">Identitas / Detail</th>
                <th className="p-3.5">Role Saat Ini</th>
                <th className="p-3.5 rounded-r-2xl text-center">Ubah Role Menjadi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {daftarUser.length > 0 ? (
                daftarUser.map((usr) => (
                  <tr key={usr.id} className="hover:bg-slate-800/40 transition">
                    <td className="p-3.5 font-bold text-white">{usr.nama}</td>
                    <td className="p-3.5 text-xs text-slate-400">{usr.identitas}</td>
                    <td className="p-3.5">
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold uppercase ${
                        usr.role === 'superadmin' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                        usr.role === 'admin' ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20' :
                        usr.role === 'guru' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' :
                        'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      }`}>
                        {usr.role}
                      </span>
                    </td>
                    <td className="p-3.5 text-center">
                      <select 
                        value={usr.role}
                        onChange={(e) => handleUbahRole(usr.id, e.target.value)}
                        className="bg-slate-800 border border-slate-700 text-white text-xs px-3.5 py-2 rounded-xl focus:outline-none focus:border-rose-500 cursor-pointer"
                      >
                        <option value="siswa">Siswa</option>
                        <option value="guru">Guru</option>
                        <option value="admin">Admin</option>
                        <option value="superadmin">Superadmin</option>
                      </select>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="4" className="p-6 text-center text-slate-500">Tidak ada data pengguna ditemukan.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. PERSETUJUAN USULAN KOORDINAT INDUSTRI */}
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl shadow-xl print:hidden">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold text-white">Verifikasi Usulan Titik Koordinat Industri</h3>
          <span className="text-xs text-amber-400 bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20">
            {usulanList.length} Pending Approval
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-800/80 text-slate-400 uppercase text-xs">
              <tr>
                <th className="p-3.5 rounded-l-2xl">Nama Industri</th>
                <th className="p-3.5">Titik Koordinat (Lat, Lng)</th>
                <th className="p-3.5">Waktu Usulan</th>
                <th className="p-3.5 rounded-r-2xl text-center">Aksi Superadmin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {usulanList.length > 0 ? (
                usulanList.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-800/40 transition">
                    <td className="p-3.5 font-bold text-white">
                      {item.industri?.nama_industri || 'Industri'}
                      <p className="text-xs text-slate-400 font-normal">{item.industri?.alamat}</p>
                    </td>
                    <td className="p-3.5 font-mono text-xs text-rose-300">
                      Lat: {item.latitude}, Lng: {item.longitude}
                    </td>
                    <td className="p-3.5 text-xs text-slate-400">
                      {new Date(item.created_at).toLocaleString('id-ID')}
                    </td>
                    <td className="p-3.5 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button 
                          onClick={() => handleAksiUsulan(item, 'setujui')}
                          className="bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer shadow"
                        >
                          ✓ Setujui
                        </button>
                        <button 
                          onClick={() => handleAksiUsulan(item, 'tolak')}
                          className="bg-rose-600 hover:bg-rose-500 text-white px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer shadow"
                        >
                          ✕ Tolak
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="4" className="p-6 text-center text-slate-500">Tidak ada usulan koordinat baru.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. REKAPITULASI TOTAL & CETAK PDF */}
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl shadow-xl">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 print:hidden">
          <div>
            <h3 className="text-lg font-bold text-white">Rekapitulasi Kehadiran Total Siswa</h3>
            <p className="text-slate-400 text-xs">Laporan kehadiran seluruh siswa magang berdasarkan tanggal.</p>
          </div>
          <div className="flex items-center gap-3">
            <input 
              type="date"
              value={filterTanggal}
              onChange={(e) => setFilterTanggal(e.target.value)}
              className="bg-slate-800 border border-slate-700 text-white px-4 py-2.5 rounded-2xl text-sm focus:outline-none focus:border-rose-500"
            />
            <button 
              onClick={cetakPDF}
              className="bg-rose-600 hover:bg-rose-500 text-white px-5 py-2.5 rounded-2xl font-semibold text-sm transition cursor-pointer shadow-lg shadow-rose-600/20 flex items-center gap-2"
            >
              🖨️ Cetak PDF
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-800/80 text-slate-400 uppercase text-xs">
              <tr>
                <th className="p-3.5 rounded-l-2xl">Nama Siswa / NISN</th>
                <th className="p-3.5">Tempat PKL (Industri)</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Jam Masuk</th>
                <th className="p-3.5 rounded-r-2xl">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {rekapGlobal.length > 0 ? (
                rekapGlobal.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-800/40 transition">
                    <td className="p-3.5">
                      <p className="font-bold text-white">{item.nama_lengkap}</p>
                      <p className="text-xs text-slate-400">NISN: {item.nisn}</p>
                    </td>
                    <td className="p-3.5 text-blue-300">{item.industri?.nama_industri || '-'}</td>
                    <td className="p-3.5">
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold uppercase ${
                        item.status === 'hadir' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                        item.status.includes('sakit') || item.status.includes('izin') ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                        'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                      }`}>
                        {item.status}
                      </span>
                    </td>
                    <td className="p-3.5">{item.waktu}</td>
                    <td className="p-3.5 text-slate-400 text-xs">{item.keterangan}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="p-6 text-center text-slate-500">Belum ada data rekapitulasi untuk tanggal ini.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}