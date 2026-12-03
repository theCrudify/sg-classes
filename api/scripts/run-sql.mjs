// Runs one SQL file against DATABASE_URL (from api/.env or the shell). Used by seed:demo,
// so seeding needs Node only, not psql. Point DATABASE_URL at the session pooler (5432).
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import pg from 'pg';

const file = process.argv[2];
if (!file || !process.env.DATABASE_URL) {
  console.error('usage: DATABASE_URL=... node scripts/run-sql.mjs <file.sql>');
  process.exit(1);
}
const url = process.env.DATABASE_URL;
const client = new pg.Client({
  connectionString: url,
  ssl: /localhost|127\.0\.0\.1/.test(url) ? undefined : { rejectUnauthorized: false },
});
client.on('notice', (n) => console.log(`notice: ${n.message}`));
await client.connect();
try {
  await client.query(readFileSync(file, 'utf8'));
  console.log(`✔ ran ${file}`);
} finally {
  await client.end();
}
