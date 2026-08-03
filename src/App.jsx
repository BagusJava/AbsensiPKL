import React, { useState, useEffect } from 'react';
import { supabase } from './lib/supabaseClient';
import DashboardSiswa from './components/DashboardSiswa';
import DashboardGuru from './components/DashboardGuru';
import DashboardAdmin from './components/DashboardAdmin';
import DashboardSuperAdmin from './components/DashboardSuperAdmin';

export default function App() {
  const [session, setSession] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isDark, setIsDark] = useState(false); // State untuk Tema

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errorLogin, setErrorLogin] = useState('');

  // Logika mendeteksi dan mengatur tema
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.classList.add('dark');
      setIsDark(true);
    } else {
      document.documentElement.classList.remove('dark');
      setIsDark(false);
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) cekRoleUser(session.user.id);
      else setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session) cekRoleUser(session.user.id);
      else { setRole(null); setLoading(false); }
    });

    return () => subscription.unsubscribe();
  }, []);

  const toggleTheme = () => {
    if (isDark) {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
      setIsDark(false);
    } else {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
      setIsDark(true);
    }
  };

  const cekRoleUser = async (userId) => {
    try {
      const { data, error } = await supabase.from('profiles').select('role').eq('id', userId).maybeSingle();
      if (error) throw error;
      setRole(data ? data.role : 'siswa');
    } catch (err) {
      setRole('siswa');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorLogin('');
    setLoading(true);
    try {
      const emailLogin = username.includes('@') ? username : `${username}@smk.internal`;
      const { error } = await supabase.auth.signInWithPassword({ email: emailLogin, password: password });
      if (error) throw error;
    } catch (err) {
      setErrorLogin('Gagal Login: Periksa kembali NISN/NIP dan Password Anda.');
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setRole(null);
    setSession(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-slate-950 flex items-center justify-center text-blue-600 dark:text-blue-400">
        <p className="animate-pulse font-bold text-lg">Memuat Aplikasi...</p>
      </div>
    );
  }

  // --- HALAMAN LOGIN (Dukung Gelap/Terang) ---
  if (!session) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-slate-950 flex flex-col items-center justify-center p-4 font-sans text-gray-800 dark:text-white transition-colors duration-300">
        {/* Tombol Tema di Luar Form Login */}
        <button onClick={toggleTheme} className="absolute top-6 right-6 p-3 bg-white dark:bg-slate-800 rounded-full shadow-md text-xl transition-transform hover:scale-110">
          {isDark ? '☀️' : '🌙'}
        </button>

        <div className="bg-white dark:bg-slate-900 p-8 sm:p-10 rounded-[2rem] shadow-xl max-w-md w-full border border-gray-100 dark:border-slate-800 transition-colors duration-300">
          <div className="bg-blue-600 text-white rounded-2xl p-6 mb-8 shadow-md text-center transform -translate-y-4">
            <h1 className="text-2xl font-bold tracking-wide">Absensi</h1>
            <p className="text-blue-100 text-sm mt-1">Sistem Kehadiran PKL Terpadu</p>
          </div>

          {errorLogin && (
            <div className="bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 p-4 rounded-xl text-sm font-medium text-center mb-6 border border-red-100 dark:border-red-500/20">
              {errorLogin}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-gray-500 dark:text-slate-400 text-xs font-semibold uppercase mb-2 ml-1">Username</label>
              <input 
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Contoh: 2026001 atau admin"
                className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-gray-900 dark:text-white px-4 py-3.5 rounded-xl text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                required
              />
            </div>
            <div>
              <label className="block text-gray-500 dark:text-slate-400 text-xs font-semibold uppercase mb-2 ml-1">Password</label>
              <input 
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-gray-900 dark:text-white px-4 py-3.5 rounded-xl text-sm focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                required
              />
            </div>
            <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-2xl transition-all shadow-lg shadow-blue-600/30 mt-4">
              Log In
            </button>
          </form>
        </div>
      </div>
    );
  }

  // --- MAIN LAYOUT DASHBOARD ---
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-950 text-gray-800 dark:text-slate-200 font-sans p-4 sm:p-6 lg:p-8 transition-colors duration-300">
      <div className="max-w-6xl mx-auto space-y-6">
        
        {/* HEADER GLOBAL DENGAN TOMBOL TEMA */}
        <div className="bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 p-5 rounded-[2rem] shadow-sm flex flex-wrap justify-between items-center gap-4 print:hidden transition-colors duration-300">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-full flex items-center justify-center font-bold text-xl border border-blue-200 dark:border-blue-800/50">
              A
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-900 dark:text-white">Sistem PKL</h1>
              <p className="text-xs text-gray-500 dark:text-slate-400 font-medium">Role: <span className="uppercase text-blue-600 dark:text-blue-400 font-bold">{role || 'SISWA'}</span></p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <button 
              onClick={toggleTheme}
              className="w-10 h-10 flex items-center justify-center bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700 rounded-full transition-all text-lg"
              title="Ganti Tema"
            >
              {isDark ? '☀️' : '🌙'}
            </button>
            <button 
              onClick={handleLogout}
              className="bg-red-50 dark:bg-red-500/10 hover:bg-red-100 dark:hover:bg-red-500/20 text-red-600 dark:text-red-400 font-semibold px-5 py-2 rounded-xl text-sm transition-all border border-transparent dark:border-red-500/20 cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>

        {/* RENDER DASHBOARD BERDASARKAN ROLE */}
        {role === 'superadmin' ? (
          <DashboardSuperAdmin />
        ) : role === 'admin' ? (
          <DashboardAdmin />
        ) : role === 'guru' ? (
          <DashboardGuru />
        ) : (
          <DashboardSiswa />
        )}
      </div>
    </div>
  );
}