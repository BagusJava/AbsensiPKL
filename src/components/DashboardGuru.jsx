import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';

export default function DashboardGuru() {
  const [profilGuru, setProfilGuru] = useState({ nama: 'Memuat...', nip: '-' });
  const [listIndustri, setListIndustri] = useState([]);
  const [industriPilih, setIndustriPilih] = useState(null); 
  const [siswaIndustri, setSiswaIndustri] = useState([]);   
  const [formKoordinat, setFormKoordinat] = useState({ id_industri: '', lat: '', lng: '' });
  const [loading, setLoading] = useState(false);
  const [modalNotif, setModalNotif] = useState({ show: false, judul: '', pesan: '', tipe: 'success' });

  useEffect(() => {
    muatDataDashboardGuru();
  }, []);

  const muatDataDashboardGuru = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: dataGuru } = await supabase.from('guru').select('nama_lengkap, nip').eq('id', user.id).maybeSingle();
        setProfilGuru({ nama: dataGuru?.nama_lengkap || 'Guru Pembimbing', nip: dataGuru?.nip || (user.email ? user.email.split('@')[0] : '-') });
      }
      const { data: dataInd } = await supabase.from('industri').select('*');
      setListIndustri(dataInd || []);
    } catch (err) { console.error(err); }
  };

  const pilihIndustri = async (industri) => {
    setIndustriPilih(industri);
    try {
      const hariIni = new Date().toISOString().split('T')[0];
      const { data: dataSiswa } = await supabase.from('siswa').select('*').eq('id_industri', industri.id);
      const { data: dataAbsen } = await supabase.from('absensi').select('*').eq('tanggal', hariIni);

      const hasilGabung = dataSiswa.map(siswa => {
        const absenHariIni = dataAbsen.find(a => a.id_siswa === siswa.id);
        let statusText = 'belum absen';
        let jenisStatusAsli = 'sakit';
        let perluValidasi = false;

        if (absenHariIni) {
          jenisStatusAsli = absenHariIni.status;
          if (absenHariIni.status === 'hadir') { statusText = 'hadir'; } 
          else if (absenHariIni.status === 'sakit' || absenHariIni.status === 'izin') {
            if (absenHariIni.keterangan?.toLowerCase().includes('sudah di setujui')) statusText = `${absenHariIni.status} (sudah di setujui)`;
            else { statusText = `${absenHariIni.status} (menunggu konfirmasi)`; perluValidasi = true; }
          } else if (absenHariIni.status === 'alfa') statusText = 'alfa (ditolak guru)';
        }

        return { ...siswa, idAbsen: absenHariIni?.id || null, jenisStatusAsli, statusAbsen: statusText, perluValidasi, waktu: absenHariIni?.waktu_masuk || '-', keterangan: absenHariIni?.keterangan || '-' };
      });
      setSiswaIndustri(hasilGabung);
    } catch (error) { console.error(error); }
  };

  const handleKonfirmasiIzin = async (idAbsen, jenisStatus, aksi) => {
    try {
      if (aksi === 'setujui') {
        await supabase.from('absensi').update({ keterangan: `${jenisStatus} (sudah di setujui pembimbing pkl)` }).eq('id', idAbsen);
        setModalNotif({ show: true, judul: 'Disetujui', pesan: 'Pengajuan telah disetujui.', tipe: 'success' });
      } else {
        await supabase.from('absensi').update({ status: 'alfa', keterangan: '[DITOLAK] Alasan tidak valid (Alfa)' }).eq('id', idAbsen);
        setModalNotif({ show: true, judul: 'Ditolak', pesan: 'Status diubah menjadi ALFA.', tipe: 'danger' });
      }
      if (industriPilih) await pilihIndustri(industriPilih);
    } catch (err) { setModalNotif({ show: true, judul: 'Error', pesan: err.message, tipe: 'danger' }); }
  };

  const ambilGpsSekarang = () => {
    navigator.geolocation?.getCurrentPosition(
      (pos) => { setFormKoordinat(prev => ({ ...prev, lat: pos.coords.latitude, lng: pos.coords.longitude })); setModalNotif({ show: true, judul: 'Berhasil', pesan: 'GPS didapatkan!', tipe: 'success' }); },
      () => setModalNotif({ show: true, judul: 'Gagal', pesan: 'Gagal ambil GPS.', tipe: 'danger' })
    );
  };

  const kirimUsulanKoordinat = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      await supabase.from('usulan_lokasi_industri').insert([{ id_industri: formKoordinat.id_industri, id_guru: user.id, latitude: parseFloat(formKoordinat.lat), longitude: parseFloat(formKoordinat.lng), status: 'pending' }]);
      setModalNotif({ show: true, judul: 'Terkirim', pesan: 'Menunggu persetujuan Admin.', tipe: 'success' });
      setFormKoordinat({ id_industri: '', lat: '', lng: '' });
    } catch (err) { setModalNotif({ show: true, judul: 'Gagal', pesan: err.message, tipe: 'danger' }); } finally { setLoading(false); }
  };

  return (
    <div className="space-y-6 font-sans transition-colors duration-300">
      {/* MODAL NOTIFIKASI */}
      {modalNotif.show && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-900 p-8 rounded-[2rem] max-w-sm w-full shadow-2xl text-center border border-gray-100 dark:border-slate-800">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto text-3xl font-bold mb-4 ${modalNotif.tipe === 'success' ? 'bg-green-100 text-green-600 dark:bg-emerald-500/10 dark:text-emerald-400' : 'bg-red-100 text-red-600 dark:bg-rose-500/10 dark:text-rose-400'}`}>
              {modalNotif.tipe === 'success' ? '✓' : '✕'}
            </div>
            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{modalNotif.judul}</h3>
            <p className="text-gray-500 dark:text-slate-400 text-sm mb-6">{modalNotif.pesan}</p>
            <button onClick={() => setModalNotif({ show: false, judul: '', pesan: '', tipe: 'success' })} className="w-full font-bold py-3.5 rounded-2xl shadow-md text-white bg-blue-600 hover:bg-blue-700 transition-all">
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* 1. PROFIL GURU (Kartu Biru) */}
      <div className="bg-gradient-to-br from-blue-600 to-blue-500 p-8 rounded-[2rem] shadow-lg shadow-blue-500/30 text-white flex flex-col sm:flex-row justify-between items-center gap-6">
        <div className="text-center sm:text-left">
          <h2 className="text-2xl font-bold mb-1">Dashboard Guru Pembimbing</h2>
          <p className="text-blue-100 text-sm">Kelola titik koordinat & validasi absen siswa.</p>
        </div>
        <div className="bg-white/20 backdrop-blur-md px-6 py-4 rounded-2xl text-center border border-white/20 w-full sm:w-auto">
          <p className="text-blue-100 text-xs uppercase font-semibold mb-1">Identitas Anda</p>
          <p className="font-bold text-lg">{profilGuru.nama}</p>
          <p className="text-blue-200 text-xs font-mono mt-1">NIP: {profilGuru.nip}</p>
        </div>
      </div>

      {/* 2. PILIH INDUSTRI */}
      <div className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 p-6 sm:p-8 rounded-[2rem] shadow-sm">
        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Tempat PKL Binaan</h3>
        <p className="text-gray-500 dark:text-slate-400 text-sm mb-6">Pilih industri untuk validasi absensi.</p>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {listIndustri.map((ind) => (
            <div key={ind.id} onClick={() => pilihIndustri(ind)} className={`p-5 rounded-2xl border cursor-pointer transition-all ${industriPilih?.id === ind.id ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-500 shadow-md' : 'bg-gray-50 dark:bg-slate-800/60 border-gray-100 dark:border-slate-700/60 hover:border-gray-300 dark:hover:border-slate-500'}`}>
              <h4 className="font-bold text-gray-900 dark:text-white text-base">{ind.nama_industri}</h4>
              <p className="text-xs text-gray-500 dark:text-slate-400 mt-1">{ind.alamat}</p>
              <span className="inline-block mt-3 text-xs text-blue-600 dark:text-blue-400 font-semibold bg-blue-100 dark:bg-blue-900/30 px-3 py-1.5 rounded-full">🔍 Cek Siswa</span>
            </div>
          ))}
        </div>
      </div>

      {/* 3. DETAIL SISWA & VALIDASI */}
      {industriPilih && (
        <div className="bg-white dark:bg-slate-900 border-2 border-blue-500/20 dark:border-blue-500/40 p-6 sm:p-8 rounded-[2rem] shadow-lg animate-fadeIn">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">Siswa di {industriPilih.nama_industri}</h3>
              <p className="text-xs text-gray-500 dark:text-slate-400">Validasi pengajuan hari ini</p>
            </div>
            <button onClick={() => setIndustriPilih(null)} className="bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300 px-4 py-2 rounded-xl text-xs font-bold transition-all hover:bg-gray-200 dark:hover:bg-slate-700">Tutup</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-700 dark:text-slate-300">
              <thead className="bg-gray-50 dark:bg-slate-800/80 text-gray-500 dark:text-slate-400 uppercase text-xs font-bold">
                <tr>
                  <th className="p-4 rounded-l-2xl">Siswa / NISN</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Keterangan</th>
                  <th className="p-4 rounded-r-2xl text-center">Aksi Guru</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-slate-800/60">
                {siswaIndustri.length > 0 ? (
                  siswaIndustri.map((s) => (
                    <tr key={s.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/40 transition">
                      <td className="p-4">
                        <p className="font-bold text-gray-900 dark:text-white">{s.nama_lengkap}</p>
                        <p className="text-xs text-gray-500 dark:text-slate-400">{s.nisn}</p>
                      </td>
                      <td className="p-4">
                        <span className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase ${s.statusAbsen.includes('hadir') ? 'bg-green-100 text-green-700 dark:bg-emerald-500/10 dark:text-emerald-400' : s.statusAbsen.includes('menunggu') ? 'bg-yellow-100 text-yellow-700 dark:bg-amber-500/10 dark:text-amber-400' : s.statusAbsen.includes('setuju') ? 'bg-blue-100 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400' : 'bg-red-100 text-red-700 dark:bg-rose-500/10 dark:text-rose-400'}`}>
                          {s.statusAbsen}
                        </span>
                      </td>
                      <td className="p-4 text-xs font-medium text-gray-600 dark:text-slate-400">{s.keterangan !== '-' ? `📝 ${s.keterangan}` : '-'}</td>
                      <td className="p-4 text-center">
                        {s.perluValidasi ? (
                          <div className="flex justify-center gap-2">
                            <button onClick={() => handleKonfirmasiIzin(s.idAbsen, s.jenisStatusAsli, 'setujui')} className="bg-green-500 hover:bg-green-600 text-white px-3 py-2 rounded-xl text-xs font-bold shadow-sm">✓ Setuju</button>
                            <button onClick={() => handleKonfirmasiIzin(s.idAbsen, s.jenisStatusAsli, 'tolak')} className="bg-red-500 hover:bg-red-600 text-white px-3 py-2 rounded-xl text-xs font-bold shadow-sm">✕ Tolak</button>
                          </div>
                        ) : <span className="text-xs text-gray-400">-</span>}
                      </td>
                    </tr>
                  ))
                ) : <tr><td colSpan="4" className="p-6 text-center text-gray-400">Belum ada data siswa.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. FORM KOORDINAT */}
      <div className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 p-6 sm:p-8 rounded-[2rem] shadow-sm">
        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Perbarui Koordinat GPS Industri</h3>
        <p className="text-gray-500 dark:text-slate-400 text-sm mb-6">Ajukan perubahan koordinat GPS jika lokasi pabrik/kantor berpindah.</p>
        <form onSubmit={kirimUsulanKoordinat} className="space-y-5 max-w-2xl">
          <div>
            <label className="block text-gray-600 dark:text-slate-300 text-xs font-bold mb-2 ml-1">Pilih Industri</label>
            <select value={formKoordinat.id_industri} onChange={(e) => setFormKoordinat({ ...formKoordinat, id_industri: e.target.value })} className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-gray-900 dark:text-white px-4 py-3.5 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all" required>
              <option value="">-- Pilih Industri --</option>
              {listIndustri.map(ind => <option key={ind.id} value={ind.id}>{ind.nama_industri}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-gray-600 dark:text-slate-300 text-xs font-bold mb-2 ml-1">Latitude</label>
              <input type="text" value={formKoordinat.lat} onChange={(e) => setFormKoordinat({ ...formKoordinat, lat: e.target.value })} placeholder="Contoh: -8.1430" className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-gray-900 dark:text-white px-4 py-3.5 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all" required />
            </div>
            <div>
              <label className="block text-gray-600 dark:text-slate-300 text-xs font-bold mb-2 ml-1">Longitude</label>
              <input type="text" value={formKoordinat.lng} onChange={(e) => setFormKoordinat({ ...formKoordinat, lng: e.target.value })} placeholder="Contoh: 112.5851" className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-gray-900 dark:text-white px-4 py-3.5 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all" required />
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button type="button" onClick={ambilGpsSekarang} className="bg-green-50 hover:bg-green-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-green-700 dark:text-emerald-400 font-bold px-6 py-3.5 rounded-2xl transition-all border border-green-200 dark:border-emerald-500/30">📍 Ambil Lokasi Saya Saat Ini</button>
            <button type="submit" disabled={loading} className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3.5 rounded-2xl font-bold transition-all shadow-md shadow-blue-600/30 disabled:opacity-50">Kirim Usulan</button>
          </div>
        </form>
      </div>
    </div>
  )
}