const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { Pool } = require('pg');

const DATABASE_URL = (process.env.DATABASE_URL || '').trim();
const usePostgres = Boolean(DATABASE_URL) && process.env.NODE_ENV !== 'test';
const dbMode = usePostgres ? 'postgres' : 'sqlite';

/**
 * Convierte placeholders estilo SQLite (?) a PostgreSQL ($1, $2, ...)
 * ignorando signos de interrogación dentro de literales entre comillas simples.
 */
const convertPlaceholdersToPg = (sql) => {
  let index = 0;
  let inSingleQuote = false;
  let out = '';

  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    if (ch === "'") {
      if (inSingleQuote && sql[i + 1] === "'") {
        out += "''";
        i += 1;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      out += ch;
    } else if (ch === '?' && !inSingleQuote) {
      index += 1;
      out += `$${index}`;
    } else {
      out += ch;
    }
  }
  return out;
};

let db = null;
let pool = null;

if (usePostgres) {
  const isLocalPg =
    DATABASE_URL.includes('localhost') ||
    DATABASE_URL.includes('127.0.0.1');

  pool = new Pool({
    connectionString: DATABASE_URL,
    ssl: isLocalPg ? false : { rejectUnauthorized: false },
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000
  });

  pool.on('error', (err) => {
    console.error('[POSTGRES POOL ERROR]:', err.message);
  });
} else {
  const dbPath = path.resolve(__dirname, '../../database.sqlite');
  db = new sqlite3.Database(dbPath);

  db.serialize(() => {
    db.run('PRAGMA foreign_keys = ON;');

    db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        rol TEXT NOT NULL DEFAULT 'paciente',
        google_id TEXT,
        avatar_url TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    db.run('ALTER TABLE users ADD COLUMN google_id TEXT;', () => {});
    db.run('ALTER TABLE users ADD COLUMN avatar_url TEXT;', () => {});

    db.run(`
      CREATE TABLE IF NOT EXISTS familiares (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        nombre TEXT NOT NULL,
        parentesco TEXT NOT NULL,
        documento_identidad TEXT,
        color_tag TEXT DEFAULT '#6366f1',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS citas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        familiar_id INTEGER,
        titulo TEXT NOT NULL,
        especialidad TEXT NOT NULL,
        doctor TEXT NOT NULL,
        fecha DATE NOT NULL,
        hora TIME NOT NULL,
        lugar TEXT NOT NULL,
        estado TEXT CHECK(estado IN ('Pendiente', 'Completada', 'Cancelada')) DEFAULT 'Pendiente',
        notas TEXT,
        google_calendar_event_id TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (familiar_id) REFERENCES familiares(id) ON DELETE SET NULL
      );
    `);

    db.run('ALTER TABLE citas ADD COLUMN familiar_id INTEGER;', () => {});
    db.run('ALTER TABLE citas ADD COLUMN google_calendar_event_id TEXT;', () => {});

    db.run(`
      CREATE TABLE IF NOT EXISTS documentos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cita_id INTEGER NOT NULL,
        nombre TEXT NOT NULL,
        categoria TEXT DEFAULT 'Requisito',
        completado INTEGER DEFAULT 0,
        file_path TEXT,
        file_name TEXT,
        file_mime TEXT,
        file_size INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (cita_id) REFERENCES citas(id) ON DELETE CASCADE
      );
    `);

    db.run('ALTER TABLE documentos ADD COLUMN file_path TEXT;', () => {});
    db.run('ALTER TABLE documentos ADD COLUMN file_name TEXT;', () => {});
    db.run('ALTER TABLE documentos ADD COLUMN file_mime TEXT;', () => {});
    db.run('ALTER TABLE documentos ADD COLUMN file_size INTEGER;', () => {});
  });
}

// Helpers unificados para SQLite y PostgreSQL (Supabase)
const query = async (sql, params = []) => {
  if (usePostgres) {
    const pgSql = convertPlaceholdersToPg(sql);
    const res = await pool.query(pgSql, params);
    return res.rows;
  }

  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

const get = async (sql, params = []) => {
  if (usePostgres) {
    const pgSql = convertPlaceholdersToPg(sql);
    const res = await pool.query(pgSql, params);
    return res.rows[0] || undefined;
  }

  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

const run = async (sql, params = []) => {
  if (usePostgres) {
    let pgSql = convertPlaceholdersToPg(sql).trim();
    const isInsert = /^INSERT\s+INTO\s+/i.test(pgSql);
    const hasReturning = /\bRETURNING\b/i.test(pgSql);

    if (isInsert && !hasReturning) {
      pgSql = `${pgSql.replace(/;$/, '')} RETURNING id`;
    }

    const res = await pool.query(pgSql, params);
    const insertedId = res.rows?.[0]?.id !== undefined ? Number(res.rows[0].id) : undefined;
    return { lastID: insertedId, changes: res.rowCount || 0 };
  }

  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
};

module.exports = {
  db,
  pool,
  dbMode,
  query,
  get,
  run
};
