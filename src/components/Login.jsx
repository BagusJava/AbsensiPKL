import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { Sun, Moon, AlertCircle, Loader2 } from 'lucide-react';

export default function Login({ onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // SINKRONISASI TEMA (DARK / LIGHT MODE)
  const [isDark, setIsDark] = useState(() => {
    return localStorage.getItem('theme') === 'dark';
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDark]);

  const toggleTheme = () => setIsDark(!isDark);

  // LOGIKA LOGIN OTOMATIS MULTI-ROLE (DETEKSI OTOMATIS SISWA, GURU, ADMIN, SUPERADMIN)
  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!username.trim() || !password.trim()) {
      setErrorMsg('Username dan Password wajib diisi!');
      return;
    }

    setLoading(true);

    try {
      const u = username.trim();
      const p = password.trim();

      // 1. Cek Login Siswa (tb_siswa)
      const { data: dataSiswa, error: errSiswa } = await supabase.rpc('verify_login_siswa', {
        p_username: u,
        p_password: p
      });

      if (!errSiswa && dataSiswa && dataSiswa.length > 0) {
        const user = dataSiswa[0];
        const sessionData = {
          role: 'siswa',
          id: user.id,
          nisn: user.nisn,
          nama: user.nama_lengkap,
          id_jurusan: user.id_jurusan
        };
        localStorage.setItem('presensi_session', JSON.stringify(sessionData));
        onLoginSuccess(sessionData);
        return;
      }

      // 2. Cek Login Guru (tb_guru)
      const { data: dataGuru, error: errGuru } = await supabase.rpc('verify_login_guru', {
        p_username: u,
        p_password: p
      });

      if (!errGuru && dataGuru && dataGuru.length > 0) {
        const user = dataGuru[0];
        const sessionData = {
          role: 'guru',
          id: user.id,
          nip: user.nip,
          nama: user.nama_lengkap,
          no_hp: user.no_hp
        };
        localStorage.setItem('presensi_session', JSON.stringify(sessionData));
        onLoginSuccess(sessionData);
        return;
      }

      // 3. Cek Login Admin / Superadmin (tb_user)
      const { data: dataUser, error: errUser } = await supabase.rpc('verify_login_user', {
        p_username: u,
        p_password: p
      });

      if (!errUser && dataUser && dataUser.length > 0) {
        const user = dataUser[0];
        const sessionData = {
          role: user.role, // 'admin' atau 'superadmin'
          id: user.id,
          username: user.username,
          nama: user.nama_lengkap
        };
        localStorage.setItem('presensi_session', JSON.stringify(sessionData));
        onLoginSuccess(sessionData);
        return;
      }

      // Jika tidak ditemukan di tabel manapun
      setErrorMsg('Username atau Password yang Anda masukkan salah!');

    } catch (err) {
      console.error("Login Error:", err);
      setErrorMsg('Gagal terhubung ke database server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 flex flex-col items-center justify-center p-4 transition-colors duration-300 font-sans">
      
      {/* TOMBOL TOGGLE TEMA (DARK / LIGHT MODE) */}
      <div className="w-full max-w-sm flex justify-end mb-3">
        <button
          onClick={toggleTheme}
          type="button"
          className="p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-sm text-slate-700 dark:text-slate-200 hover:scale-105 transition-all flex items-center gap-1.5 text-[11px] font-bold"
        >
          {isDark ? (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-400" /> Terang
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-blue-600" /> Gelap
            </>
          )}
        </button>
      </div>

      <div className="w-full max-w-sm">
        
        {/* KARTU FORM LOGIN UTAMA */}
        <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-[28px] p-6 shadow-2xl space-y-6 transition-all">
          
          {/* BANNER HEADER BIRU SOLID */}
          <div className="bg-[#2563eb] text-white rounded-2xl py-7 px-4 text-center shadow-md">
            <h1 className="text-2xl font-black tracking-wide uppercase">PUSH</h1>
            <p className="text-xs font-medium opacity-90 mt-1.5 tracking-wide">
              Presensi Update Siswa Harian
            </p>
          </div>

          {/* PESAN PERINGATAN / ERROR */}
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900/50 rounded-xl flex items-center gap-2 text-rose-600 dark:text-rose-400 text-xs font-semibold">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* FORM INPUT */}
          <form onSubmit={handleLogin} className="space-y-5">
            
            {/* INPUT USERNAME */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400 block">
                USERNAME
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan Username / NISN / NIP"
                className="w-full bg-[#edf4ff] dark:bg-slate-800 border-none text-slate-800 dark:text-white font-medium text-sm rounded-2xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all placeholder-slate-400"
                required
              />
            </div>

            {/* INPUT PASSWORD */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400 block">
                PASSWORD
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••"
                className="w-full bg-[#edf4ff] dark:bg-slate-800 border-none text-slate-800 dark:text-white font-medium text-sm rounded-2xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all placeholder-slate-400"
                required
              />
            </div>

            {/* TOMBOL LOG IN */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#2563eb] hover:bg-blue-700 active:scale-[0.98] text-white font-bold py-3.5 rounded-2xl text-base shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Memverifikasi...</span>
                </>
              ) : (
                <span>Masuk</span>
              )}
            </button>

          </form>

        </div>

      </div>
    </div>
  );
}