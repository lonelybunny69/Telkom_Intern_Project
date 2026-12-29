import Papa from "papaparse";

// ────────────────────────────────────────────────────────
// Types
// ────────────────────────────────────────────────────────

export interface SpkRow {
  ID_SPK: string;
  Tahun: number;
  Bulan: string;
  Triwulan: string;
  Tanggal_SPK: string;
  Nomor_SPK: string;
  Nomor_SPB: string;
  Jenis_Pengujian: string;
  Lab: string;
  Lab_Asli: string;
  Lab_Menurut_Nomor_SPK: string;
  Perusahaan: string;
  Pelanggan_Key: string;
  Sumber_SPK: string;
  Biaya_SPK: number;
  Jumlah_SPK: number;
  Granularitas: string;
  Status_Mapping: string;
  Catatan_Kualitas: string;
  Sumber_File: string;
  Sumber_Sheet: string;
  Sumber_Baris: number;
}

export interface RevenueRow {
  ID_Transaksi: string;
  Tahun: number;
  Bulan: string;
  Tanggal: string;
  Perusahaan: string;
  Pelanggan_Key: string;
  Jenis_Transaksi: string;
  Kategori_Utama: string;
  Pengujian_STEL: string;
  Kategori_Uji: string;
  Laboratorium: string;
  Domain_Lab: string;
  Unit_Org: string;
  Keterangan: string;
  Nominal_Revenue: number;
  PPN_Tercatat: number;
  Jumlah_Sumber: number;
  PPH23_BiayaTransfer_Sumber: number;
  Status_Mapping: string;
  Dugaan_Duplikat: string;
  Sumber_File: string;
  Sumber_Sheet: string;
  Sumber_Baris: number;
}

export interface LabExperimentRow {
  Model: string;
  CV_akurasi: number | null;
  CV_F1makro: number | null;
  Temporal_akurasi: number | null;
  Temporal_F1makro: number | null;
  IPR_OCS_akurasi: number | null;
  CI_lo: number | null;
  CI_hi: number | null;
  IPR_OCS_berbobot_nilai: number | null;
  pred_Transmisi_pct: number | null;
}

// ────────────────────────────────────────────────────────
// API-first config (with automatic fallback to static CSV)
// ────────────────────────────────────────────────────────

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 6000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function parseCsv<T>(url: string, numericFields: string[], nullableFields: string[] = []): Promise<T[]> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(url, {
      download: true,
      header: true,
      skipEmptyLines: true,
      encoding: "UTF-8",
      complete(results) {
        const rows = results.data.map((raw) => {
          const row: Record<string, unknown> = { ...raw };
          for (const field of numericFields) {
            const v = raw[field];
            row[field] = v === "" || v === undefined ? 0 : parseFloat(v.replace(/,/g, ""));
          }
          for (const field of nullableFields) {
            const v = raw[field];
            if (v === "" || v === undefined) {
              row[field] = null;
            } else {
              const n = Number(v);
              row[field] = Number.isFinite(n) ? n : null;
            }
          }
          return row as T;
        });
        resolve(rows);
      },
      error(err) {
        reject(err);
      },
    });
  });
}

async function loadWithApiFallback<T>(
  apiPath: string,
  csvUrl: string,
  numericFields: string[],
  nullableFields: string[] = []
): Promise<T[]> {
  if (API_BASE_URL) {
    try {
      const data = await fetchJsonWithTimeout<T[]>(`${API_BASE_URL}${apiPath}`);
      if (Array.isArray(data) && data.length > 0) return data;
    } catch {
      // Fall back to static CSV if FastAPI is unreachable or empty
    }
  }
  return parseCsv<T>(csvUrl, numericFields, nullableFields);
}

// ────────────────────────────────────────────────────────
// Memoized loaders (singleton promises)
// ────────────────────────────────────────────────────────

let _spkPromise: Promise<SpkRow[]> | null = null;
let _revPromise: Promise<RevenueRow[]> | null = null;
let _expPromise: Promise<LabExperimentRow[]> | null = null;

export function resetDataCache(): void {
  _spkPromise = null;
  _revPromise = null;
  _expPromise = null;
}

export function loadSpkData(): Promise<SpkRow[]> {
  if (!_spkPromise) {
    _spkPromise = loadWithApiFallback<SpkRow>(
      "/api/v2/spk",
      "/data/spk_master_2020_2025.csv",
      ["Tahun", "Biaya_SPK", "Jumlah_SPK", "Sumber_Baris"]
    );
  }
  return _spkPromise;
}

export function loadRevenueData(): Promise<RevenueRow[]> {
  if (!_revPromise) {
    _revPromise = loadWithApiFallback<RevenueRow>(
      "/api/v2/revenue",
      "/data/master_revenue_2020_2025.csv",
      [
        "Tahun",
        "Nominal_Revenue",
        "PPN_Tercatat",
        "Jumlah_Sumber",
        "PPH23_BiayaTransfer_Sumber",
        "Sumber_Baris",
      ]
    );
  }
  return _revPromise;
}

export function loadLabExperiments(): Promise<LabExperimentRow[]> {
  if (!_expPromise) {
    _expPromise = loadWithApiFallback<LabExperimentRow>(
      "/api/v2/lab-experiments",
      "/data/hasil_eksperimen_klasifikasi_lab.csv",
      [],
      [
        "CV_akurasi",
        "CV_F1makro",
        "Temporal_akurasi",
        "Temporal_F1makro",
        "IPR_OCS_akurasi",
        "CI_lo",
        "CI_hi",
        "IPR_OCS_berbobot_nilai",
        "pred_Transmisi_pct",
      ]
    );
  }
  return _expPromise;
}

export async function loadAllData(): Promise<{ spk: SpkRow[]; revenue: RevenueRow[] }> {
  const [spk, revenue] = await Promise.all([loadSpkData(), loadRevenueData()]);
  return { spk, revenue };
}
