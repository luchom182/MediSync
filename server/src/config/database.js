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

  const pgSslCa = (process.env.PG_SSL_CA || '').trim();
  let sslConfig = false;
  if (!isLocalPg) {
    if (pgSslCa) {
      sslConfig = {
        rejectUnauthorized: true,
        ca: pgSslCa.replace(/\\n/g, '\n')
      };
    } else if (process.env.PG_SSL_REJECT_UNAUTHORIZED === 'true') {
      sslConfig = { rejectUnauthorized: true };
    } else {
      if (process.env.NODE_ENV === 'production') {
        console.warn('[DB TLS WARNING]: PG_SSL_CA no está configurada; usando SSL sin verificación estricta de CA para compatibilidad con pooler.');
      }
      sslConfig = { rejectUnauthorized: false };
    }
  }

  pool = new Pool({
    connectionString: DATABASE_URL,
    ssl: sslConfig,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
    query_timeout: 15000,
    statement_timeout: 15000
  });

  pool.on('error', (err) => {
    console.error('[POSTGRES POOL ERROR]:', err.message);
  });
} else {
  const sqlite3 = require('sqlite3');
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
        token_version INTEGER NOT NULL DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    db.run('ALTER TABLE users ADD COLUMN google_id TEXT;', () => {});
    db.run('ALTER TABLE users ADD COLUMN avatar_url TEXT;', () => {});
    db.run('ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1;', () => {});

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
        tipo TEXT NOT NULL DEFAULT 'Consulta',
        titulo TEXT NOT NULL,
        especialidad TEXT NOT NULL,
        doctor TEXT NOT NULL DEFAULT '',
        fecha TEXT NOT NULL DEFAULT '',
        hora TEXT NOT NULL DEFAULT '',
        lugar TEXT NOT NULL DEFAULT '',
        estado TEXT CHECK(estado IN ('Por agendar', 'Pendiente', 'Completada', 'Cancelada')) DEFAULT 'Pendiente',
        notas TEXT DEFAULT '',
        google_calendar_event_id TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (familiar_id) REFERENCES familiares(id) ON DELETE SET NULL
      );
    `);

    db.run('ALTER TABLE citas ADD COLUMN familiar_id INTEGER;', () => {});
    db.run("ALTER TABLE citas ADD COLUMN tipo TEXT NOT NULL DEFAULT 'Consulta';", () => {});
    db.run('ALTER TABLE citas ADD COLUMN google_calendar_event_id TEXT;', () => {});

    // Si la tabla SQLite local fue creada con el CHECK anterior sin 'Por agendar', recrearla preservando filas
    db.get("SELECT sql FROM sqlite_master WHERE type='table' AND name='citas'", (err, row) => {
      if (!err && row && row.sql && !row.sql.includes('Por agendar')) {
        db.serialize(() => {
          db.run('PRAGMA foreign_keys = OFF;');
          db.run('PRAGMA legacy_alter_table = ON;');
          db.run('ALTER TABLE citas RENAME TO citas_old;');
          db.run(`
            CREATE TABLE citas (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              user_id INTEGER NOT NULL,
              familiar_id INTEGER,
              tipo TEXT NOT NULL DEFAULT 'Consulta',
              titulo TEXT NOT NULL,
              especialidad TEXT NOT NULL,
              doctor TEXT NOT NULL DEFAULT '',
              fecha TEXT NOT NULL DEFAULT '',
              hora TEXT NOT NULL DEFAULT '',
              lugar TEXT NOT NULL DEFAULT '',
              estado TEXT CHECK(estado IN ('Por agendar', 'Pendiente', 'Completada', 'Cancelada')) DEFAULT 'Pendiente',
              notas TEXT DEFAULT '',
              google_calendar_event_id TEXT,
              created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
              FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
              FOREIGN KEY (familiar_id) REFERENCES familiares(id) ON DELETE SET NULL
            );
          `);
          db.run(`
            INSERT INTO citas (id, user_id, familiar_id, tipo, titulo, especialidad, doctor, fecha, hora, lugar, estado, notas, google_calendar_event_id, created_at)
            SELECT id, user_id, familiar_id, COALESCE(tipo, 'Consulta'), titulo, especialidad, COALESCE(doctor, ''), COALESCE(fecha, ''), COALESCE(hora, ''), COALESCE(lugar, ''), estado, COALESCE(notas, ''), google_calendar_event_id, created_at
            FROM citas_old;
          `);
          db.run('DROP TABLE citas_old;');
          db.run('PRAGMA legacy_alter_table = OFF;');
          db.run('PRAGMA foreign_keys = ON;');
        });
      }
    });

    // Reparar referencia de documentos si quedó apuntando a citas_old tras una migración previa
    db.get("SELECT sql FROM sqlite_master WHERE type='table' AND name='documentos'", (err, row) => {
      if (!err && row && row.sql && row.sql.includes('citas_old')) {
        db.serialize(() => {
          db.run('PRAGMA foreign_keys = OFF;');
          db.run('PRAGMA legacy_alter_table = ON;');
          db.run('ALTER TABLE documentos RENAME TO documentos_old;');
          db.run(`
            CREATE TABLE documentos (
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
          db.run(`
            INSERT INTO documentos (id, cita_id, nombre, categoria, completado, file_path, file_name, file_mime, file_size, created_at)
            SELECT id, cita_id, nombre, categoria, completado, file_path, file_name, file_mime, file_size, created_at
            FROM documentos_old;
          `);
          db.run('DROP TABLE documentos_old;');
          db.run('PRAGMA legacy_alter_table = OFF;');
          db.run('PRAGMA foreign_keys = ON;');
        });
      }
    });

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

    // Índices equivalentes a PostgreSQL para SQLite local/test
    db.run('CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_uidx ON users (LOWER(email));', () => {});
    db.run('CREATE UNIQUE INDEX IF NOT EXISTS users_google_id_uidx ON users (google_id) WHERE google_id IS NOT NULL;', () => {});
    db.run('CREATE INDEX IF NOT EXISTS familiares_user_id_idx ON familiares (user_id);', () => {});
    db.run('CREATE INDEX IF NOT EXISTS citas_user_id_fecha_idx ON citas (user_id, fecha, hora);', () => {});
    db.run('CREATE INDEX IF NOT EXISTS citas_familiar_id_idx ON citas (familiar_id);', () => {});
    db.run('CREATE INDEX IF NOT EXISTS citas_user_familiar_idx ON citas (user_id, familiar_id);', () => {});
    db.run('CREATE INDEX IF NOT EXISTS citas_user_estado_idx ON citas (user_id, estado);', () => {});
    db.run('CREATE INDEX IF NOT EXISTS documentos_cita_id_idx ON documentos (cita_id);', () => {});
    db.run('CREATE INDEX IF NOT EXISTS documentos_vault_files_idx ON documentos (cita_id, created_at DESC, id DESC) WHERE file_path IS NOT NULL;', () => {});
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
