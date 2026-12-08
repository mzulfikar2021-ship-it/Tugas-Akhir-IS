'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000';
const KATEGORI = ['Elektronik', 'Aksesoris', 'ATK', 'Jaringan', 'Lainnya'];
const STOK_MENIPIS = 10;

interface StockItem {
  id: number;
  kode_barang: string;
  nama_barang: string;
  kategori: string;
  stok: number;
  satuan: string;
  harga: number;
  deskripsi: string;
}

type Notif = { type: 'success' | 'error'; text: string };

/* ---------- Ikon (SVG inline, tanpa library tambahan) ---------- */
const ICONS = {
  box: 'M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9',
  layers: 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
  hash: 'M7 20l4-16m2 16l4-16M6 9h14M4 15h14',
  wifi: 'M5 12.55a11 11 0 0114.08 0M1.42 9a16 16 0 0121.16 0M8.53 16.11a6 6 0 016.95 0M12 20h.01',
  logout: 'M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9',
  refresh: 'M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15',
  search: 'M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z',
  edit: 'M17 3a2.83 2.83 0 114 4L7.5 20.5 2 22l1.5-5.5L17 3z',
  trash: 'M3 6h18M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2M10 11v6M14 11v6',
  plus: 'M12 5v14M5 12h14',
  download: 'M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3',
  save: 'M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2zM17 21v-8H7v8M7 3v5h8',
  x: 'M18 6L6 18M6 6l12 12',
  alert: 'M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4M12 17h.01',
  check: 'M22 11.08V12a10 10 0 11-5.93-9.14M22 4L12 14.01l-3-3',
  code: 'M16 18l6-6-6-6M8 6l-6 6 6 6',
  inbox:
    'M22 12h-6l-2 3h-4l-2-3H2M5.45 5.11L2 12v6a2 2 0 002 2h16a2 2 0 002-2v-6l-3.45-6.89A2 2 0 0016.76 4H7.24a2 2 0 00-1.79 1.11z',
} as const;

function Icon({ name, className = 'h-4 w-4' }: { name: keyof typeof ICONS; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

/* ---------- Gaya bersama ---------- */
const glass =
  'rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-xl shadow-xl shadow-black/20';
const inputCls =
  'w-full rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-cyan-400/60 focus:ring-4 focus:ring-cyan-400/10 [&>option]:bg-slate-900';
const btnBase =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50';

const KATEGORI_STYLE: Record<string, string> = {
  Elektronik: 'bg-sky-400/10 text-sky-300 ring-sky-400/20',
  Aksesoris: 'bg-violet-400/10 text-violet-300 ring-violet-400/20',
  ATK: 'bg-amber-400/10 text-amber-300 ring-amber-400/20',
  Jaringan: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/20',
  Lainnya: 'bg-slate-400/10 text-slate-300 ring-slate-400/20',
};

function statusStok(stok: number) {
  if (stok <= 0)
    return { label: 'Habis', badge: 'bg-rose-400/10 text-rose-300 ring-rose-400/25', bar: 'bg-rose-400' };
  if (stok <= STOK_MENIPIS)
    return { label: 'Menipis', badge: 'bg-amber-400/10 text-amber-300 ring-amber-400/25', bar: 'bg-amber-400' };
  return { label: 'Aman', badge: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/25', bar: 'bg-emerald-400' };
}

const rupiah = (n: number) => `Rp ${n.toLocaleString('id-ID')}`;

function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </span>
      {children}
    </label>
  );
}

export default function DashboardStockPage() {
  const router = useRouter();

  // Auth & Koneksi
  const [token, setToken] = useState<string | null>(null);
  const [username, setUsername] = useState<string>('admin');
  const [apiConnected, setApiConnected] = useState<boolean>(false);

  // Data Tabel & Item Terpilih
  const [items, setItems] = useState<StockItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<StockItem | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [notif, setNotif] = useState<Notif | null>(null);
  const notifTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Pencarian & filter tabel
  const [cari, setCari] = useState<string>('');
  const [filterKategori, setFilterKategori] = useState<string>('Semua');

  // State form (GET by ID, POST, PUT, DELETE)
  const [targetId, setTargetId] = useState<string>('');
  const [kodeBarang, setKodeBarang] = useState<string>('');
  const [namaBarang, setNamaBarang] = useState<string>('');
  const [kategori, setKategori] = useState<string>('Elektronik');
  const [stok, setStok] = useState<string>('');
  const [satuan, setSatuan] = useState<string>('Unit');
  const [harga, setHarga] = useState<string>('');
  const [deskripsi, setDeskripsi] = useState<string>('');

  const showNotif = useCallback((type: Notif['type'], text: string) => {
    if (notifTimer.current) clearTimeout(notifTimer.current);
    setNotif({ type, text });
    notifTimer.current = setTimeout(() => setNotif(null), 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (notifTimer.current) clearTimeout(notifTimer.current);
    };
  }, []);

  const handleLogout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    router.push('/login');
  }, [router]);

  // Ambil seluruh data barang (GET /items)
  const fetchAllItems = useCallback(
    async (authToken: string): Promise<boolean> => {
      try {
        const res = await fetch(`${API_URL}/items`, {
          headers: { Authorization: `Bearer ${authToken}` },
        });

        if (res.status === 401) {
          handleLogout();
          return false;
        }

        if (!res.ok) throw new Error('Gagal memuat daftar stok barang.');

        const data = await res.json();
        setItems(data.items || []);
        setApiConnected(true);
        return true;
      } catch (err) {
        setApiConnected(false);
        showNotif(
          'error',
          err instanceof TypeError
            ? `Tidak dapat terhubung ke backend FastAPI. Pastikan uvicorn berjalan di ${API_URL}`
            : err instanceof Error
              ? err.message
              : 'Gagal memuat data.'
        );
        return false;
      }
    },
    [handleLogout, showNotif]
  );

  // Cek token saat halaman pertama kali dibuka
  useEffect(() => {
    const savedToken = localStorage.getItem('token');
    const savedUser = localStorage.getItem('username');
    if (!savedToken) {
      router.push('/login');
      return;
    }
    setToken(savedToken);
    if (savedUser) setUsername(savedUser);
    fetchAllItems(savedToken);
  }, [router, fetchAllItems]);

  async function handleRefresh() {
    if (!token) return;
    setRefreshing(true);
    const ok = await fetchAllItems(token);
    setRefreshing(false);
    if (ok) showNotif('success', 'Tabel berhasil disegarkan.');
  }

  function resetForm() {
    setTargetId('');
    setKodeBarang('');
    setNamaBarang('');
    setKategori('Elektronik');
    setStok('');
    setSatuan('Unit');
    setHarga('');
    setDeskripsi('');
    setSelectedItem(null);
  }

  function isiFormDariData(item: StockItem) {
    setTargetId(String(item.id));
    setKodeBarang(item.kode_barang);
    setNamaBarang(item.nama_barang);
    setKategori(item.kategori);
    setStok(String(item.stok));
    setSatuan(item.satuan);
    setHarga(String(item.harga));
    setDeskripsi(item.deskripsi || '');
    setSelectedItem(item);
  }

  // 1. MUAT DATA BERDASARKAN TARGET ID (GET /items/{id})
  async function handleGetById() {
    if (!targetId.trim() || !token) {
      showNotif('error', 'Masukkan Target ID terlebih dahulu.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/items/${targetId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Data tidak ditemukan.');

      const loaded: StockItem = { id: Number(targetId), ...data.item };
      isiFormDariData(loaded);
      showNotif('success', `Data ID ${targetId} berhasil dimuat (GET).`);
    } catch (err) {
      showNotif('error', err instanceof Error ? err.message : 'Gagal memuat data.');
    } finally {
      setLoading(false);
    }
  }

  // 2. TAMBAH DATA BARU (POST /items/{id})
  async function handleCreatePost() {
    if (!targetId.trim() || !kodeBarang.trim() || !namaBarang.trim() || !token) {
      showNotif('error', 'Target ID, Kode Barang, dan Nama Barang wajib diisi.');
      return;
    }
    setLoading(true);
    try {
      const payload = {
        kode_barang: kodeBarang,
        nama_barang: namaBarang,
        kategori,
        stok: Number(stok) || 0,
        satuan: satuan || 'Unit',
        harga: Number(harga) || 0,
        deskripsi: deskripsi || '-',
      };

      const res = await fetch(`${API_URL}/items/${targetId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Gagal menambah data.');

      await fetchAllItems(token);
      setSelectedItem({ id: Number(targetId), ...payload });
      showNotif('success', data.message || 'Barang baru berhasil ditambahkan (POST).');
    } catch (err) {
      showNotif('error', err instanceof Error ? err.message : 'Terjadi kesalahan POST.');
    } finally {
      setLoading(false);
    }
  }

  // 3. PERBARUI DATA (PUT /items/{id})
  async function handleUpdatePut() {
    if (!targetId.trim() || !token) {
      showNotif('error', 'Masukkan Target ID barang yang akan diperbarui.');
      return;
    }
    setLoading(true);
    try {
      const payload = {
        kode_barang: kodeBarang,
        nama_barang: namaBarang,
        kategori,
        stok: Number(stok) || 0,
        satuan: satuan || 'Unit',
        harga: Number(harga) || 0,
        deskripsi: deskripsi || '-',
      };

      const res = await fetch(`${API_URL}/items/${targetId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Gagal memperbarui data.');

      await fetchAllItems(token);
      setSelectedItem({ id: Number(targetId), ...payload });
      showNotif('success', data.message || 'Data barang berhasil diperbarui (PUT).');
    } catch (err) {
      showNotif('error', err instanceof Error ? err.message : 'Terjadi kesalahan PUT.');
    } finally {
      setLoading(false);
    }
  }

  // 4. HAPUS DATA (DELETE /items/{id})
  async function handleDelete(idToDelete?: number) {
    const idTarget = idToDelete ?? Number(targetId);
    if (!idTarget || !token) {
      showNotif('error', 'Pilih atau masukkan ID barang yang ingin dihapus.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/items/${idTarget}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Gagal menghapus data.');

      await fetchAllItems(token);
      if (Number(targetId) === idTarget) resetForm();
      showNotif('success', data.message || `Barang ID ${idTarget} berhasil dihapus (DELETE).`);
    } catch (err) {
      showNotif('error', err instanceof Error ? err.message : 'Terjadi kesalahan DELETE.');
    } finally {
      setLoading(false);
    }
  }

  /* ---------- Data turunan ---------- */
  const totalStokFisik = items.reduce((acc, item) => acc + item.stok, 0);
  const stokMenipis = items.filter((item) => item.stok <= STOK_MENIPIS).length;
  const maxStok = Math.max(1, ...items.map((item) => item.stok));
  const idSudahTerdaftar = items.some((item) => item.id === Number(targetId));

  const itemsTampil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return items.filter((item) => {
      const cocokKategori = filterKategori === 'Semua' || item.kategori === filterKategori;
      const cocokCari =
        !q ||
        item.nama_barang.toLowerCase().includes(q) ||
        item.kode_barang.toLowerCase().includes(q) ||
        String(item.id) === q;
      return cocokKategori && cocokCari;
    });
  }, [items, cari, filterKategori]);

  const kpis = [
    {
      label: 'Total Jenis Barang',
      value: String(items.length),
      unit: 'Data',
      hint: `${stokMenipis} barang stok menipis`,
      icon: 'layers' as const,
      glow: 'from-emerald-400/20',
      chip: 'bg-emerald-400/15 text-emerald-300',
      text: 'text-emerald-300',
    },
    {
      label: 'Total Stok Tersedia',
      value: totalStokFisik.toLocaleString('id-ID'),
      unit: 'Barang',
      hint: 'Akumulasi seluruh satuan',
      icon: 'box' as const,
      glow: 'from-cyan-400/20',
      chip: 'bg-cyan-400/15 text-cyan-300',
      text: 'text-cyan-300',
    },
    {
      label: 'ID yang Dipilih',
      value: selectedItem ? String(selectedItem.id) : '-',
      unit: '',
      hint: selectedItem ? selectedItem.nama_barang : 'Belum ada item dipilih',
      icon: 'hash' as const,
      glow: 'from-violet-400/20',
      chip: 'bg-violet-400/15 text-violet-300',
      text: 'text-white',
    },
    {
      label: 'Koneksi API FastAPI',
      value: apiConnected ? 'TERHUBUNG' : 'TERPUTUS',
      unit: '',
      hint: API_URL.replace('http://', ''),
      icon: 'wifi' as const,
      glow: apiConnected ? 'from-emerald-400/20' : 'from-rose-400/20',
      chip: apiConnected ? 'bg-emerald-400/15 text-emerald-300' : 'bg-rose-400/15 text-rose-300',
      text: apiConnected ? 'text-emerald-300' : 'text-rose-300',
    },
  ];

  return (
    <div className="dash-root relative min-h-screen overflow-hidden bg-slate-950 text-slate-100">
      <style>{`
        .dash-root{font-family:var(--font-geist-sans),ui-sans-serif,system-ui,sans-serif}
        .dash-root input[type=number]{-moz-appearance:textfield}
        .dash-root input[type=number]::-webkit-outer-spin-button,.dash-root input[type=number]::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
        .dash-grid{background-image:linear-gradient(rgba(255,255,255,.035) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.035) 1px,transparent 1px);background-size:44px 44px;-webkit-mask-image:radial-gradient(ellipse at top,#000 20%,transparent 75%);mask-image:radial-gradient(ellipse at top,#000 20%,transparent 75%)}
        @keyframes dash-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
        @keyframes dash-toast{from{opacity:0;transform:translateX(24px) scale(.96)}to{opacity:1;transform:none}}
        @keyframes dash-float{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(0,-26px,0)}}
        .dash-rise{animation:dash-rise .55s cubic-bezier(.2,.7,.2,1) both}
        .dash-toast{animation:dash-toast .35s cubic-bezier(.2,.7,.2,1) both}
        .dash-float{animation:dash-float 12s ease-in-out infinite}
        .dash-scroll::-webkit-scrollbar{height:8px;width:8px}
        .dash-scroll::-webkit-scrollbar-thumb{background:rgba(255,255,255,.12);border-radius:9999px}
        @media (prefers-reduced-motion:reduce){.dash-rise,.dash-toast,.dash-float{animation:none}}
      `}</style>

      {/* LATAR BELAKANG */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0">
        <div className="dash-grid absolute inset-0" />
        <div className="dash-float absolute -left-32 -top-40 h-[28rem] w-[28rem] rounded-full bg-cyan-500/20 blur-3xl" />
        <div className="dash-float absolute -right-40 top-1/3 h-[30rem] w-[30rem] rounded-full bg-violet-600/20 blur-3xl [animation-delay:-4s]" />
        <div className="dash-float absolute -bottom-40 left-1/3 h-[26rem] w-[26rem] rounded-full bg-emerald-500/10 blur-3xl [animation-delay:-8s]" />
      </div>

      {/* TOAST NOTIFIKASI */}
      {notif && (
        <div
          role="status"
          className={`dash-toast fixed right-4 top-4 z-50 flex max-w-sm items-start gap-3 rounded-2xl border px-4 py-3 text-sm font-medium shadow-2xl backdrop-blur-xl sm:right-6 sm:top-6 ${
            notif.type === 'success'
              ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-200 shadow-emerald-500/10'
              : 'border-rose-400/30 bg-rose-500/15 text-rose-200 shadow-rose-500/10'
          }`}
        >
          <Icon name={notif.type === 'success' ? 'check' : 'alert'} className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="flex-1">{notif.text}</span>
          <button
            type="button"
            onClick={() => setNotif(null)}
            aria-label="Tutup notifikasi"
            className="cursor-pointer opacity-60 transition hover:opacity-100"
          >
            <Icon name="x" className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="relative z-10">
        {/* NAVBAR */}
        <header className="sticky top-0 z-30 border-b border-white/10 bg-slate-950/60 backdrop-blur-xl">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-linear-to-br from-cyan-400 to-violet-500 text-slate-950 shadow-lg shadow-cyan-500/30">
                <Icon name="box" className="h-5 w-5" />
              </div>
              <div>
                <h1 className="bg-linear-to-r from-white to-cyan-200 bg-clip-text text-lg font-bold leading-tight text-transparent">
                  Dasbor Stok Barang
                </h1>
                <p className="text-xs text-slate-400">Integrasi Sistem Next.js &amp; FastAPI (JWT CRUD)</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1 pl-1 pr-3.5 text-xs text-slate-300">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-linear-to-br from-cyan-400 to-violet-500 text-[11px] font-bold text-slate-950">
                  {username.charAt(0).toUpperCase()}
                </span>
                Pengguna: <strong className="text-cyan-300">{username}</strong>
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/30 bg-rose-500/10 px-3.5 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
              >
                <Icon name="logout" className="h-3.5 w-3.5" />
                Keluar
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
          {/* SAPAAN */}
          <div className="dash-rise">
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Selamat datang kembali, <span className="bg-linear-to-r from-cyan-300 to-violet-300 bg-clip-text text-transparent">{username}</span>
            </h2>
            <p className="mt-1 text-sm text-slate-400">Pantau dan kelola inventaris gudang secara real-time.</p>
          </div>

          {/* KARTU RINGKASAN */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {kpis.map((k, i) => (
              <div
                key={k.label}
                style={{ animationDelay: `${i * 70}ms` }}
                className={`dash-rise group relative overflow-hidden p-5 transition duration-300 hover:-translate-y-1 hover:border-white/20 ${glass}`}
              >
                <div className={`pointer-events-none absolute inset-0 bg-linear-to-br ${k.glow} to-transparent opacity-70`} />
                <div className="relative flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{k.label}</p>
                    <p className={`mt-2 truncate text-2xl font-bold ${k.text}`}>
                      {k.label === 'Koneksi API FastAPI' && (
                        <span className="relative mr-2 inline-flex h-2.5 w-2.5 align-middle">
                          {apiConnected && (
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                          )}
                          <span
                            className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                              apiConnected ? 'bg-emerald-400' : 'bg-rose-400'
                            }`}
                          />
                        </span>
                      )}
                      {k.value}
                      {k.unit && <span className="ml-1.5 text-sm font-medium text-slate-400">{k.unit}</span>}
                    </p>
                    <p className="mt-1 truncate text-xs text-slate-500">{k.hint}</p>
                  </div>
                  <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${k.chip}`}>
                    <Icon name={k.icon} className="h-5 w-5" />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* GRID UTAMA */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* KOLOM KIRI: FORMULIR */}
            <section className={`dash-rise space-y-5 self-start p-6 lg:sticky lg:top-24 lg:col-span-5 ${glass}`}>
              <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-white">Formulir Entri &amp; Edit Barang</h2>
                  <p className="text-xs text-slate-400">Kelola stok barang (GET, POST, PUT, DELETE)</p>
                </div>
                <button
                  type="button"
                  onClick={resetForm}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-cyan-300 transition hover:bg-cyan-400/10"
                >
                  <Icon name="x" className="h-3.5 w-3.5" />
                  Kosongkan Formulir
                </button>
              </div>

              {/* TARGET ID + MUAT DATA (GET) */}
              <div className="space-y-2.5 rounded-xl border border-white/10 bg-slate-950/50 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">ID Target</span>
                  {targetId && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                        idSudahTerdaftar
                          ? 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/25'
                          : 'bg-amber-400/10 text-amber-300 ring-amber-400/25'
                      }`}
                    >
                      {idSudahTerdaftar ? 'ID Sudah Terdaftar' : 'ID Belum Terdaftar'}
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={targetId}
                    onChange={(e) => setTargetId(e.target.value)}
                    placeholder="Contoh: 1"
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={handleGetById}
                    disabled={loading}
                    className={`${btnBase} whitespace-nowrap border border-white/10 bg-white/5 text-white hover:bg-white/10`}
                  >
                    <Icon name="download" className="h-3.5 w-3.5" />
                    Muat Data (GET)
                  </button>
                </div>
              </div>

              {/* KOLOM INPUT */}
              <div className="space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Kode Barang">
                    <input
                      type="text"
                      value={kodeBarang}
                      onChange={(e) => setKodeBarang(e.target.value)}
                      placeholder="BRG-003"
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Kategori">
                    <select value={kategori} onChange={(e) => setKategori(e.target.value)} className={inputCls}>
                      {KATEGORI.map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>

                <Field label="Nama Barang">
                  <input
                    type="text"
                    value={namaBarang}
                    onChange={(e) => setNamaBarang(e.target.value)}
                    placeholder="Masukkan nama barang..."
                    className={inputCls}
                  />
                </Field>

                <div className="grid grid-cols-3 gap-3">
                  <Field label="Stok">
                    <input
                      type="number"
                      value={stok}
                      onChange={(e) => setStok(e.target.value)}
                      placeholder="10"
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Satuan">
                    <input
                      type="text"
                      value={satuan}
                      onChange={(e) => setSatuan(e.target.value)}
                      placeholder="Unit / Pcs"
                      className={inputCls}
                    />
                  </Field>
                  <Field label="Harga (Rp)">
                    <input
                      type="number"
                      value={harga}
                      onChange={(e) => setHarga(e.target.value)}
                      placeholder="500000"
                      className={inputCls}
                    />
                  </Field>
                </div>

                <Field label="Deskripsi / Lokasi Rak">
                  <input
                    type="text"
                    value={deskripsi}
                    onChange={(e) => setDeskripsi(e.target.value)}
                    placeholder="Contoh: Rak B2 Gudang Utama"
                    className={inputCls}
                  />
                </Field>
              </div>

              {/* TOMBOL AKSI */}
              <div className="grid grid-cols-3 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleCreatePost}
                  disabled={loading}
                  className={`${btnBase} bg-linear-to-br from-emerald-400 to-emerald-600 text-slate-950 shadow-lg shadow-emerald-500/20 hover:brightness-110`}
                >
                  <Icon name="plus" className="h-3.5 w-3.5" />
                  Tambah (POST)
                </button>
                <button
                  type="button"
                  onClick={handleUpdatePut}
                  disabled={loading}
                  className={`${btnBase} bg-linear-to-br from-amber-300 to-amber-500 text-slate-950 shadow-lg shadow-amber-500/20 hover:brightness-110`}
                >
                  <Icon name="save" className="h-3.5 w-3.5" />
                  Perbarui (PUT)
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete()}
                  disabled={loading}
                  className={`${btnBase} bg-linear-to-br from-rose-400 to-rose-600 text-white shadow-lg shadow-rose-500/20 hover:brightness-110`}
                >
                  <Icon name="trash" className="h-3.5 w-3.5" />
                  Hapus (DELETE)
                </button>
              </div>
            </section>

            {/* KOLOM KANAN: TABEL + PRATINJAU JSON */}
            <div className="space-y-6 lg:col-span-7">
              <section className={`dash-rise p-6 ${glass}`} style={{ animationDelay: '120ms' }}>
                <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-white">Daftar Stok Barang</h2>
                    <p className="text-xs text-slate-400">Data disimpan secara real-time di server FastAPI</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRefresh}
                    disabled={refreshing}
                    className={`${btnBase} border border-white/10 bg-white/5 text-cyan-300 hover:bg-white/10`}
                  >
                    <Icon name="refresh" className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                    Segarkan Tabel
                  </button>
                </div>

                {/* PENCARIAN & FILTER */}
                <div className="mb-4 flex flex-col gap-2.5 sm:flex-row">
                  <div className="relative flex-1">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500">
                      <Icon name="search" className="h-4 w-4" />
                    </span>
                    <input
                      type="text"
                      value={cari}
                      onChange={(e) => setCari(e.target.value)}
                      placeholder="Cari nama, kode, atau ID..."
                      className={`${inputCls} pl-10`}
                    />
                  </div>
                  <select
                    value={filterKategori}
                    onChange={(e) => setFilterKategori(e.target.value)}
                    className={`${inputCls} sm:w-44`}
                    aria-label="Filter kategori"
                  >
                    <option value="Semua">Semua Kategori</option>
                    {KATEGORI.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="dash-scroll overflow-x-auto rounded-xl border border-white/10">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="bg-white/[0.03] text-[11px] uppercase tracking-wider text-slate-400">
                        <th className="px-3 py-3 font-semibold">ID</th>
                        <th className="px-3 py-3 font-semibold">Kode</th>
                        <th className="px-3 py-3 font-semibold">Nama Barang</th>
                        <th className="px-3 py-3 font-semibold">Kategori</th>
                        <th className="px-3 py-3 font-semibold">Stok</th>
                        <th className="px-3 py-3 font-semibold">Harga</th>
                        <th className="px-3 py-3 text-right font-semibold">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {itemsTampil.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-3 py-14 text-center">
                            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-white/5 text-slate-500">
                              <Icon name="inbox" className="h-6 w-6" />
                            </div>
                            <p className="text-sm font-medium text-slate-300">
                              {!apiConnected
                                ? 'Backend belum terhubung.'
                                : items.length === 0
                                  ? 'Belum ada data stok barang.'
                                  : 'Tidak ada barang yang cocok.'}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {!apiConnected
                                ? 'Jalankan uvicorn di Terminal 1, lalu klik Segarkan Tabel.'
                                : items.length === 0
                                  ? 'Tambahkan barang pertama lewat formulir di samping.'
                                  : 'Ubah kata kunci atau filter kategori.'}
                            </p>
                          </td>
                        </tr>
                      ) : (
                        itemsTampil.map((item, i) => {
                          const st = statusStok(item.stok);
                          const aktif = selectedItem?.id === item.id;
                          return (
                            <tr
                              key={item.id}
                              style={{ animationDelay: `${Math.min(i, 10) * 35}ms` }}
                              className={`dash-rise transition hover:bg-white/[0.04] ${
                                aktif ? 'bg-cyan-400/[0.07] shadow-[inset_3px_0_0_0_#22d3ee]' : ''
                              }`}
                            >
                              <td className="px-3 py-3.5">
                                <span className="grid h-7 w-7 place-items-center rounded-lg bg-cyan-400/10 text-xs font-bold text-cyan-300">
                                  {item.id}
                                </span>
                              </td>
                              <td className="px-3 py-3.5 font-mono text-xs text-slate-300">{item.kode_barang}</td>
                              <td className="px-3 py-3.5">
                                <p className="font-medium text-white">{item.nama_barang}</p>
                                <p className="max-w-[14rem] truncate text-xs text-slate-500">{item.deskripsi}</p>
                              </td>
                              <td className="px-3 py-3.5">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                                    KATEGORI_STYLE[item.kategori] ?? KATEGORI_STYLE.Lainnya
                                  }`}
                                >
                                  {item.kategori}
                                </span>
                              </td>
                              <td className="px-3 py-3.5">
                                <div className="min-w-[8rem]">
                                  <div className="flex items-center gap-2">
                                    <span className="text-sm font-semibold text-white">{item.stok}</span>
                                    <span className="text-xs text-slate-400">{item.satuan}</span>
                                    <span
                                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${st.badge}`}
                                    >
                                      {st.label}
                                    </span>
                                  </div>
                                  <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/5">
                                    <div
                                      className={`h-full rounded-full transition-all duration-700 ${st.bar}`}
                                      style={{
                                        width: `${
                                          item.stok > 0 ? Math.max(6, Math.round((item.stok / maxStok) * 100)) : 0
                                        }%`,
                                      }}
                                    />
                                  </div>
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-3 py-3.5 text-xs font-medium text-slate-200">
                                {rupiah(item.harga)}
                              </td>
                              <td className="whitespace-nowrap px-3 py-3.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => isiFormDariData(item)}
                                  aria-label={`Edit ${item.nama_barang}`}
                                  title="Edit"
                                  className="mr-1.5 inline-grid h-8 w-8 cursor-pointer place-items-center rounded-lg bg-amber-400/10 text-amber-300 transition hover:bg-amber-400/20"
                                >
                                  <Icon name="edit" className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDelete(item.id)}
                                  disabled={loading}
                                  aria-label={`Hapus ${item.nama_barang}`}
                                  title="Hapus"
                                  className="inline-grid h-8 w-8 cursor-pointer place-items-center rounded-lg bg-rose-400/10 text-rose-300 transition hover:bg-rose-400/20 disabled:opacity-50"
                                >
                                  <Icon name="trash" className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                <p className="mt-3 text-xs text-slate-500">
                  Menampilkan {itemsTampil.length} dari {items.length} barang
                </p>
              </section>

              {/* PRATINJAU JSON */}
              <section className={`dash-rise overflow-hidden ${glass}`} style={{ animationDelay: '200ms' }}>
                <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
                  <div className="flex items-center gap-2 text-slate-400">
                    <Icon name="code" className="h-4 w-4" />
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider">
                      Pratinjau JSON Item yang Dipilih (ID {selectedItem ? selectedItem.id : '-'})
                    </h3>
                  </div>
                  <div className="flex gap-1.5" aria-hidden="true">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
                  </div>
                </div>
                <pre className="dash-scroll overflow-x-auto bg-slate-950/60 p-5 font-mono text-xs leading-relaxed text-cyan-300">
                  {selectedItem
                    ? JSON.stringify(selectedItem, null, 2)
                    : '// Klik "Edit" pada tabel atau "Muat Data (GET)" untuk melihat item JSON'}
                </pre>
              </section>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}