import React, { useState, useEffect, useRef, useCallback } from 'react';
import Webcam from 'react-webcam';
import { supabase } from '../lib/supabaseClient';

export default function DashboardSiswa() {
  const [menuAktif, setMenuAktif] = useState(null);
  const [lokasi, setLokasi] = useState(null);
  const [foto, setFoto] = useState(null);
  const [loading, setLoading] = useState(false);
  const webcamRef = useRef(null);

  const [profilSiswa, setProfilSiswa] = useState({ nisn: '-', nama_lengkap: 'Memuat...', nama_industri: '-', alamat_industri: 'Memuat...' });
  const [riwayatAbsen, setRiwayatAbsen] = useState([]);
  const [modalNotif, setModalNotif] = useState({ show: false, pesan: '', tipe: 'hadir' });
  const [jenisIjin, setJenisIjin] = useState('sakit');
  const [keteranganIjin, setKeteranganIjin] = useState('');

  useEffect(() => {
    ambilDataSiswaDanRiwayat();
  }, []);

  const ambilDataSiswaDanRiwayat = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: dataSiswa } = await supabase.from('siswa').select(`nisn, nama_lengkap, industri (nama_industri, alamat)`).eq('id', user.id).maybeSingle();
      if (dataSiswa) {
        setProfilSiswa({ 
          nisn: dataSiswa.nisn || '-', 
          nama_lengkap: dataSiswa.nama_lengkap || 'Siswa PKL', 
          nama_industri: dataSiswa.industri?.nama_industri || 'Belum ditentukan',
          alamat_industri: dataSiswa.industri?.alamat || 'Lokasi belum diatur'
        });
      }

      const satuMingguLalu = new Date();
      satuMingguLalu.setDate(satuMingguLalu.getDate() - 7);
      const tanggalBatas = satuMingguLalu.toISOString().split('T')[0];

      const { data: dataLog } = await supabase.from('absensi').select('*').eq('id_siswa', user.id).gte('tanggal', tanggalBatas).order('tanggal', { ascending: false });
      if (dataLog) setRiwayatAbsen(dataLog);
    } catch (err) { console.error("Gagal memuat data", err); }
  };

  const dapatkanLokasi = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => setLokasi({ lat: position.coords.latitude, lng: position.coords.longitude }),
        () => alert("Gagal mendapatkan lokasi GPS. Pastikan izin lokasi diizinkan di browser/HP.")
      );
    }
  };

  const bukaMenuHadir = () => { setMenuAktif('hadir'); dapatkanLokasi(); };

  const jepretFoto = useCallback(() => {
    const imageSrc = webcamRef.current?.getScreenshot();
    if (!imageSrc) return;
    const img = new Image();
    img.src = imageSrc;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const scaleSize = 400 / img.width;
      canvas.width = 400; canvas.height = img.height * scaleSize;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let colorSum = 0;
      for (let i = 0; i < data.length; i += 4) colorSum += (data[i] + data[i + 1] + data[i + 2]) / 3;
      if (colorSum / (data.length / 4) < 45) {
        setModalNotif({ show: true, pesan: 'Foto terlalu gelap! Silakan ambil foto di area yang terang.', tipe: 'peringatan' });
        setFoto(null); return;
      }
      setFoto(canvas.toDataURL('image/jpeg', 0.6));
    };
  }, [webcamRef]);

  const kirimDataAbsen = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      await supabase.from('absensi').insert([{ id_siswa: user.id, waktu_masuk: new Date().toTimeString().split(' ')[0], latitude: lokasi.lat, longitude: lokasi.lng, foto_masuk: foto, status: 'hadir', keterangan: 'Hadir WFO/WFA' }]);
      setModalNotif({ show: true, pesan: 'Kehadiran berhasil dicatat!', tipe: 'hadir' });
      setMenuAktif(null); setFoto(null); ambilDataSiswaDanRiwayat();
    } catch (error) { alert('Gagal: ' + error.message); } finally { setLoading(false); }
  };

  const kirimDataIjin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      await supabase.from('absensi').insert([{ id_siswa: user.id, status: jenisIjin, keterangan: keteranganIjin }]);
      setModalNotif({ show: true, pesan: `Pengajuan ${jenisIjin.toUpperCase()} dikirim!`, tipe: 'izin' });
      setMenuAktif(null); setKeteranganIjin(''); ambilDataSiswaDanRiwayat();
    } catch (error) { alert('Gagal: ' + error.message); } finally { setLoading(false); }
  };

  // --- TAMPILAN DASHBOARD UTAMA ---
  if (!menuAktif) {
    const absenHariIni = riwayatAbsen.find(log => log.tanggal === new Date().toISOString().split('T')[0]);

    return (
      <div className="relative font-sans max-w-md mx-auto min-h-screen bg-gray-50 dark:bg-slate-950 transition-colors duration-300 pb-24">
        {modalNotif.show && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 backdrop-blur-sm p-4">
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[2rem] max-w-sm w-full shadow-2xl text-center border border-gray-100 dark:border-slate-800">
              <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto text-3xl font-bold mb-4 bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400">
                {modalNotif.tipe === 'peringatan' ? '!' : '✓'}
              </div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{modalNotif.tipe === 'peringatan' ? 'Perhatian' : 'Berhasil'}</h3>
              <p className="text-gray-500 dark:text-slate-400 text-sm mb-6">{modalNotif.pesan}</p>
              <button onClick={() => setModalNotif({ show: false, pesan: '', tipe: 'hadir' })} className="w-full font-bold py-3.5 rounded-2xl text-white bg-blue-600 hover:bg-blue-700 transition-all">OK</button>
            </div>
          </div>
        )}

        <div className="px-4 pt-4">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 bg-blue-100 dark:bg-slate-800 rounded-full border-2 border-blue-500 flex items-center justify-center overflow-hidden">
              <span className="text-xl">🧑‍🎓</span>
            </div>
            <div>
              <p className="text-xs text-gray-500 dark:text-slate-400 font-medium">welcome back</p>
              <h2 className="text-lg font-bold text-gray-900 dark:text-white leading-tight">{profilSiswa.nama_lengkap}</h2>
            </div>
          </div>

          <div className="bg-[#2a75f3] rounded-3xl p-6 text-white shadow-lg shadow-blue-500/30 relative overflow-hidden mb-4">
            <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10"></div>
            <p className="text-sm text-blue-100 font-medium mb-1">Siswa PKL</p>
            <h3 className="text-3xl font-bold tracking-wider mb-6">{profilSiswa.nisn}</h3>
            
            <div className="bg-white/20 backdrop-blur-sm rounded-2xl p-4 flex justify-between items-center text-center">
              <div className="flex-1 border-r border-white/30">
                <p className="text-xs text-blue-100 mb-1">check in</p>
                <p className="font-bold text-lg">{absenHariIni ? absenHariIni.waktu_masuk || absenHariIni.status : '--:--'}</p>
              </div>
              <div className="flex-1">
                <p className="text-xs text-blue-100 mb-1">status hari ini</p>
                <p className="font-bold text-sm uppercase mt-1">{absenHariIni ? absenHariIni.status : 'BELUM'}</p>
              </div>
            </div>
          </div>

          <p className="text-xs text-gray-500 dark:text-slate-400 font-medium px-2 leading-relaxed mb-6">
            <span className="font-bold text-gray-700 dark:text-slate-300">{profilSiswa.nama_industri}</span> — {profilSiswa.alamat_industri}
          </p>

          <div className="flex justify-between items-center mb-4 px-2">
            <h3 className="font-bold text-gray-900 dark:text-white">Presence History</h3>
            <span className="text-xs text-blue-500 font-bold cursor-pointer">7 Hari Terakhir</span>
          </div>

          <div className="space-y-3">
            {riwayatAbsen.length > 0 ? riwayatAbsen.map((log) => (
              <div key={log.id} className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 rounded-2xl p-4 flex justify-between items-center shadow-sm">
                <div>
                  <p className="text-xs text-gray-500 dark:text-slate-400 mb-1">check in</p>
                  <p className="font-bold text-gray-900 dark:text-white">{log.waktu_masuk || '-'}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-gray-400 dark:text-slate-500 mb-1">{log.tanggal}</p>
                  <p className={`text-xs font-bold uppercase ${log.status === 'hadir' ? 'text-green-500' : 'text-yellow-500'}`}>{log.status}</p>
                </div>
              </div>
            )) : (
              <p className="text-center text-gray-400 text-sm py-4">Belum ada riwayat kehadiran.</p>
            )}
          </div>
        </div>

        <div className="fixed bottom-0 left-0 right-0 bg-white dark:bg-slate-900 border-t border-gray-200 dark:border-slate-800 p-4 pb-6 flex justify-around items-center max-w-md mx-auto shadow-[0_-10px_15px_rgba(0,0,0,0.05)] dark:shadow-none z-40">
          <button onClick={() => setMenuAktif('ijin')} className="flex flex-col items-center gap-1 text-gray-400 hover:text-blue-500 transition-colors">
            <span className="text-2xl">📝</span>
            <span className="text-[10px] font-bold">Izin / Sakit</span>
          </button>          
          <button onClick={bukaMenuHadir} className="bg-blue-500 hover:bg-blue-600 text-white w-16 h-16 rounded-full flex items-center justify-center text-3xl shadow-lg shadow-blue-500/40 transform -translate-y-6 border-4 border-white dark:border-slate-950 transition-transform">
             📍
          </button>
          <button onClick={() => window.location.reload()} className="flex flex-col items-center gap-1 text-gray-400 hover:text-blue-500 transition-colors">
            <span className="text-2xl">🔄</span>
            <span className="text-[10px] font-bold">Refresh</span>
          </button>
        </div>
      </div>
    )
  }

  // --- MENU HADIR KAMERA (DENGAN PESAN OVERLAY SAAT KAMERA ON) ---
  if (menuAktif === 'hadir') {
    return (
      <div className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 p-6 rounded-[2rem] shadow-sm font-sans min-h-screen max-w-md mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Absen Kehadiran</h2>
          <button onClick={() => { setMenuAktif(null); setFoto(null); }} className="text-gray-500 dark:text-slate-400 bg-gray-100 dark:bg-slate-800 px-4 py-2 rounded-xl text-sm font-bold">Kembali</button>
        </div>
        
        <div className="space-y-6">
          {/* FRAME KAMERA BERSIFAT OVERLAY DENGAN PESAN STATIS BERBAHASA INDONESIA */}
          <div className="relative bg-gray-900 rounded-3xl overflow-hidden flex justify-center w-full max-w-sm mx-auto aspect-[3/4] items-center border-4 border-gray-100 dark:border-slate-800 shadow-xl">
            {!foto ? (
              <>
                <Webcam audio={false} ref={webcamRef} screenshotFormat="image/jpeg" className="w-full h-full object-cover" videoConstraints={{ facingMode: "user" }} />
                
                {/* 1. OVERLAY PESAN ATAS: PETUNJUK KAMERA */}
                <div className="absolute top-4 left-4 right-4 bg-black/60 backdrop-blur-md text-white text-xs py-2.5 px-3.5 rounded-2xl text-center font-medium border border-white/20 shadow-lg z-10 animate-fadeDown">
                  💡 Pastikan wajah berada di dalam kotak hijau & tempat terang
                </div>

                {/* 2. BINGKAI KOTAK HIJAU */}
                <div className="absolute w-48 h-64 border-[3px] border-emerald-400 rounded-2xl pointer-events-none shadow-[0_0_20px_rgba(52,211,153,0.4)] z-10"></div>

                {/* 3. OVERLAY PESAN BAWAH: STATUS GPS LIVE */}
                <div className="absolute bottom-4 left-4 right-4 z-10">
                  <div className={`backdrop-blur-md text-xs py-2 px-3 rounded-xl text-center font-bold border shadow-lg ${
                    lokasi 
                      ? 'bg-emerald-500/80 text-white border-emerald-400/50' 
                      : 'bg-amber-500/80 text-white border-amber-400/50 animate-pulse'
                  }`}>
                    {lokasi ? `✅ GPS Aktif: ${lokasi.lat.toFixed(5)}, ${lokasi.lng.toFixed(5)}` : '⏳ Mengambil lokasi GPS...'}
                  </div>
                </div>
              </>
            ) : ( 
              <img src={foto} alt="Hasil Foto" className="w-full h-full object-cover" /> 
            )}
          </div>

          {/* TOMBOL KENDALI AMBIL FOTO & KIRIM */}
          <div className="flex justify-center">
            {!foto ? (
              <button onClick={jepretFoto} className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-4 rounded-2xl font-bold shadow-lg shadow-blue-600/30 w-full max-w-sm transition-all active:scale-95">
                📸 Jepret Foto Presensi
              </button>
            ) : (
              <button onClick={() => setFoto(null)} className="bg-gray-200 dark:bg-slate-800 text-gray-800 dark:text-white px-8 py-4 rounded-2xl font-bold w-full max-w-sm transition-all">
                🔄 Foto Ulang
              </button>
            )}
          </div>

          <button 
            onClick={kirimDataAbsen} 
            disabled={!foto || !lokasi || loading} 
            className={`w-full py-4 rounded-2xl font-bold transition-all ${
              (!foto || !lokasi || loading) 
                ? 'bg-gray-100 dark:bg-slate-800 text-gray-400 cursor-not-allowed' 
                : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-600/30'
            }`}
          >
            {loading ? 'Menyimpan Presensi...' : (!foto || !lokasi) ? 'Lengkapi Foto & GPS Terlebih Dahulu' : 'Check In Presensi Sekarang'}
          </button>
        </div>
      </div>
    )
  }

  // --- MENU IZIN ---
  if (menuAktif === 'ijin') {
    return (
      <div className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 p-6 rounded-[2rem] shadow-sm font-sans min-h-screen max-w-md mx-auto">
        <div className="flex justify-between items-center mb-8">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Pengajuan Izin</h2>
          <button onClick={() => setMenuAktif(null)} className="text-gray-500 dark:text-slate-400 bg-gray-100 dark:bg-slate-800 px-4 py-2 rounded-xl text-sm font-bold">Kembali</button>
        </div>
        <form onSubmit={kirimDataIjin} className="space-y-6">
          <div>
            <label className="block text-gray-600 dark:text-slate-400 text-sm font-bold mb-2 ml-1">Jenis Keterangan</label>
            <select value={jenisIjin} onChange={(e) => setJenisIjin(e.target.value)} className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-gray-900 dark:text-white px-4 py-4 rounded-2xl focus:ring-2 focus:ring-blue-500">
              <option value="sakit">Sakit</option>
              <option value="izin">Izin Keperluan</option>
            </select>
          </div>
          <div>
            <label className="block text-gray-600 dark:text-slate-400 text-sm font-bold mb-2 ml-1">Alasan Lengkap</label>
            <textarea value={keteranganIjin} onChange={(e) => setKeteranganIjin(e.target.value)} placeholder="Tulis alasan lengkap di sini..." rows="4" required className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-gray-900 dark:text-white px-4 py-4 rounded-2xl focus:ring-2 focus:ring-blue-500"></textarea>
          </div>
          <button type="submit" disabled={loading} className={`w-full py-4 rounded-2xl font-bold ${loading ? 'bg-gray-100 text-gray-400' : 'bg-blue-600 text-white shadow-lg'}`}>
            Kirim Pengajuan
          </button>
        </form>
      </div>
    )
  }
}