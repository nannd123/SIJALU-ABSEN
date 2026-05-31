// test-security.js
// Verification Script for SIJALU ABSEN Security fixes

const fs = require('fs');
const { createClient } = require('@supabase/supabase-js');

function loadEnv() {
  const envPath = '.env.local';
  if (!fs.existsSync(envPath)) {
    console.error('File .env.local not found!');
    process.exit(1);
  }
  
  const content = fs.readFileSync(envPath, 'utf8');
  const env = {};
  content.split('\n').forEach(line => {
    const parts = line.split('=');
    if (parts.length >= 2) {
      const key = parts[0].trim();
      const val = parts.slice(1).join('=').trim();
      env[key] = val;
    }
  });
  return env;
}

async function runSecurityTests() {
  const env = loadEnv();
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const apiEndpoint = 'http://localhost:3000/api/notifications';

  console.log('--- TESTING API ROUTE SECURITY & AUTHORIZATION ---');

  // Test 1: Fetch without token
  try {
    const res = await fetch(apiEndpoint);
    console.log(`\nTest 1 (No token): Status = ${res.status} (Expected: 401)`);
    const data = await res.json();
    console.log('Response:', data);
  } catch (err) {
    console.log('\n❌ Test 1 failed:', err.message);
    console.log('Note: Make sure the Next.js dev server is running on http://localhost:3000');
    return;
  }

  // Test 2: Fetch with invalid token
  try {
    const res = await fetch(apiEndpoint, {
      headers: {
        Authorization: 'Bearer invalid_token_xyz'
      }
    });
    console.log(`\nTest 2 (Invalid token): Status = ${res.status} (Expected: 401)`);
    const data = await res.json();
    console.log('Response:', data);
  } catch (err) {
    console.log('\n❌ Test 2 failed:', err.message);
  }

  // Set up Supabase client
  const supabase = createClient(url, key);

  // Test 3: Fetch as Lecturer (Dosen) - Should fail role-based authorization
  try {
    const { data: authDosen, error: dosenErr } = await supabase.auth.signInWithPassword({
      email: 'dosen@sijalu.ac.id',
      password: 'password123'
    });

    if (dosenErr) {
      console.error('\n❌ Failed to log in as dosen:', dosenErr.message);
    } else {
      const res = await fetch(apiEndpoint, {
        headers: {
          Authorization: `Bearer ${authDosen.session.access_token}`
        }
      });
      console.log(`\nTest 3 (As Dosen): Status = ${res.status} (Expected: 403)`);
      const data = await res.json();
      console.log('Response:', data);
    }
  } catch (err) {
    console.log('\n❌ Test 3 failed:', err.message);
  }

  // Test 4: Fetch as Student (Mahasiswa) - Should pass auth & authorization
  try {
    const { data: authMhs, error: mhsErr } = await supabase.auth.signInWithPassword({
      email: 'mahasiswa@sijalu.ac.id',
      password: 'password123'
    });

    if (mhsErr) {
      console.error('\n❌ Failed to log in as mahasiswa:', mhsErr.message);
    } else {
      const res = await fetch(apiEndpoint, {
        headers: {
          Authorization: `Bearer ${authMhs.session.access_token}`
        }
      });
      console.log(`\nTest 4 (As Mahasiswa): Status = ${res.status} (Expected: 200)`);
      const data = await res.json();
      console.log('Response:', JSON.stringify(data, null, 2));
    }
  } catch (err) {
    console.log('\n❌ Test 4 failed:', err.message);
  }
}

runSecurityTests();
