'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000';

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
  const [notif, setNotif] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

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

  const totalStokFisik = items.reduce((acc, item) => acc + item.stok, 0);
  const idSudahTerdaftar = items.some((item) => item.id === Number(targetId));

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* NAVBAR */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400"></span>
              Dashboard Stock Barang
            </h1>
            <p className="text-xs text-slate-400">
              Integrasi Sistem Next.js & FastAPI (JWT CRUD)
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 border border-slate-700">
              User: <strong className="text-cyan-400">{username}</strong>
            </span>
            <button
              onClick={handleLogout}
              className="text-xs px-3.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 font-medium transition cursor-pointer"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* NOTIFIKASI */}
        {notif && (
          <div
            className={`p-3.5 rounded-xl border text-sm font-medium ${
              notif.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}
          >
            {notif.text}
          </div>
        )}

        {/* KPI SUMMARY CARDS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Total Jenis Barang
            </p>
            <p className="text-2xl font-bold text-emerald-400 mt-1">{items.length} Data</p>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Total Stok Tersedia
            </p>
            <p className="text-2xl font-bold text-cyan-400 mt-1">{totalStokFisik} Item</p>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Selected ID
            </p>
            <p className="text-2xl font-bold text-white mt-1">
              {selectedItem ? selectedItem.id : '-'}
            </p>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Koneksi API FastAPI
            </p>
            <p
              className={`text-xl font-bold mt-1 ${
                apiConnected ? 'text-amber-400' : 'text-rose-400'
              }`}
            >
              {apiConnected ? 'TERHUBUNG' : 'TERPUTUS'}
            </p>
          </div>
        </div>

        {/* GRID UTAMA: FORM CRUD & TABEL DATA */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* KOLOM KIRI: FORM ENTRI & EDIT DATA (GET by ID, POST, PUT, DELETE) */}
          <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-lg font-bold text-white">Form Entri & Edit Barang</h2>
                <p className="text-xs text-slate-400">Kelola stock barang (GET, POST, PUT, DELETE)</p>
              </div>
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-cyan-400 hover:underline cursor-pointer"
              >
                Kosongkan Form
              </button>
            </div>

            {/* TARGET ID + MUAT DATA (GET) */}
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold uppercase text-slate-400">
                  Target ID
                </label>
                {targetId && (
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded font-medium ${
                      idSudahTerdaftar
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'bg-amber-500/15 text-amber-400'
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
                  className="w-full px-3.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="button"
                  onClick={handleGetById}
                  disabled={loading}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold whitespace-nowrap border border-slate-700 cursor-pointer"
                >
                  Muat Data (GET)
                </button>
              </div>
            </div>

            {/* INPUT FIELDS STOCK BARANG */}
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Kode Barang</label>
                  <input
                    type="text"
                    value={kodeBarang}
                    onChange={(e) => setKodeBarang(e.target.value)}
                    placeholder="BRG-003"
                    className="w-full px-3.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Kategori</label>
                  <select
                    value={kategori}
                    onChange={(e) => setKategori(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-cyan-400"
                  >
                    <option value="Elektronik">Elektronik</option>
                    <option value="Aksesoris">Aksesoris</option>
                    <option value="ATK">ATK</option>
                    <option value="Jaringan">Jaringan</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Nama Barang</label>
                <input
                  type="text"
                  value={namaBarang}
                  onChange={(e) => setNamaBarang(e.target.value)}
                  placeholder="Masukkan nama barang..."
                  className="w-full px-3.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Stok</label>
                  <input
                    type="number"
                    value={stok}
                    onChange={(e) => setStok(e.target.value)}
                    placeholder="10"
                    className="w-full px-3.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Satuan</label>
                  <input
                    type="text"
                    value={satuan}
                    onChange={(e) => setSatuan(e.target.value)}
                    placeholder="Unit / Pcs"
                    className="w-full px-3.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Harga (Rp)</label>
                  <input
                    type="number"
                    value={harga}
                    onChange={(e) => setHarga(e.target.value)}
                    placeholder="500000"
                    className="w-full px-3.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Deskripsi / Lokasi Rak</label>
                <input
                  type="text"
                  value={deskripsi}
                  onChange={(e) => setDeskripsi(e.target.value)}
                  placeholder="Contoh: Rak B2 Gudang Utama"
                  className="w-full px-3.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            {/* TOMBOL AKSI POST, PUT, DELETE */}
            <div className="grid grid-cols-3 gap-2 pt-2">
              <button
                type="button"
                onClick={handleCreatePost}
                disabled={loading}
                className="py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer"
              >
                Tambah (POST)
              </button>
              <button
                type="button"
                onClick={handleUpdatePut}
                disabled={loading}
                className="py-2.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition cursor-pointer"
              >
                Perbarui (PUT)
              </button>
              <button
                type="button"
                onClick={() => handleDelete()}
                disabled={loading}
                className="py-2.5 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition cursor-pointer"
              >
                Hapus (DELETE)
              </button>
            </div>
          </div>

          {/* KOLOM KANAN: TABEL DAFTAR STOCK BARANG & PREVIEW JSON */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-lg font-bold text-white">Daftar Stock Barang</h2>
                  <p className="text-xs text-slate-400">
                    Data tersimpan secara real-time di server FastAPI
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => token && fetchAllItems(token)}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-400 text-xs font-semibold border border-slate-700 cursor-pointer"
                >
                  Refresh Table
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 text-xs uppercase">
                      <th className="py-3 px-2">ID</th>
                      <th className="py-3 px-2">Kode</th>
                      <th className="py-3 px-2">Nama Barang</th>
                      <th className="py-3 px-2">Kategori</th>
                      <th className="py-3 px-2">Stok</th>
                      <th className="py-3 px-2">Harga</th>
                      <th className="py-3 px-2 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-500">
                          Belum ada data stock barang.
                        </td>
                      </tr>
                    ) : (
                      items.map((item) => (
                        <tr
                          key={item.id}
                          className={`hover:bg-slate-800/40 transition ${
                            selectedItem?.id === item.id ? 'bg-cyan-500/5' : ''
                          }`}
                        >
                          <td className="py-3 px-2 font-semibold text-cyan-400">{item.id}</td>
                          <td className="py-3 px-2 font-mono text-xs text-slate-300">
                            {item.kode_barang}
                          </td>
                          <td className="py-3 px-2 font-medium text-white">{item.nama_barang}</td>
                          <td className="py-3 px-2 text-xs text-slate-400">{item.kategori}</td>
                          <td className="py-3 px-2">
                            <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 text-xs font-semibold">
                              {item.stok} {item.satuan}
                            </span>
                          </td>
                          <td className="py-3 px-2 text-xs text-slate-300">
                            Rp {item.harga.toLocaleString('id-ID')}
                          </td>
                          <td className="py-3 px-2 text-right space-x-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => isiFormDariData(item)}
                              className="px-2.5 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-medium cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item.id)}
                              className="px-2.5 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-medium cursor-pointer"
                            >
                              Hapus
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* PREVIEW JSON SELECTED ITEM */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                Preview JSON Selected Item (ID {selectedItem ? selectedItem.id : '-'})
              </h3>
              <pre className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-cyan-300 overflow-x-auto">
                {selectedItem
                  ? JSON.stringify(selectedItem, null, 2)
                  : '// Klik "Edit" pada tabel atau "Muat Data (GET)" untuk melihat JSON item'}
              </pre>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}