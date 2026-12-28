"use client";

import { useEffect, useMemo, useState } from "react";
import Papa from "papaparse";
import DataTable from "../../ui/DataTable";
import ExportButton, { exportToCsv, exportToExcel } from "../../ui/ExportButton";
import { useDashboard } from "../../../lib/dashboard-context";
import { formatRupiah, formatNumber } from "../../../lib/data-utils";
import type { SpkRow, RevenueRow } from "../../../lib/data-loader";

type DatasetKey = "revenue" | "spk";

interface ExperimentRow {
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

function toNum(v: string | undefined): number | null {
  if (v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmtPct(v: number | null): string {
  if (v === null) return "—";
  return `${v.toFixed(1).replace(".", ",")}%`;
}

export default function DataExplorer() {
  const { filteredRevenue, filteredSpk } = useDashboard();
  const [dataset, setDataset] = useState<DatasetKey>("revenue");
  const [experiments, setExperiments] = useState<ExperimentRow[]>([]);

  useEffect(() => {
    let active = true;
    Papa.parse<Record<string, string>>(
      "/data/hasil_eksperimen_klasifikasi_lab.csv",
      {
        download: true,
        header: true,
        skipEmptyLines: true,
        complete(results) {
          if (!active) return;
          const rows: ExperimentRow[] = results.data.map((raw) => ({
            Model: raw.Model ?? "",
            CV_akurasi: toNum(raw.CV_akurasi),
            CV_F1makro: toNum(raw.CV_F1makro),
            Temporal_akurasi: toNum(raw.Temporal_akurasi),
            Temporal_F1makro: toNum(raw.Temporal_F1makro),
            IPR_OCS_akurasi: toNum(raw.IPR_OCS_akurasi),
            CI_lo: toNum(raw.CI_lo),
            CI_hi: toNum(raw.CI_hi),
            IPR_OCS_berbobot_nilai: toNum(raw.IPR_OCS_berbobot_nilai),
            pred_Transmisi_pct: toNum(raw.pred_Transmisi_pct),
          }));
          setExperiments(rows);
        },
      }
    );
    return () => {
      active = false;
    };
  }, []);

  const revenueSummary = useMemo(() => {
    const total = filteredRevenue.reduce((s, r) => s + r.Nominal_Revenue, 0);
    const uniqueClients = new Set(
      filteredRevenue.map((r) => r.Perusahaan || r.Pelanggan_Key).filter(Boolean)
    ).size;
    const iprOcsRows = filteredRevenue.filter(
      (r) =>
        r.Tahun === 2025 &&
        (String(r.Laboratorium).toUpperCase() === "IPR" ||
          String(r.Laboratorium).toUpperCase() === "OCS" ||
          String(r.Status_Mapping).toLowerCase().includes("konfirmasi"))
    );
    const iprOcsTotal = iprOcsRows.reduce((s, r) => s + r.Nominal_Revenue, 0);
    return {
      count: filteredRevenue.length,
      total,
      uniqueClients,
      iprOcsCount: iprOcsRows.length,
      iprOcsTotal,
    };
  }, [filteredRevenue]);

  // ── Revenue columns ────────────────────────────────────
  const revColumns = [
    { key: "ID_Transaksi", label: "ID Transaksi", width: "150px" },
    { key: "Tahun", label: "Tahun", align: "center" as const, sortable: true },
    { key: "Bulan", label: "Bulan" },
    { key: "Tanggal", label: "Tanggal" },
    { key: "Perusahaan", label: "Perusahaan", sortable: true },
    { key: "Jenis_Transaksi", label: "Jenis Transaksi" },
    { key: "Kategori_Utama", label: "Kategori Utama" },
    { key: "Domain_Lab", label: "Domain Lab" },
    { key: "Kategori_Uji", label: "Kategori Uji" },
    {
      key: "Nominal_Revenue",
      label: "Revenue",
      align: "right" as const,
      sortable: true,
      render: (r: RevenueRow) => formatRupiah(r.Nominal_Revenue, true),
    },
    { key: "Status_Mapping", label: "Status" },
    { key: "Dugaan_Duplikat", label: "Duplikat?" },
    { key: "Sumber_File", label: "Sumber File" },
  ];

  // ── SPK columns ────────────────────────────────────────
  const spkColumns = [
    { key: "ID_SPK", label: "ID SPK", width: "140px" },
    { key: "Tahun", label: "Tahun", align: "center" as const, sortable: true },
    { key: "Bulan", label: "Bulan" },
    { key: "Triwulan", label: "TW", align: "center" as const },
    { key: "Nomor_SPK", label: "No. SPK" },
    { key: "Perusahaan", label: "Perusahaan", sortable: true },
    { key: "Jenis_Pengujian", label: "Jenis Uji" },
    { key: "Lab", label: "Lab" },
    {
      key: "Jumlah_SPK",
      label: "Jml SPK",
      align: "right" as const,
      sortable: true,
      render: (r: SpkRow) => formatNumber(r.Jumlah_SPK),
    },
    {
      key: "Biaya_SPK",
      label: "Biaya SPK",
      align: "right" as const,
      sortable: true,
      render: (r: SpkRow) => (r.Biaya_SPK ? formatRupiah(r.Biaya_SPK, true) : "–"),
    },
    { key: "Sumber_SPK", label: "Sumber" },
    { key: "Status_Mapping", label: "Status" },
    { key: "Catatan_Kualitas", label: "Catatan" },
  ];

  const activeData = dataset === "revenue" ? filteredRevenue : filteredSpk;
  const activeColumns = dataset === "revenue" ? revColumns : spkColumns;

  function handleExportCsv() {
    exportToCsv(
      dataset === "revenue" ? "revenue_data.csv" : "spk_data.csv",
      activeData as unknown as Record<string, unknown>[]
    );
  }

  async function handleExportExcel() {
    await exportToExcel(
      dataset === "revenue" ? "revenue_data.xlsx" : "spk_data.xlsx",
      activeData as unknown as Record<string, unknown>[],
      dataset === "revenue" ? "Revenue" : "SPK"
    );
  }

  return (
    <div className="space-y-4">
      {/* Dataset switcher + export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-[#161820] overflow-hidden">
          {(["revenue", "spk"] as DatasetKey[]).map((ds) => (
            <button
              key={ds}
              onClick={() => setDataset(ds)}
              className={`px-5 py-2 text-sm font-semibold transition-colors ${
                dataset === ds
                  ? "bg-telkom-red text-white"
                  : "text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
              }`}
            >
              {ds === "revenue" ? "💰 Data Revenue" : "📋 Data SPK"}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {formatNumber(activeData.length)} baris ditampilkan
          </span>
          <ExportButton
            onExportCsv={handleExportCsv}
            onExportExcel={handleExportExcel}
            label="Export Data"
          />
        </div>
      </div>

      {/* Data summary strip */}
      {dataset === "revenue" && (
        <div className="flex flex-wrap gap-x-6 gap-y-2 rounded-lg border border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-[#161820] px-4 py-2.5 text-xs text-gray-600 dark:text-gray-300">
          <span>
            <strong>Total transaksi:</strong>{" "}
            {formatNumber(revenueSummary.count)}
          </span>
          <span>
            <strong>Total Revenue:</strong>{" "}
            {formatRupiah(revenueSummary.total)}
          </span>
          <span>
            <strong>Klien unik:</strong>{" "}
            {formatNumber(revenueSummary.uniqueClients)}
          </span>
          {revenueSummary.iprOcsCount > 0 && (
            <span className="text-amber-700 dark:text-amber-300">
              <strong>Perlu Konfirmasi (IPR/OCS 2025):</strong>{" "}
              {formatNumber(revenueSummary.iprOcsCount)} baris (
              {formatRupiah(revenueSummary.iprOcsTotal)})
            </span>
          )}
        </div>
      )}
      {dataset === "spk" && (
        <div className="flex flex-wrap gap-6 rounded-lg border border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-[#161820] px-4 py-2.5 text-xs text-gray-600 dark:text-gray-300">
          <span>
            <strong>Total baris SPK:</strong> {formatNumber(filteredSpk.length)}
          </span>
          <span>
            <strong>Total Jumlah SPK:</strong>{" "}
            {formatNumber(filteredSpk.reduce((s, r) => s + r.Jumlah_SPK, 0))}
          </span>
        </div>
      )}

      {/* Table */}
      <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#161820] p-4 shadow-sm">
        <DataTable
          columns={activeColumns as any}
          data={activeData as any}
          rowKey={(r: any) => String(r.ID_Transaksi ?? r.ID_SPK ?? Math.random())}
          pageSize={100}
          searchFields={
            dataset === "revenue"
              ? (["Perusahaan", "ID_Transaksi", "Kategori_Utama", "Domain_Lab"] as any)
              : (["Perusahaan", "ID_SPK", "Nomor_SPK", "Lab"] as any)
          }
          searchPlaceholder={
            dataset === "revenue"
              ? "Cari perusahaan, ID transaksi, kategori..."
              : "Cari perusahaan, ID SPK, nomor SPK, lab..."
          }
          compact
        />
      </div>

      {/* Kualitas Data & Validasi Pemetaan IPR/OCS 2025 */}
      {experiments.length > 0 && (
        <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-[#161820] p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                Kualitas Data &amp; Validasi Pemetaan Lab IPR/OCS 2025
              </h3>
              <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                Perbandingan 6 model klasifikasi/baseline terhadap aturan bisnis{" "}
                <strong>IPR/OCS → Transmisi</strong> pada 107 transaksi 2025
                (Rp 3.341.845.470). Aturan bisnis dipilih karena paling akurat
                secara baris maupun nilai rupiah.
              </p>
            </div>
            <span className="inline-flex items-center rounded-full border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              Dipakai: ATURAN IPR/OCS → Transmisi
            </span>
          </div>

          <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
            <table className="min-w-full text-xs">
              <thead className="bg-gray-50 dark:bg-[#1A1D26] border-b border-gray-200 dark:border-gray-800">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold text-gray-600 dark:text-gray-300">
                    Model / Aturan
                  </th>
                  <th className="px-3 py-2 text-right font-semibold text-gray-600 dark:text-gray-300">
                    CV Akurasi
                  </th>
                  <th className="px-3 py-2 text-right font-semibold text-gray-600 dark:text-gray-300">
                    CV F1-Makro
                  </th>
                  <th className="px-3 py-2 text-right font-semibold text-gray-600 dark:text-gray-300">
                    Temporal Akurasi
                  </th>
                  <th className="px-3 py-2 text-right font-semibold text-gray-600 dark:text-gray-300">
                    Temporal F1-Makro
                  </th>
                  <th className="px-3 py-2 text-right font-semibold text-gray-600 dark:text-gray-300">
                    IPR/OCS Akurasi
                  </th>
                  <th className="px-3 py-2 text-center font-semibold text-gray-600 dark:text-gray-300">
                    CI 95%
                  </th>
                  <th className="px-3 py-2 text-right font-semibold text-gray-600 dark:text-gray-300">
                    Berbobot Nilai
                  </th>
                  <th className="px-3 py-2 text-right font-semibold text-gray-600 dark:text-gray-300">
                    Pred. Transmisi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {experiments.map((row) => {
                  const isRule = row.Model.startsWith("ATURAN:");
                  return (
                    <tr
                      key={row.Model}
                      className={
                        isRule
                          ? "bg-emerald-50/70 dark:bg-emerald-950/25 font-semibold"
                          : "hover:bg-gray-50 dark:hover:bg-gray-800/40"
                      }
                    >
                      <td className="px-3 py-2 text-gray-800 dark:text-gray-100 whitespace-nowrap">
                        {row.Model}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-gray-700 dark:text-gray-200">
                        {fmtPct(row.CV_akurasi)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-gray-700 dark:text-gray-200">
                        {fmtPct(row.CV_F1makro)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-gray-700 dark:text-gray-200">
                        {fmtPct(row.Temporal_akurasi)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-gray-700 dark:text-gray-200">
                        {fmtPct(row.Temporal_F1makro)}
                      </td>
                      <td
                        className={`px-3 py-2 text-right tabular-nums ${
                          isRule
                            ? "text-emerald-700 dark:text-emerald-300"
                            : "text-gray-700 dark:text-gray-200"
                        }`}
                      >
                        {fmtPct(row.IPR_OCS_akurasi)}
                      </td>
                      <td className="px-3 py-2 text-center tabular-nums whitespace-nowrap text-gray-600 dark:text-gray-300">
                        {row.CI_lo !== null && row.CI_hi !== null
                          ? `${fmtPct(row.CI_lo)}–${fmtPct(row.CI_hi)}`
                          : "—"}
                      </td>
                      <td
                        className={`px-3 py-2 text-right tabular-nums ${
                          isRule
                            ? "text-emerald-700 dark:text-emerald-300"
                            : "text-gray-700 dark:text-gray-200"
                        }`}
                      >
                        {fmtPct(row.IPR_OCS_berbobot_nilai)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-gray-700 dark:text-gray-200">
                        {fmtPct(row.pred_Transmisi_pct)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
