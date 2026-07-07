const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

// Manually parse .env
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split('\n').forEach(line => {
    const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
    if (match) {
      const key = match[1];
      let value = match[2] || '';
      if (value.startsWith('"') && value.endsWith('"')) value = value.substring(1, value.length - 1);
      process.env[key] = value.trim();
    }
  });
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  try {
    console.log("Adding fee_breakout column to fees table...");
    await pool.query("ALTER TABLE public.fees ADD COLUMN IF NOT EXISTS fee_breakout JSONB;");
    console.log("Success! fee_breakout column added.");
    
    console.log("Refreshing Supabase schema cache (Reloading PostgREST)...");
    await pool.query("NOTIFY pgrst, 'reload schema';");
    console.log("Schema cache refresh requested.");
  } catch (err) {
    console.error("Error executing query:", err);
  } finally {
    await pool.end();
  }
}

run();
