const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

// Parse .env file
const envPath = path.join(__dirname, '..', '.env');
if (!fs.existsSync(envPath)) {
  console.error('.env file not found at:', envPath);
  process.exit(1);
}

const envContent = fs.readFileSync(envPath, 'utf8');
const env = {};
envContent.split(/\r?\n/).forEach(line => {
  const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
  if (match) {
    let value = match[2] || '';
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1);
    env[match[1]] = value;
  }
});

const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL || env.NEXT_SUPABASE_URL;
const supabaseServiceKey = env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Supabase URL or Service Role Key missing in .env!');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function confirmUsers() {
  console.log('Connecting to Supabase:', supabaseUrl);
  console.log('Fetching users list...');
  
  const { data, error } = await supabase.auth.admin.listUsers();
  
  if (error) {
    console.error('Error fetching users:', error.message);
    return;
  }
  
  const users = data.users || [];
  console.log(`Found ${users.length} users. Checking for unconfirmed emails...`);
  
  let confirmedCount = 0;
  for (const user of users) {
    if (!user.email_confirmed_at) {
      console.log(`Confirming email for user: ${user.email} (ID: ${user.id})`);
      const { error: updateError } = await supabase.auth.admin.updateUserById(
        user.id,
        { email_confirm: true }
      );
      
      if (updateError) {
        console.error(`Failed to confirm ${user.email}:`, updateError.message);
      } else {
        console.log(`Successfully confirmed ${user.email}!`);
        confirmedCount++;
      }
    }
  }
  
  console.log(`\nDone! Successfully confirmed ${confirmedCount} unconfirmed user(s).`);
}

confirmUsers();
