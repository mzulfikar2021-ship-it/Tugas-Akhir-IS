'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000';

const KATEGORI_LIST = ['Elektronik', 'Aksesoris', 'ATK', 'Jaringan', 'Lainnya'];
const BATAS_STOK_MENIPIS = 5;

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

type Notif = { type: 'success' | 'error'; text: string } | null;

// ================= HELPER =================
const formatRupiah = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);

const formatRupiahSingkat = (n: number) => {
  if (n >= 1_000_000_000) return `Rp ${(n / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
  if (n >= 1_000_000) return `Rp ${(n / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  return formatRupiah(n);
};

function statusStok(stok: number) {
  if (stok <= 0) return { label: 'Habis', cls: 'bg-rose-50 text-rose-700 ring-rose-200', dot: 'bg-rose-500' };
  if (stok <= BATAS_STOK_MENIPIS)
    return { label: 'Menipis', cls: 'bg-amber-50 text-amber-700 ring-amber-200', dot: 'bg-amber-500' };
  return { label: 'Aman', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500' };
}

const warnaKategori: Record<string, string> = {
  Elektronik: 'bg-indigo-50 text-indigo-700',
  Aksesoris: 'bg-sky-50 text-sky-700',
  ATK: 'bg-orange-50 text-orange-700',
  Jaringan: 'bg-teal-50 text-teal-700',
  Lainnya: 'bg-slate-100 text-slate-700',
};

export default function DashboardStockPage() {
  const router = useRouter();

  // Auth & Koneksi
  const [token, setToken] = useState<string | null>(null);
  const [username, setUsername] = useState<string>('admin');
  const [apiConnected, setApiConnected] = useState<boolean>(false);

  // Data Tabel & Selected Item
  const [items, setItems] = useState<StockItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<StockItem | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [initialLoading, setInitialLoading] = useState<boolean>(true);
  const [notif, setNotif] = useState<Notif>(null);

  // Pencarian, filter & konfirmasi hapus
  const [search, setSearch] = useState('');
  const [filterKategori, setFilterKategori] = useState('Semua');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  // Form State (GET by ID, POST, PUT, DELETE)
  const [targetId, setTargetId] = useState<string>('');
  const [kodeBarang, setKodeBarang] = useState<string>('');
  const [namaBarang, setNamaBarang] = useState<string>('');
  const [kategori, setKategori] = useState<string>('Elektronik');
  const [stok, setStok] = useState<string>('');
  const [satuan, setSatuan] = useState<string>('Unit');
  const [harga, setHarga] = useState<string>('');
  const [deskripsi, setDeskripsi] = useState<string>('');

  const handleLogout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    router.push('/login');
  }, [router]);

  // Ambil seluruh data barang (GET /items)
  const fetchAllItems = useCallback(
    async (authToken: string) => {
      try {
        const res = await fetch(`${API_URL}/items`, {
          headers: { Authorization: `Bearer ${authToken}` },
          signal: AbortSignal.timeout(8000), // berhenti menunggu setelah 8 detik
        });

        if (res.status === 401) {
          handleLogout();
          return;
        }

        if (!res.ok) throw new Error('Gagal memuat daftar stock barang.');

        const data = await res.json();
        setItems(data.items || []);
        setApiConnected(true);
      } catch {
        setApiConnected(false);
      } finally {
        setInitialLoading(false);
      }
    },
    [handleLogout]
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

  function showNotif(type: 'success' | 'error', text: string) {
    setNotif({ type, text });
    setTimeout(() => setNotif(null), 4000);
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
    // Gulir ke form (berguna di layar HP)
    document.getElementById('form-barang')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function buatPayload() {
    return {
      kode_barang: kodeBarang,
      nama_barang: namaBarang,
      kategori,
      stok: Number(stok) || 0,
      satuan: satuan || 'Unit',
      harga: Number(harga) || 0,
      deskripsi: deskripsi || '-',
    };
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
      const payload = buatPayload();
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
      const payload = buatPayload();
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

  // 4. HAPUS DATA (DELETE /items/{id}) — dipanggil setelah konfirmasi
  async function handleDelete(idTarget: number) {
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
      setConfirmDeleteId(null);
    }
  }

  function mintaKonfirmasiHapus(id?: number) {
    const idTarget = id ?? Number(targetId);
    if (!idTarget) {
      showNotif('error', 'Pilih atau masukkan ID barang yang ingin dihapus.');
      return;
    }
    setConfirmDeleteId(idTarget);
  }

  // ================= DATA TURUNAN =================
  const totalStokFisik = items.reduce((acc, item) => acc + item.stok, 0);
  const totalNilaiAset = items.reduce((acc, item) => acc + item.stok * item.harga, 0);
  const jumlahMenipis = items.filter((i) => i.stok <= BATAS_STOK_MENIPIS).length;
  const idSudahTerdaftar = items.some((item) => item.id === Number(targetId));

  const filteredItems = useMemo(() => {
    const q = search.toLowerCase().trim();
    return items.filter((item) => {
      const cocokKategori = filterKategori === 'Semua' || item.kategori === filterKategori;
      const cocokCari =
        !q ||
        item.nama_barang.toLowerCase().includes(q) ||
        item.kode_barang.toLowerCase().includes(q) ||
        String(item.id) === q;
      return cocokKategori && cocokCari;
    });
  }, [items, search, filterKategori]);

  const itemAkanDihapus = items.find((i) => i.id === confirmDeleteId);

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* ================= NAVBAR ================= */}
      <header className="sticky top-0 z-20 bg-white/80 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-600/30">
              <BoxIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold leading-tight">Dashboard Stock Barang</h1>
              <p className="text-xs text-slate-500 hidden sm:block">
                Integrasi Sistem Next.js & FastAPI (JWT CRUD)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <span
              className={`hidden md:inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ring-1 ${
                apiConnected
                  ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                  : 'bg-rose-50 text-rose-700 ring-rose-200'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  apiConnected ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                }`}
              />
              API {apiConnected ? 'Terhubung' : 'Terputus'}
            </span>

            <div className="flex items-center gap-2 pl-2 sm:pl-3 sm:border-l border-slate-200">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-white text-sm font-bold flex items-center justify-center uppercase">
                {username.charAt(0)}
              </div>
              <span className="text-sm font-semibold hidden sm:inline">{username}</span>
            </div>

            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
            >
              <LogoutIcon className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Judul halaman */}
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight">Halo, {username} 👋</h2>
          <p className="text-sm text-slate-500 mt-1">
            Berikut ringkasan inventaris gudang hari ini.
          </p>
        </div>

        {/* ================= PERINGATAN API TERPUTUS ================= */}
        {!initialLoading && !apiConnected && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 animate-fade-in">
            <AlertIcon className="w-5 h-5 shrink-0" />
            <div className="flex-1 text-sm">
              <p className="font-semibold">Tidak dapat terhubung ke FastAPI</p>
              <p className="text-rose-700">
                Pastikan backend berjalan dengan <code className="font-mono">uvicorn main:app --reload --port 8000</code>, lalu klik Coba Lagi.
              </p>
            </div>
            <button
              type="button"
              onClick={() => token && fetchAllItems(token)}
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {/* ================= KPI CARDS ================= */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatCard
            label="Jenis Barang"
            value={initialLoading ? '…' : String(items.length)}
            sub="data terdaftar"
            icon={<BoxIcon className="w-5 h-5" />}
            tone="indigo"
          />
          <StatCard
            label="Total Stok"
            value={initialLoading ? '…' : totalStokFisik.toLocaleString('id-ID')}
            sub="item tersedia"
            icon={<LayersIcon className="w-5 h-5" />}
            tone="sky"
          />
          <StatCard
            label="Nilai Aset"
            value={initialLoading ? '…' : formatRupiahSingkat(totalNilaiAset)}
            sub="stok × harga"
            icon={<WalletIcon className="w-5 h-5" />}
            tone="emerald"
          />
          <StatCard
            label="Stok Menipis"
            value={initialLoading ? '…' : String(jumlahMenipis)}
            sub={`stok ≤ ${BATAS_STOK_MENIPIS}`}
            icon={<AlertIcon className="w-5 h-5" />}
            tone={jumlahMenipis > 0 ? 'amber' : 'slate'}
          />
        </div>

        {/* ================= GRID UTAMA ================= */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* ---------- KOLOM KIRI: FORM ---------- */}
          <section
            id="form-barang"
            className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-slate-200 rounded-2xl shadow-sm scroll-mt-24"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div>
                <h3 className="font-bold">Form Entri & Edit Barang</h3>
                <p className="text-xs text-slate-500 mt-0.5">GET, POST, PUT, DELETE</p>
              </div>
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                <RefreshIcon className="w-3.5 h-3.5" />
                Kosongkan
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* TARGET ID + MUAT DATA (GET) */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Target ID
                  </label>
                  {targetId && (
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ring-1 ${
                        idSudahTerdaftar
                          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                          : 'bg-amber-50 text-amber-700 ring-amber-200'
                      }`}
                    >
                      {idSudahTerdaftar ? 'Sudah terdaftar → gunakan PUT' : 'Belum terdaftar → gunakan POST'}
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={targetId}
                    onChange={(e) => setTargetId(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleGetById()}
                    placeholder="Contoh: 1"
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={handleGetById}
                    disabled={loading}
                    className="inline-flex items-center gap-1.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-700 disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap transition cursor-pointer"
                  >
                    <SearchIcon className="w-3.5 h-3.5" />
                    Muat (GET)
                  </button>
                </div>
              </div>

              {/* INPUT FIELDS */}
              <div className="grid grid-cols-2 gap-4">
                <Field label="Kode Barang" required>
                  <input
                    type="text"
                    value={kodeBarang}
                    onChange={(e) => setKodeBarang(e.target.value)}
                    placeholder="BRG-003"
                    className={`${inputCls} font-mono`}
                  />
                </Field>
                <Field label="Kategori">
                  <select
                    value={kategori}
                    onChange={(e) => setKategori(e.target.value)}
                    className={`${inputCls} cursor-pointer`}
                  >
                    {KATEGORI_LIST.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              <Field label="Nama Barang" required>
                <input
                  type="text"
                  value={namaBarang}
                  onChange={(e) => setNamaBarang(e.target.value)}
                  placeholder="Masukkan nama barang..."
                  className={inputCls}
                />
              </Field>

              <div className="grid grid-cols-3 gap-4">
                <Field label="Stok">
                  <input
                    type="number"
                    min={0}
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
                    min={0}
                    value={harga}
                    onChange={(e) => setHarga(e.target.value)}
                    placeholder="500000"
                    className={inputCls}
                  />
                </Field>
              </div>
              {harga && (
                <p className="-mt-3 text-xs text-slate-500">
                  ≈ <span className="font-semibold text-slate-700">{formatRupiah(Number(harga) || 0)}</span>
                </p>
              )}

              <Field label="Deskripsi / Lokasi Rak">
                <textarea
                  rows={2}
                  value={deskripsi}
                  onChange={(e) => setDeskripsi(e.target.value)}
                  placeholder="Contoh: Rak B2 Gudang Utama"
                  className={`${inputCls} resize-none`}
                />
              </Field>

              {/* TOMBOL AKSI */}
              <div className="grid grid-cols-3 gap-2 pt-1">
                <ActionButton onClick={handleCreatePost} disabled={loading} tone="emerald" icon={<PlusIcon className="w-4 h-4" />}>
                  Tambah
                  <MethodTag>POST</MethodTag>
                </ActionButton>
                <ActionButton onClick={handleUpdatePut} disabled={loading} tone="amber" icon={<EditIcon className="w-4 h-4" />}>
                  Perbarui
                  <MethodTag>PUT</MethodTag>
                </ActionButton>
                <ActionButton onClick={() => mintaKonfirmasiHapus()} disabled={loading} tone="rose" icon={<TrashIcon className="w-4 h-4" />}>
                  Hapus
                  <MethodTag>DELETE</MethodTag>
                </ActionButton>
              </div>
            </div>
          </section>

          {/* ---------- KOLOM KANAN: TABEL & JSON ---------- */}
          <div className="lg:col-span-7 space-y-6">
            <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold">Daftar Stock Barang</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Menampilkan {filteredItems.length} dari {items.length} barang
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => token && fetchAllItems(token)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition cursor-pointer"
                >
                  <RefreshIcon className="w-3.5 h-3.5" />
                  Refresh
                </button>
              </div>

              {/* Pencarian & filter */}
              <div className="px-6 py-3 bg-slate-50/60 border-b border-slate-100 flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari nama, kode, atau ID..."
                    className={`${inputCls} pl-9 py-2`}
                  />
                </div>
                <select
                  value={filterKategori}
                  onChange={(e) => setFilterKategori(e.target.value)}
                  className={`${inputCls} py-2 sm:w-44 cursor-pointer`}
                >
                  <option value="Semua">Semua kategori</option>
                  {KATEGORI_LIST.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wide text-slate-500 bg-slate-50/60">
                      <th className="py-3 pl-6 pr-2 font-semibold">ID</th>
                      <th className="py-3 px-2 font-semibold">Barang</th>
                      <th className="py-3 px-2 font-semibold">Kategori</th>
                      <th className="py-3 px-2 font-semibold">Stok</th>
                      <th className="py-3 px-2 font-semibold text-right">Harga</th>
                      <th className="py-3 pl-2 pr-6 font-semibold text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {initialLoading ? (
                      [1, 2, 3].map((i) => (
                        <tr key={i}>
                          <td colSpan={6} className="px-6 py-4">
                            <div className="h-4 rounded bg-slate-100 animate-pulse" />
                          </td>
                        </tr>
                      ))
                    ) : filteredItems.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-14 text-center">
                          <div className="mx-auto w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
                            <BoxIcon className="w-6 h-6" />
                          </div>
                          <p className="font-semibold text-slate-700">
                            {items.length === 0 ? 'Belum ada data barang' : 'Tidak ada hasil'}
                          </p>
                          <p className="text-xs text-slate-500 mt-1">
                            {items.length === 0
                              ? 'Tambahkan barang baru melalui form di samping.'
                              : 'Coba ubah kata kunci atau filter kategori.'}
                          </p>
                        </td>
                      </tr>
                    ) : (
                      filteredItems.map((item) => {
                        const st = statusStok(item.stok);
                        const aktif = selectedItem?.id === item.id;
                        return (
                          <tr
                            key={item.id}
                            className={`group transition ${
                              aktif ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="py-3.5 pl-6 pr-2">
                              <span
                                className={`inline-flex w-8 h-8 items-center justify-center rounded-lg text-xs font-bold ${
                                  aktif ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {item.id}
                              </span>
                            </td>
                            <td className="py-3.5 px-2">
                              <p className="font-semibold text-slate-900">{item.nama_barang}</p>
                              <p className="text-xs font-mono text-slate-500">{item.kode_barang}</p>
                            </td>
                            <td className="py-3.5 px-2">
                              <span
                                className={`text-xs font-medium px-2 py-1 rounded-md ${
                                  warnaKategori[item.kategori] || warnaKategori.Lainnya
                                }`}
                              >
                                {item.kategori}
                              </span>
                            </td>
                            <td className="py-3.5 px-2 whitespace-nowrap">
                              <p className="font-semibold">
                                {item.stok} <span className="text-xs font-normal text-slate-500">{item.satuan}</span>
                              </p>
                              <span
                                className={`mt-1 inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded ring-1 ${st.cls}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                                {st.label}
                              </span>
                            </td>
                            <td className="py-3.5 px-2 text-right whitespace-nowrap font-medium text-slate-700">
                              {formatRupiah(item.harga)}
                            </td>
                            <td className="py-3.5 pl-2 pr-6">
                              <div className="flex justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => isiFormDariData(item)}
                                  title="Edit"
                                  className="p-2 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition cursor-pointer"
                                >
                                  <EditIcon className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => mintaKonfirmasiHapus(item.id)}
                                  title="Hapus"
                                  className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                                >
                                  <TrashIcon className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* PREVIEW JSON (bisa dibuka/tutup) */}
            <details className="group bg-white border border-slate-200 rounded-2xl shadow-sm" open>
              <summary className="flex items-center justify-between px-6 py-4 cursor-pointer select-none list-none">
                <div className="flex items-center gap-2">
                  <CodeIcon className="w-4 h-4 text-indigo-600" />
                  <h3 className="font-bold text-sm">
                    Preview JSON — ID {selectedItem ? selectedItem.id : '-'}
                  </h3>
                </div>
                <ChevronIcon className="w-4 h-4 text-slate-400 transition group-open:rotate-180" />
              </summary>
              <pre className="mx-6 mb-6 p-4 rounded-xl bg-slate-900 text-xs text-emerald-300 font-mono overflow-x-auto leading-relaxed">
                {selectedItem
                  ? JSON.stringify(selectedItem, null, 2)
                  : '// Klik ikon edit pada tabel atau "Muat (GET)" untuk melihat JSON item'}
              </pre>
            </details>
          </div>
        </div>

        <footer className="text-center text-xs text-slate-400 pt-4">
          Tugas Akhir Integrasi Sistem · Next.js + FastAPI
        </footer>
      </main>

      {/* ================= TOAST NOTIFIKASI ================= */}
      {notif && (
        <div className="fixed bottom-5 right-5 left-5 sm:left-auto z-50 animate-slide-in">
          <div
            className={`flex items-start gap-3 sm:max-w-sm px-4 py-3.5 rounded-xl shadow-xl border bg-white ${
              notif.type === 'success' ? 'border-emerald-200' : 'border-rose-200'
            }`}
          >
            <span
              className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center ${
                notif.type === 'success' ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'
              }`}
            >
              {notif.type === 'success' ? <CheckIcon className="w-4 h-4" /> : <AlertIcon className="w-4 h-4" />}
            </span>
            <div className="flex-1 text-sm">
              <p className="font-semibold">{notif.type === 'success' ? 'Berhasil' : 'Gagal'}</p>
              <p className="text-slate-600">{notif.text}</p>
            </div>
            <button onClick={() => setNotif(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
              <CloseIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ================= MODAL KONFIRMASI HAPUS ================= */}
      {confirmDeleteId !== null && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
          onClick={() => !loading && setConfirmDeleteId(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl shadow-2xl p-6 animate-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mb-4">
              <TrashIcon className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold">Hapus barang ini?</h3>
            <p className="text-sm text-slate-500 mt-1">
              {itemAkanDihapus ? (
                <>
                  <span className="font-semibold text-slate-800">{itemAkanDihapus.nama_barang}</span> (ID{' '}
                  {confirmDeleteId}) akan dihapus permanen.
                </>
              ) : (
                <>Barang dengan ID {confirmDeleteId} akan dihapus permanen.</>
              )}
            </p>
            <div className="grid grid-cols-2 gap-2 mt-6">
              <button
                onClick={() => setConfirmDeleteId(null)}
                disabled={loading}
                className="py-2.5 rounded-xl border border-slate-200 text-sm font-semibold hover:bg-slate-50 transition cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={() => handleDelete(confirmDeleteId)}
                disabled={loading}
                className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-semibold transition flex items-center justify-center gap-2 cursor-pointer"
              >
                {loading && <Spinner />}
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ======================================================
   KOMPONEN KECIL
   ====================================================== */
const toneMap = {
  indigo: 'bg-indigo-50 text-indigo-600',
  sky: 'bg-sky-50 text-sky-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  slate: 'bg-slate-100 text-slate-500',
};

function StatCard({
  label,
  value,
  sub,
  icon,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
  tone: keyof typeof toneMap;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm hover:shadow-md transition">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold text-slate-500">{label}</p>
        <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${toneMap[tone]}`}>{icon}</span>
      </div>
      <p className="text-xl sm:text-2xl font-extrabold mt-2 tracking-tight truncate">{value}</p>
      <p className="text-xs text-slate-400 mt-0.5">{sub}</p>
    </div>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-600 mb-1.5">
        {label}
        {required && <span className="text-rose-500 ml-0.5">*</span>}
      </label>
      {children}
    </div>
  );
}

const actionTone = {
  emerald: 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20',
  amber: 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/20',
  rose: 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/20',
};

function ActionButton({
  onClick,
  disabled,
  tone,
  icon,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  tone: keyof typeof actionTone;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex flex-col items-center justify-center gap-1 py-3 px-2 rounded-xl text-white text-xs font-semibold shadow-lg transition active:scale-[0.97] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer ${actionTone[tone]}`}
    >
      {icon}
      <span className="flex flex-col items-center leading-tight">{children}</span>
    </button>
  );
}

function MethodTag({ children }: { children: React.ReactNode }) {
  return <span className="text-[9px] font-mono font-bold opacity-75 tracking-wider">{children}</span>;
}

/* ================= IKON (SVG inline, tanpa library tambahan) ================= */
type IconProps = { className?: string };
const svg = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  viewBox: '0 0 24 24',
};

function BoxIcon({ className }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <path d="M21 8l-9-5-9 5v8l9 5 9-5V8z" />
      <path d="M3 8l9 5 9-5M12 13v8" />
    </svg>
  );
}
function LayersIcon({ className }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <path d="M12 3l9 5-9 5-9-5 9-5z" />
      <path d="M3 13l9 5 9-5" />
    </svg>
  );
}
function WalletIcon({ className }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <rect x="3" y="6" width="18" height="14" rx="2" />
      <path d="M3 10h18M16 15h2" />
    </svg>
  );
}
function AlertIcon({ className }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <path d="M12 3l10 18H2L12 3z" />
      <path d="M12 10v4M12 17h.01" />
    </svg>
  );
}
function CheckIcon({ className }: IconProps) {
  return (
    <svg {...svg} strokeWidth={3} className={className}>
      <path d="M5 12l5 5L20 7" />
    </svg>
  );
}
function CloseIcon({ className }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}
function SearchIcon({ className }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  );
}
function RefreshIcon({ className }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <path d="M20 11a8 8 0 00-14.9-3M4 4v4h4M4 13a8 8 0 0014.9 3M20 20v-4h-4" />
    </svg>
  );
}
function PlusIcon({ className }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
function EditIcon({ className }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <path d="M4 20h4L19 9l-4-4L4 16v4z" />
      <path d="M13.5 6.5l4 4" />
    </svg>
  );
}
function TrashIcon({ className }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </svg>
  );
}
function LogoutIcon({ className }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <path d="M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3M10 17l-5-5 5-5M5 12h11" />
    </svg>
  );
}
function CodeIcon({ className }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <path d="M8 6l-6 6 6 6M16 6l6 6-6 6" />
    </svg>
  );
}
function ChevronIcon({ className }: IconProps) {
  return (
    <svg {...svg} className={className}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}
function Spinner() {
  return (
    <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="4" />
      <path d="M22 12a10 10 0 00-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}