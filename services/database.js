const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

pool.on('connect', () => console.log('[DB] Connecté à PostgreSQL'));
pool.on('error', (err) => console.error('[DB] Erreur:', err.message));

module.exports = {
  query: (text, params) => pool.query(text, params),
  pool
};
