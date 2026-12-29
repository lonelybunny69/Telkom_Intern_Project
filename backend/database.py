from __future__ import annotations

import csv
import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path
from typing import Iterator, Sequence

PROJECT_ROOT = Path(__file__).resolve().parents[1]
# Allow DB_PATH env var override for Railway Volume persistence
DB_PATH = Path(os.getenv("DB_PATH", str(PROJECT_ROOT / "revenue_workspace.db")))
DB_NAME = str(DB_PATH)

TRANSACTION_COLUMNS = (
    "id_transaksi",
    "tahun",
    "bulan",
    "tanggal",
    "perusahaan",
    "pelanggan_key",
    "jenis_transaksi",
    "kategori_utama",
    "pengujian_stel",
    "kategori_uji",
    "laboratorium",
    "domain_lab",
    "unit_org",
    "keterangan",
    "nominal_revenue",
    "ppn",
    "pph23",
    "jumlah_sumber",
    "status_mapping",
    "dugaan_duplikat",
    "sumber_file",
    "sumber_sheet",
    "sumber_baris",
    "status_lost",
    "nominal_lost",
)

TRANSACTIONS_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    id_transaksi TEXT UNIQUE NOT NULL,
    tahun INTEGER NOT NULL,
    bulan TEXT NOT NULL,
    tanggal DATE,
    perusahaan TEXT NOT NULL,
    pelanggan_key TEXT,
    jenis_transaksi TEXT NOT NULL DEFAULT '',
    kategori_utama TEXT NOT NULL DEFAULT '',
    pengujian_stel TEXT,
    kategori_uji TEXT NOT NULL DEFAULT '',
    laboratorium TEXT,
    domain_lab TEXT NOT NULL DEFAULT '',
    unit_org TEXT NOT NULL DEFAULT '',
    keterangan TEXT,
    nominal_revenue REAL NOT NULL DEFAULT 0.0,
    ppn REAL,
    pph23 REAL,
    jumlah_sumber REAL,
    status_mapping TEXT DEFAULT '',
    dugaan_duplikat TEXT DEFAULT '',
    sumber_file TEXT DEFAULT '',
    sumber_sheet TEXT DEFAULT '',
    sumber_baris INTEGER,
    status_lost TEXT NOT NULL DEFAULT 'No Loss Identified',
    nominal_lost REAL NOT NULL DEFAULT 0.0
)
"""

INDEX_STATEMENTS = (
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_id_transaksi ON transactions(id_transaksi)",
    "CREATE INDEX IF NOT EXISTS idx_transactions_year_month ON transactions(tahun, bulan)",
    "CREATE INDEX IF NOT EXISTS idx_transactions_company ON transactions(perusahaan)",
    "CREATE INDEX IF NOT EXISTS idx_transactions_domain ON transactions(domain_lab)",
    "CREATE INDEX IF NOT EXISTS idx_transactions_status_lost ON transactions(status_lost)",
)

IMPORTS_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS imported_workbooks (
    sha256 TEXT PRIMARY KEY,
    source_name TEXT NOT NULL,
    records_imported INTEGER NOT NULL,
    imported_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)
"""

REVENUE_MASTER_COLUMNS = (
    "ID_Transaksi",
    "Tahun",
    "Bulan",
    "Tanggal",
    "Perusahaan",
    "Pelanggan_Key",
    "Jenis_Transaksi",
    "Kategori_Utama",
    "Pengujian_STEL",
    "Kategori_Uji",
    "Laboratorium",
    "Domain_Lab",
    "Unit_Org",
    "Keterangan",
    "Nominal_Revenue",
    "PPN_Tercatat",
    "Jumlah_Sumber",
    "PPH23_BiayaTransfer_Sumber",
    "Status_Mapping",
    "Dugaan_Duplikat",
    "Sumber_File",
    "Sumber_Sheet",
    "Sumber_Baris",
)

REVENUE_MASTER_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS revenue_master (
    ID_Transaksi TEXT PRIMARY KEY,
    Tahun INTEGER NOT NULL,
    Bulan TEXT NOT NULL DEFAULT '',
    Tanggal TEXT NOT NULL DEFAULT '',
    Perusahaan TEXT NOT NULL DEFAULT '',
    Pelanggan_Key TEXT NOT NULL DEFAULT '',
    Jenis_Transaksi TEXT NOT NULL DEFAULT '',
    Kategori_Utama TEXT NOT NULL DEFAULT '',
    Pengujian_STEL TEXT NOT NULL DEFAULT '',
    Kategori_Uji TEXT NOT NULL DEFAULT '',
    Laboratorium TEXT NOT NULL DEFAULT '',
    Domain_Lab TEXT NOT NULL DEFAULT '',
    Unit_Org TEXT NOT NULL DEFAULT '',
    Keterangan TEXT NOT NULL DEFAULT '',
    Nominal_Revenue REAL NOT NULL DEFAULT 0.0,
    PPN_Tercatat REAL NOT NULL DEFAULT 0.0,
    Jumlah_Sumber REAL NOT NULL DEFAULT 0.0,
    PPH23_BiayaTransfer_Sumber REAL NOT NULL DEFAULT 0.0,
    Status_Mapping TEXT NOT NULL DEFAULT '',
    Dugaan_Duplikat TEXT NOT NULL DEFAULT '',
    Sumber_File TEXT NOT NULL DEFAULT '',
    Sumber_Sheet TEXT NOT NULL DEFAULT '',
    Sumber_Baris INTEGER NOT NULL DEFAULT 0
)
"""

SPK_COLUMNS = (
    "ID_SPK",
    "Tahun",
    "Bulan",
    "Triwulan",
    "Tanggal_SPK",
    "Nomor_SPK",
    "Nomor_SPB",
    "Jenis_Pengujian",
    "Lab",
    "Lab_Asli",
    "Lab_Menurut_Nomor_SPK",
    "Perusahaan",
    "Pelanggan_Key",
    "Sumber_SPK",
    "Biaya_SPK",
    "Jumlah_SPK",
    "Granularitas",
    "Status_Mapping",
    "Catatan_Kualitas",
    "Sumber_File",
    "Sumber_Sheet",
    "Sumber_Baris",
)

SPK_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS spk_records (
    ID_SPK TEXT PRIMARY KEY,
    Tahun INTEGER NOT NULL,
    Bulan TEXT NOT NULL DEFAULT '',
    Triwulan TEXT NOT NULL DEFAULT '',
    Tanggal_SPK TEXT NOT NULL DEFAULT '',
    Nomor_SPK TEXT NOT NULL DEFAULT '',
    Nomor_SPB TEXT NOT NULL DEFAULT '',
    Jenis_Pengujian TEXT NOT NULL DEFAULT '',
    Lab TEXT NOT NULL DEFAULT '',
    Lab_Asli TEXT NOT NULL DEFAULT '',
    Lab_Menurut_Nomor_SPK TEXT NOT NULL DEFAULT '',
    Perusahaan TEXT NOT NULL DEFAULT '',
    Pelanggan_Key TEXT NOT NULL DEFAULT '',
    Sumber_SPK TEXT NOT NULL DEFAULT '',
    Biaya_SPK REAL NOT NULL DEFAULT 0.0,
    Jumlah_SPK INTEGER NOT NULL DEFAULT 0,
    Granularitas TEXT NOT NULL DEFAULT '',
    Status_Mapping TEXT NOT NULL DEFAULT '',
    Catatan_Kualitas TEXT NOT NULL DEFAULT '',
    Sumber_File TEXT NOT NULL DEFAULT '',
    Sumber_Sheet TEXT NOT NULL DEFAULT '',
    Sumber_Baris INTEGER NOT NULL DEFAULT 0
)
"""

LAB_EXPERIMENT_COLUMNS = (
    "Model",
    "CV_akurasi",
    "CV_F1makro",
    "Temporal_akurasi",
    "Temporal_F1makro",
    "IPR_OCS_akurasi",
    "CI_lo",
    "CI_hi",
    "IPR_OCS_berbobot_nilai",
    "pred_Transmisi_pct",
)

LAB_EXPERIMENTS_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS lab_experiments (
    Model TEXT PRIMARY KEY,
    CV_akurasi REAL,
    CV_F1makro REAL,
    Temporal_akurasi REAL,
    Temporal_F1makro REAL,
    IPR_OCS_akurasi REAL,
    CI_lo REAL,
    CI_hi REAL,
    IPR_OCS_berbobot_nilai REAL,
    pred_Transmisi_pct REAL
)
"""

V2_INDEX_STATEMENTS = (
    "CREATE INDEX IF NOT EXISTS idx_rev_master_tahun ON revenue_master(Tahun)",
    "CREATE INDEX IF NOT EXISTS idx_rev_master_lab ON revenue_master(Domain_Lab)",
    "CREATE INDEX IF NOT EXISTS idx_spk_tahun ON spk_records(Tahun)",
    "CREATE INDEX IF NOT EXISTS idx_spk_lab ON spk_records(Lab)",
)


def get_connection() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB_PATH, timeout=30)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute("PRAGMA busy_timeout = 30000")
    return connection


@contextmanager
def database_session() -> Iterator[sqlite3.Connection]:
    connection = get_connection()
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def init_db() -> None:
    with database_session() as connection:
        has_table = bool(
            connection.execute(
                "SELECT 1 FROM sqlite_master WHERE type='table' AND name='transactions'"
            ).fetchone()
        )
        if has_table:
            has_id_transaksi = bool(
                connection.execute(
                    "SELECT 1 FROM pragma_table_info('transactions') WHERE name = 'id_transaksi'"
                ).fetchone()
            )
            if not has_id_transaksi:
                connection.execute("DROP TABLE transactions")

        connection.execute(TRANSACTIONS_TABLE_SQL)
        connection.execute(IMPORTS_TABLE_SQL)
        connection.execute(REVENUE_MASTER_TABLE_SQL)
        connection.execute(SPK_TABLE_SQL)
        connection.execute(LAB_EXPERIMENTS_TABLE_SQL)
        for statement in INDEX_STATEMENTS:
            connection.execute(statement)
        for statement in V2_INDEX_STATEMENTS:
            connection.execute(statement)
        connection.execute("PRAGMA user_version = 2")


def _find_csv(filename: str) -> Path | None:
    candidates = (
        PROJECT_ROOT / "frontend" / "public" / "data" / filename,
        PROJECT_ROOT / "backend" / "upload" / filename,
        PROJECT_ROOT / "uploads" / filename,
    )
    for path in candidates:
        if path.exists():
            return path
    return None


def _parse_float(value: str | None) -> float:
    if value is None or value.strip() == "":
        return 0.0
    return float(value.replace(",", "").strip())


def _parse_optional_float(value: str | None) -> float | None:
    if value is None or value.strip() == "":
        return None
    return float(value.replace(",", "").strip())


def _parse_int(value: str | None) -> int:
    if value is None or value.strip() == "":
        return 0
    return int(round(float(value.replace(",", "").strip())))


def seed_v2_from_csvs() -> dict[str, int]:
    """Seed revenue_master, spk_records, and lab_experiments tables if empty."""
    inserted = {"revenue_master": 0, "spk_records": 0, "lab_experiments": 0}
    with database_session() as connection:
        rev_count = connection.execute("SELECT COUNT(*) FROM revenue_master").fetchone()[0]
        if rev_count == 0:
            rev_path = _find_csv("master_revenue_2020_2025.csv")
            if rev_path:
                numeric_floats = {
                    "Nominal_Revenue",
                    "PPN_Tercatat",
                    "Jumlah_Sumber",
                    "PPH23_BiayaTransfer_Sumber",
                }
                numeric_ints = {"Tahun", "Sumber_Baris"}
                rows: list[tuple[object, ...]] = []
                with rev_path.open("r", encoding="utf-8-sig", newline="") as f:
                    for raw in csv.DictReader(f):
                        if not raw.get("ID_Transaksi"):
                            continue
                        row = []
                        for col in REVENUE_MASTER_COLUMNS:
                            val = raw.get(col)
                            if col in numeric_floats:
                                row.append(_parse_float(val))
                            elif col in numeric_ints:
                                row.append(_parse_int(val))
                            else:
                                row.append("" if val is None else val)
                        rows.append(tuple(row))
                if rows:
                    cols_sql = ", ".join(f'"{c}"' for c in REVENUE_MASTER_COLUMNS)
                    ph_sql = ", ".join("?" for _ in REVENUE_MASTER_COLUMNS)
                    connection.executemany(
                        f"INSERT OR REPLACE INTO revenue_master ({cols_sql}) VALUES ({ph_sql})",
                        rows,
                    )
                    inserted["revenue_master"] = len(rows)

        spk_count = connection.execute("SELECT COUNT(*) FROM spk_records").fetchone()[0]
        if spk_count == 0:
            spk_path = _find_csv("spk_master_2020_2025.csv")
            if spk_path:
                numeric_floats = {"Biaya_SPK"}
                numeric_ints = {"Tahun", "Jumlah_SPK", "Sumber_Baris"}
                rows = []
                with spk_path.open("r", encoding="utf-8-sig", newline="") as f:
                    for raw in csv.DictReader(f):
                        if not raw.get("ID_SPK"):
                            continue
                        row = []
                        for col in SPK_COLUMNS:
                            val = raw.get(col)
                            if col in numeric_floats:
                                row.append(_parse_float(val))
                            elif col in numeric_ints:
                                row.append(_parse_int(val))
                            else:
                                row.append("" if val is None else val)
                        rows.append(tuple(row))
                if rows:
                    cols_sql = ", ".join(f'"{c}"' for c in SPK_COLUMNS)
                    ph_sql = ", ".join("?" for _ in SPK_COLUMNS)
                    connection.executemany(
                        f"INSERT OR REPLACE INTO spk_records ({cols_sql}) VALUES ({ph_sql})",
                        rows,
                    )
                    inserted["spk_records"] = len(rows)

        exp_count = connection.execute("SELECT COUNT(*) FROM lab_experiments").fetchone()[0]
        if exp_count == 0:
            exp_path = _find_csv("hasil_eksperimen_klasifikasi_lab.csv")
            if exp_path:
                rows = []
                with exp_path.open("r", encoding="utf-8-sig", newline="") as f:
                    for raw in csv.DictReader(f):
                        if not raw.get("Model"):
                            continue
                        row = [raw.get("Model", "")]
                        for col in LAB_EXPERIMENT_COLUMNS[1:]:
                            row.append(_parse_optional_float(raw.get(col)))
                        rows.append(tuple(row))
                if rows:
                    cols_sql = ", ".join(f'"{c}"' for c in LAB_EXPERIMENT_COLUMNS)
                    ph_sql = ", ".join("?" for _ in LAB_EXPERIMENT_COLUMNS)
                    connection.executemany(
                        f"INSERT OR REPLACE INTO lab_experiments ({cols_sql}) VALUES ({ph_sql})",
                        rows,
                    )
                    inserted["lab_experiments"] = len(rows)
    return inserted


def backup_database() -> Path | None:
    """Create a transactionally consistent SQLite backup."""
    if not DB_PATH.exists() or DB_PATH.stat().st_size == 0:
        return None
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S_%f")
    backup_path = DB_PATH.with_name(f"{DB_PATH.stem}.backup_{timestamp}{DB_PATH.suffix}")
    source = sqlite3.connect(DB_PATH, timeout=30)
    destination = sqlite3.connect(backup_path)
    try:
        source.backup(destination)
    finally:
        destination.close()
        source.close()
    return backup_path


def workbook_was_imported(source_hash: str) -> bool:
    with database_session() as connection:
        return connection.execute(
            "SELECT 1 FROM imported_workbooks WHERE sha256 = ?", (source_hash,)
        ).fetchone() is not None


class DuplicateWorkbookError(ValueError):
    pass


def insert_transactions(
    rows: Sequence[tuple[object, ...]],
    *,
    source_hash: str | None = None,
    source_name: str = "uploaded workbook",
) -> int:
    if not rows:
        return 0
    columns_sql = ", ".join(f'"{column}"' for column in TRANSACTION_COLUMNS)
    placeholders = ", ".join("?" for _ in TRANSACTION_COLUMNS)
    with database_session() as connection:
        connection.execute("BEGIN IMMEDIATE")
        if source_hash and connection.execute(
            "SELECT 1 FROM imported_workbooks WHERE sha256 = ?", (source_hash,)
        ).fetchone():
            raise DuplicateWorkbookError(f"Workbook '{source_name}' was already imported.")
        cursor = connection.executemany(
            f"INSERT INTO transactions ({columns_sql}) VALUES ({placeholders})",
            rows,
        )
        if source_hash:
            connection.execute(
                "INSERT INTO imported_workbooks (sha256, source_name, records_imported) VALUES (?, ?, ?)",
                (source_hash, source_name, len(rows)),
            )
        return cursor.rowcount


def replace_transactions(
    rows: Sequence[tuple[object, ...]],
    *,
    source_hash: str | None = None,
    source_name: str = "core workbook",
    make_backup: bool = False,
) -> tuple[int, Path | None]:
    """Atomically replace transaction rows and record source identity."""
    if not rows:
        raise ValueError("Refusing to replace the database with an empty workbook.")

    columns_sql = ", ".join(f'"{column}"' for column in TRANSACTION_COLUMNS)
    placeholders = ", ".join("?" for _ in TRANSACTION_COLUMNS)
    staging_table_sql = TRANSACTIONS_TABLE_SQL.replace("transactions", "transactions_staging", 1)
    backup_path: Path | None = None
    with database_session() as connection:
        connection.execute("BEGIN IMMEDIATE")
        if source_hash and connection.execute(
            "SELECT 1 FROM imported_workbooks WHERE sha256 = ?", (source_hash,)
        ).fetchone():
            raise DuplicateWorkbookError(f"Workbook '{source_name}' was already imported.")
        if make_backup:
            # Hold the SQLite write reservation while taking the snapshot so concurrent API writes cannot be lost.
            backup_path = backup_database()
        connection.execute("DROP TABLE IF EXISTS transactions_staging")
        connection.execute(staging_table_sql)
        connection.executemany(
            f"INSERT INTO transactions_staging ({columns_sql}) VALUES ({placeholders})",
            rows,
        )
        staged_count = connection.execute("SELECT COUNT(*) FROM transactions_staging").fetchone()[0]
        if staged_count != len(rows):
            raise RuntimeError(f"Expected {len(rows)} staged rows, found {staged_count}.")

        connection.execute("DROP TABLE transactions")
        connection.execute("ALTER TABLE transactions_staging RENAME TO transactions")
        for statement in INDEX_STATEMENTS:
            connection.execute(statement)
        if source_hash:
            connection.execute(
                "INSERT INTO imported_workbooks (sha256, source_name, records_imported) VALUES (?, ?, ?)",
                (source_hash, source_name, len(rows)),
            )
        connection.execute("PRAGMA user_version = 1")
    return len(rows), backup_path
