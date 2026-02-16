#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const envPath = path.resolve(process.cwd(), '.env');
if (!fs.existsSync(envPath)) {
  console.error('.env not found — create .env from .env.example');
  process.exit(1);
}

const content = fs.readFileSync(envPath, 'utf8');
const vars = {};
content.split(/\r?\n/).forEach(line => {
  const m = line.match(/^\s*([^#=]+?)\s*=\s*(.*)\s*$/);
  if (m) vars[m[1].trim()] = m[2].trim().replace(/^"|"$/g, '');
});

const out = `window.SUPABASE_URL = ${JSON.stringify(vars.SUPABASE_URL || '')};\nwindow.SUPABASE_KEY = ${JSON.stringify(vars.SUPABASE_KEY || '')};\n`;
fs.writeFileSync(path.resolve(process.cwd(), 'env.js'), out);
console.log('Wrote env.js (add env.js to .gitignore to keep secrets out of git)');
