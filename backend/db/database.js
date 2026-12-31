import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(currentDir, '../data');
fs.mkdirSync(dataDir, { recursive: true });

const dbPath = process.env.DB_PATH || path.join(dataDir, 'bhumi-mitra.db');
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS farmers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT DEFAULT '',
    password_hash TEXT NOT NULL,
    district TEXT DEFAULT 'Nashik',
    state TEXT DEFAULT 'Maharashtra',
    farm_size TEXT DEFAULT '4.5',
    primary_crops TEXT DEFAULT 'Onion, Grapes',
    notifications_on INTEGER DEFAULT 1,
    preferred_language TEXT DEFAULT 'en',
    email_verified INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS email_verifications (
    email TEXT PRIMARY KEY,
    code_hash TEXT NOT NULL,
    attempts INTEGER DEFAULT 0,
    expires_at INTEGER NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    farmer_id INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (farmer_id) REFERENCES farmers(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS soil_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farmer_id INTEGER,
    soil_type TEXT NOT NULL,
    ph REAL,
    nitrogen REAL,
    phosphorus REAL,
    potassium REAL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (farmer_id) REFERENCES farmers(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS crop_scans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farmer_id INTEGER,
    crop_type TEXT NOT NULL,
    file_name TEXT,
    image_path TEXT,
    diagnosis TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (farmer_id) REFERENCES farmers(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS enquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farmer_id INTEGER,
    buyer_name TEXT NOT NULL,
    contact_name TEXT NOT NULL,
    contact_phone TEXT NOT NULL,
    message TEXT NOT NULL,
    status TEXT DEFAULT 'submitted',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (farmer_id) REFERENCES farmers(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS push_subscriptions (
    endpoint TEXT PRIMARY KEY,
    farmer_id INTEGER,
    district TEXT DEFAULT 'Nashik, Maharashtra',
    keys_json TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (farmer_id) REFERENCES farmers(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS app_config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

// Safe migration for existing Phase 2A databases
const farmerCols = db.prepare('PRAGMA table_info(farmers)').all().map((col) => col.name);
if (!farmerCols.includes('email_verified')) {
  db.exec('ALTER TABLE farmers ADD COLUMN email_verified INTEGER DEFAULT 0');
}

export function sanitizeFarmer(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.full_name,
    email: row.email,
    phone: row.phone || '',
    district: row.district || 'Nashik',
    state: row.state || 'Maharashtra',
    farmSize: row.farm_size || '4.5',
    primaryCrops: row.primary_crops || 'Onion, Grapes',
    notificationsOn: Boolean(row.notifications_on),
    preferredLanguage: row.preferred_language || 'en',
    emailVerified: Boolean(row.email_verified),
    createdAt: row.created_at,
  };
}
