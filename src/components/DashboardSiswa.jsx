import React, { useState, useRef, useCallback } from 'react';
import Webcam from 'react-webcam';
import { supabase } from '../lib/supabaseClient'; // <-- Menghubungkan ke database

export default function DashboardSiswa() {
  const [menuAktif, setMenuAktif] = useState(null);
  const [lokasi, setLokasi] = useState(null);
  const [foto, setFoto] = useState(null);
  const [loading, setLoading] = useState(false); // <-- Penanda proses loading
  const webcamRef = useRef(null);

  const dapatkanLokasi = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLokasi({ lat: position.coords.latitude, lng: position.coords.longitude });
        },
        (error) => alert("Gagal mendapatkan lokasi. Pastikan GPS diizinkan.")
      );
    } else {
      alert("Browser Anda tidak mendukung fitur GPS.");
    }
  };

  const bukaMenuHadir = () => {
    setMenuAktif('hadir');
    dapatkanLokasi();
  };

  const jepretFoto = useCallback(() => {
    const imageSrc = webcamRef.current.getScreenshot();
    setFoto(imageSrc);
  }, [webcamRef]);

  // --- FUNGSI UTAMA UNTUK MENYIMPAN ABSENSI ---
  const kirimDataAbsen = async () => {
    setLoading(true);
    try {
      // 1. Ambil ID pengguna yang sedang login
      const { data: { user } } = await supabase.auth.getUser();

      // 2. Simpan ke database Supabase
      const { error } = await supabase
        .from('absensi')
        .insert([
          {
            id_siswa: user.id,
            waktu_masuk: new Date().toLocaleTimeString('id-ID', { hour12: false }), // Jam saat ini
            latitude: lokasi.lat,
            longitude: lokasi.lng,
            foto_masuk: foto, // Menyimpan foto dalam format teks (Base64)
            status: 'hadir',
            keterangan: 'Hadir WFO/WFA'
          }
        ]);

      if (error) throw error;

      // 3. Jika sukses
      alert('Mantap! Data absensi Anda berhasil disimpan ke database.');
      setMenuAktif(null); // Tutup kamera dan kembali ke menu awal
      setFoto(null);
      
    } catch (error) {
      console.error(error);
      alert('Gagal menyimpan absen: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // --- TAMPILAN 1: MENU UTAMA ---
  if (!menuAktif) {
    return (
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl">
        <h2 className="text-xl font-bold mb-4 text-emerald-400">Dashboard Siswa (Mobile First)</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
            <h3 className="font-semibold text-white mb-2">Menu Hadir (WFO / WFA)</h3>
            <p className="text-sm text-slate-400 mb-4">Aktifkan GPS & Kamera wajah untuk absensi harian.</p>
            <button onClick={bukaMenuHadir} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition cursor-pointer">
              Buka Menu Hadir
            </button>
          </div>
          <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
            <h3 className="font-semibold text-white mb-2">Menu Ijin (Sakit / Keperluan)</h3>
            <p className="text-sm text-slate-400 mb-4">Pengajuan izin sakit atau keperluan mendesak.</p>
            <button onClick={() => setMenuAktif('ijin')} className="w-full bg-amber-600 hover:bg-amber-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition cursor-pointer">
              Buka Menu Ijin
            </button>
          </div>
        </div>
      </div>
    )
  }

  // --- TAMPILAN 2: MENU HADIR ---
  if (menuAktif === 'hadir') {
    return (
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl text-white">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold text-emerald-400">Absensi Kehadiran</h2>
          <button onClick={() => { setMenuAktif(null); setFoto(null); }} className="text-slate-400 hover:text-white text-sm bg-slate-800 px-3 py-1 rounded-md">Kembali</button>
        </div>

        <div className="space-y-6">
          <div className="bg-black rounded-xl overflow-hidden border-2 border-slate-700 flex justify-center w-full max-w-sm mx-auto aspect-[3/4] md:aspect-video items-center">
            {!foto ? (
              <Webcam audio={false} ref={webcamRef} screenshotFormat="image/jpeg" className="w-full h-full object-cover" videoConstraints={{ facingMode: "user" }} />
            ) : (
              <img src={foto} alt="Hasil Jepretan" className="w-full h-full object-cover" />
            )}
          </div>

          <div className="flex justify-center">
            {!foto ? (
              <button onClick={jepretFoto} className="bg-emerald-600 hover:bg-emerald-500 text-white px-8 py-3 rounded-full font-bold shadow-lg transition transform hover:scale-105">📸 Ambil Foto</button>
            ) : (
              <button onClick={() => setFoto(null)} className="bg-amber-600 hover:bg-amber-500 text-white px-8 py-3 rounded-full font-bold shadow-lg transition">🔄 Foto Ulang</button>
            )}
          </div>

          <div className="bg-slate-800 p-4 rounded-xl border border-slate-700 text-center shadow-inner">
            {lokasi ? (
              <div>
                <p className="text-emerald-400 font-semibold mb-1">✅ Titik GPS Ditemukan</p>
                <p className="text-xs text-slate-400">Lat: {lokasi.lat.toFixed(6)} | Lng: {lokasi.lng.toFixed(6)}</p>
              </div>
            ) : (
              <p className="text-amber-400 animate-pulse font-medium">⏳ Mencari lokasi GPS...</p>
            )}
          </div>

          {/* Tombol yang sudah dipasangkan fungsi kirimDataAbsen */}
          <button 
            onClick={kirimDataAbsen}
            disabled={!foto || !lokasi || loading}
            className={`w-full py-4 rounded-xl font-bold transition duration-300 shadow-lg cursor-pointer ${
              (!foto || !lokasi || loading) 
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed' 
                : 'bg-blue-600 hover:bg-blue-500 text-white'
            }`}
          >
            {loading ? 'Memproses Data...' : (!foto || !lokasi) ? 'Lengkapi Foto & GPS Dulu' : 'Kirim Data Absen Sekarang'}
          </button>
        </div>
      </div>
    )
  }

  // --- TAMPILAN 3: MENU IJIN ---
  if (menuAktif === 'ijin') {
    return (
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-xl text-white">
         <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-amber-400">Form Pengajuan Izin</h2>
          <button onClick={() => setMenuAktif(null)} className="text-slate-400 hover:text-white text-sm bg-slate-800 px-3 py-1 rounded-md">Kembali</button>
        </div>
        <p className="text-slate-400 text-sm">Fitur form izin akan kita buat pada tahap selanjutnya.</p>
      </div>
    )
  }
}