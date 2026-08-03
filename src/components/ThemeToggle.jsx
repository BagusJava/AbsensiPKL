import { useState, useEffect } from 'react';

export default function ThemeToggle() {
  const [isDark, setIsDark] = useState(false);

  // 1. Mengecek tema saat komponen pertama kali dimuat
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

    // Jika memori nyimpan 'dark' ATAU (belum ada memori TAPI HP disetel gelap)
    if (savedTheme === 'dark' || (!savedTheme && systemPrefersDark)) {
      document.documentElement.classList.add('dark');
      setIsDark(true);
    } else {
      document.documentElement.classList.remove('dark');
      setIsDark(false);
    }
  }, []);

  // 2. Fungsi Eksekusi (Saklar)
  const toggleTheme = () => {
    if (isDark) {
      document.documentElement.classList.remove('dark'); // Matikan class
      localStorage.setItem('theme', 'light');           // Simpan ke memori
      setIsDark(false);                                 // Ubah ikon
    } else {
      document.documentElement.classList.add('dark');    // Nyalakan class
      localStorage.setItem('theme', 'dark');            // Simpan ke memori
      setIsDark(true);                                  // Ubah ikon
    }
  };

  // 3. Tampilan Tombol dengan Tailwind CSS
  return (
    <button
      onClick={toggleTheme}
      className={`relative w-16 h-8 flex items-center rounded-full p-1 cursor-pointer transition-colors duration-300 ${
        isDark ? 'bg-slate-700' : 'bg-blue-300'
      }`}
      title="Ganti Tema"
    >
      {/* Lingkaran Saklar yang bisa bergeser */}
      <div
        className={`bg-white w-6 h-6 rounded-full shadow-md flex items-center justify-center transform transition-transform duration-300 ${
          isDark ? 'translate-x-8' : 'translate-x-0'
        }`}
      >
        <span className="text-xs">{isDark ? '🌙' : '☀️'}</span>
      </div>
    </button>
  );
}