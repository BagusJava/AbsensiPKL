import React, { useState, useEffect } from 'react';
import Login from './components/Login';

// Import Komponen Halaman (Nanti kita buat komponen ini satu per satu)
import DashboardSiswa from './components/DashboardSiswa';
import DashboardGuru from './components/DashboardGuru';
import DashboardAdmin from './components/DashboardAdmin';
import DashboardSuperAdmin from './components/DashboardSuperAdmin';

export default function App() {
  const [session, setSession] = useState(null);

  useEffect(() => {
    // Cek apakah ada sesi login tersimpan
    const savedSession = localStorage.getItem('presensi_session');
    if (savedSession) {
      setSession(JSON.parse(savedSession));
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('presensi_session');
    setSession(null);
  };

  // 1. Jika Belum Login -> Halaman Login
  if (!session) {
    return <Login onLoginSuccess={(data) => setSession(data)} />;
  }

  // 2. Jika Login sebagai Siswa
  if (session.role === 'siswa') {
    return <DashboardSiswa session={session} onLogout={handleLogout} />;
  }

  // 3. Jika Login sebagai Guru
  if (session.role === 'guru') {
    return <DashboardGuru session={session} onLogout={handleLogout} />;
  }

  // 4. Jika Login sebagai Admin
  if (session.role === 'admin') {
    return <DashboardAdmin session={session} onLogout={handleLogout} />;
  }

  // 5. Jika Login sebagai Super Admin
  if (session.role === 'superadmin') {
    return <DashboardSuperAdmin session={session} onLogout={handleLogout} />;
  }

  return <Login onLoginSuccess={(data) => setSession(data)} />;
}