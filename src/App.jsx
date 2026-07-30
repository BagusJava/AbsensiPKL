import React, { useState, useEffect } from 'react'
import { supabase } from './lib/supabaseClient'
import DashboardSiswa from './components/DashboardSiswa'
import DashboardGuru from './components/DashboardGuru'
import DashboardAdmin from './components/DashboardAdmin'
import DashboardSuperadmin from './components/DashboardSuperadmin'

export default function App() {
  const [session, setSession] = useState(null)
  const [userRole, setUserRole] = useState(null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    // Cek status login saat aplikasi dibuka
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      if (session) fetchUserRole(session.user.id)
    })

    // Pantau perubahan status (login/logout)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      if (session) fetchUserRole(session.user.id)
      else setUserRole(null)
    })

    return () => subscription.unsubscribe()
  }, [])

  const fetchUserRole = async (userId) => {
    // Ambil role dari tabel profiles berdasarkan user ID yang login
    const { data, error } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single()
    
    if (data) setUserRole(data.role)
  }

  const handleLogin = async (e) => {
    e.preventDefault()
    setLoading(true)
    setErrorMsg('')

    // Mapping NISN/NIP ke format email dummy untuk Auth Supabase
    const emailDummy = `${username}@smk.internal`

    const { error } = await supabase.auth.signInWithPassword({
      email: emailDummy,
      password: password,
    })

    if (error) {
      setErrorMsg('Gagal Login: Periksa kembali NISN/NIP dan Password Anda.')
    }
    setLoading(false)
  }

  // --- TAMPILAN HALAMAN LOGIN ---
  if (!session) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 font-sans">
        <div className="bg-slate-900 border border-slate-800 p-8 rounded-2xl w-full max-w-md shadow-2xl">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold text-white mb-2">Absensi Magang</h2>
            <p className="text-slate-400 text-sm">Masuk menggunakan NISN atau NIP Anda</p>
          </div>
          
          {errorMsg && (
            <div className="bg-red-500/10 border border-red-500/50 text-red-400 p-3 rounded-lg text-sm mb-6">
              {errorMsg}
            </div>
          )}
          
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-slate-300 text-sm font-medium mb-1.5">Username (NISN / NIP)</label>
              <input 
                type="text" 
                value={username} 
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Contoh: 0123456789"
                className="w-full bg-slate-800 border border-slate-700 text-white px-4 py-3 rounded-xl focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition"
                required
              />
            </div>
            <div>
              <label className="block text-slate-300 text-sm font-medium mb-1.5">Password</label>
              <input 
                type="password" 
                value={password} 
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password Anda"
                className="w-full bg-slate-800 border border-slate-700 text-white px-4 py-3 rounded-xl focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition"
                required
              />
            </div>
            <button 
              type="submit" 
              disabled={loading}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-3 rounded-xl transition duration-200 mt-2"
            >
              {loading ? 'Memproses...' : 'Masuk Aplikasi'}
            </button>
          </form>
        </div>
      </div>
    )
  }

  // --- TAMPILAN SETELAH BERHASIL LOGIN ---
  return (
    <div className="min-h-screen bg-slate-950 font-sans p-4 md:p-8">
      {/* Header Aplikasi */}
      <div className="max-w-4xl mx-auto flex justify-between items-center mb-8 bg-slate-900 p-4 md:px-6 md:py-4 rounded-2xl border border-slate-800 shadow-sm">
        <div>
          <h1 className="text-lg md:text-xl font-bold text-emerald-400">Sistem Absensi PKL</h1>
          <p className="text-xs md:text-sm text-slate-400 mt-0.5">
            Hak Akses: <span className="uppercase font-semibold text-white bg-slate-800 px-2 py-0.5 rounded ml-1">{userRole || 'Memuat...'}</span>
          </p>
        </div>
        <button 
          onClick={() => supabase.auth.signOut()}
          className="bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 px-4 py-2 rounded-lg text-sm font-medium transition"
        >
          Logout
        </button>
      </div>

      {/* Konten Dashboard Sesuai Role */}
      <div className="max-w-4xl mx-auto">
        {userRole === 'siswa' && <DashboardSiswa />}
        {userRole === 'guru' && <DashboardGuru />}
        {userRole === 'admin' && <DashboardAdmin />}
        {userRole === 'superadmin' && <DashboardSuperadmin />}
        {!userRole && (
          <div className="text-center text-slate-400 py-10 bg-slate-900 border border-slate-800 rounded-2xl">
            Menyiapkan hak akses Anda...
          </div>
        )}
      </div>
    </div>
  )
}