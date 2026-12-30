# Dashboard SPK & Pendapatan 2020–2025

## Arsitektur
| Bagian | Teknologi | Folder |
|---|---|---|
| Frontend | Next.js (Turbopack, Recharts, PapaParse) | `frontend/` |
| Backend (API) | FastAPI | `backend/` |
| Database | SQLite | `revenue_workspace.db` (default di root repo; bisa di-override via `DB_PATH`) |

> **Catatan data di repo:** Saat ini 3 file CSV master tersedia di `frontend/public/data/` untuk kebutuhan seeding otomatis backend dan fallback statis frontend.

## Prasyarat
- Node.js `v24.12.0` (cek dengan `node -v`)
- Python `3.14.7` (cek dengan `python --version`)

## Menjalankan backend
```bash
# Jalankan dari root repository
python -m venv venv
source venv/bin/activate        # Windows PowerShell: venv\Scripts\Activate.ps1
pip install -r requirements.txt
cp .env.example .env            # opsional, sesuaikan bila perlu

# Database v2 (revenue_master, spk_records, lab_experiments) otomatis di-seed dari CSV saat startup
uvicorn backend.main:app --reload --port 8000
```

## Menjalankan frontend
```bash
cd frontend
npm install
cp .env.example .env.local      # opsional; tanpa env ini otomatis fallback ke CSV di public/data/
npm run dev                     # http://localhost:3000
```

## Environment variable
| Nama | Bagian | Keterangan |
|---|---|---|
| `DB_PATH` | Backend | Lokasi file SQLite (default: `<root>/revenue_workspace.db`) |
| `FRONTEND_ORIGINS` | Backend | Daftar origin CORS dipisah koma (default: localhost:3000 & Vercel) |
| `API_HOST` | Backend | Host saat menjalankan `python backend/main.py` (default: `127.0.0.1`) |
| `API_PORT` | Backend | Port saat menjalankan `python backend/main.py` (default: `8000`) |
| `API_RELOAD` | Backend | Mode hot-reload (`true`/`false`, default: `true`) |
| `NEXT_PUBLIC_API_URL` | Frontend | Base URL FastAPI untuk dashboard v2 (jika kosong/down, fallback ke CSV) |
| `NEXT_PUBLIC_API_BASE_URL` | Frontend | Dipakai oleh modul legacy `frontend/lib/workspace-api.ts` |

## Daftar endpoint API
Dokumentasi interaktif FastAPI: `http://localhost:8000/docs`

| Method | Path | Fungsi | Parameter |
|---|---|---|---|
| `GET` | `/` | Redirect ke Vercel (atau JSON status bila `Accept: application/json`) | — |
| `GET` | `/api/health` | Status server & jumlah baris setiap tabel SQLite | — |
| `GET` | `/api/v2/revenue` | Data master revenue (skema `RevenueRow`) | `?tahun=` (opsional) |
| `GET` | `/api/v2/spk` | Data master SPK (skema `SpkRow`) | `?tahun=` (opsional) |
| `GET` | `/api/v2/lab-experiments` | Hasil evaluasi klasifikasi lab IPR/OCS 2025 | — |
| `POST` | `/api/upload` | Upload workbook Excel (`.xlsx`/`.xlsm`) format lama | `file`, `?year=` (opsional) |
| `GET` | `/api/analytics/summary` | Ringkasan KPI tabel `transactions` (legacy) | `?year=`, `?q=`, `?status=` |
| `GET` | `/api/transactions` | List transaksi tabel `transactions` (legacy) | filter/search |
| `GET` | `/api/transactions/{tx_id}` | Detail 1 transaksi (legacy) | `tx_id` |
| `POST` | `/api/transactions` | Tambah transaksi (legacy) | body JSON |
| `PUT` | `/api/transactions/{tx_id}` | Ubah transaksi (legacy) | `tx_id`, body JSON |
| `DELETE` | `/api/transactions/{tx_id}` | Hapus transaksi (legacy) | `tx_id` |
| `POST` | `/api/chat` | Endpoint chat legacy | body JSON (`prompt`) |

## Catatan data
- Pendapatan = kas diterima (kolom `Nominal_Revenue` / Transfer), termasuk PPN.
- SPK dijumlahkan dengan `SUM(Jumlah_SPK)`, termasuk kalibrasi internal Telkom.
- Kode lab IPR/OCS (2025) dipetakan ke Transmisi (estimasi: akurasi **88,8%**, berbobot nilai **92,7%**).
- Angka acuan untuk cek: **4.403** baris transaksi revenue, **Rp 98.941.086.744,21**, dan **4.224** SPK (3.794 baris).

## Belum selesai / keterbatasan
- Belum ada autentikasi/login & kontrol akses admin.
- Belum ada fitur import data 2026 melalui UI (saat ini data 2020–2025 di-seed dari CSV).
- AI Data Assistant di frontend masih berbasis aturan (*rule-based*), belum terhubung ke LLM eksternal.
- Hosting backend Railway saat ini nonaktif karena batas paket gratis (frontend berjalan menggunakan fallback CSV).
