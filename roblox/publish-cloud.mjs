#!/usr/bin/env node
/**
 * Publishes `roblox/PawStreetTower.rbxl` (binary Rojo build, or `.rbxlx` fallback)
 * directly to Roblox using the official Open Cloud Place Publishing API!
 *
 * Reads ROBLOX_API_KEY from environment or gitignored `.env.local` in repo root.
 * Usage: node roblox/publish-cloud.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const BIN_FILE = path.join(__dirname, 'PawStreetTower.rbxl');
const XML_FILE = path.join(__dirname, 'PawStreetTower.rbxlx');

const UNIVERSE_ID = process.env.ROBLOX_UNIVERSE_ID || '10779833011';
const PLACE_ID = process.env.ROBLOX_PLACE_ID || '107766038107105';

function loadApiKey() {
  if (process.env.ROBLOX_API_KEY) return process.env.ROBLOX_API_KEY.trim();
  const envPath = path.join(ROOT_DIR, '.env.local');
  if (fs.existsSync(envPath)) {
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^\s*ROBLOX_API_KEY\s*=\s*(.+?)\s*$/);
      if (m) return m[1].replace(/^['"]|['"]$/g, '').trim();
    }
  }
  return '';
}

const apiKey = loadApiKey();
if (!apiKey) {
  console.error('Missing ROBLOX_API_KEY! Put ROBLOX_API_KEY=<key> in .env.local or environment.');
  process.exit(1);
}

const useBinary = fs.existsSync(BIN_FILE);
const placeFile = useBinary ? BIN_FILE : XML_FILE;
const contentType = useBinary ? 'application/octet-stream' : 'application/xml';

if (!fs.existsSync(placeFile)) {
  console.error(`Missing ${placeFile}. Run: rojo build roblox/default.project.json -o roblox/PawStreetTower.rbxl`);
  process.exit(1);
}

const payload = fs.readFileSync(placeFile);
const url = `https://apis.roblox.com/universes/v1/${UNIVERSE_ID}/places/${PLACE_ID}/versions?versionType=Published`;

console.log(
  `Uploading ${(payload.length / 1024).toFixed(1)} KB (${path.basename(placeFile)}, ${contentType}) to Universe ${UNIVERSE_ID} / Place ${PLACE_ID}...`
);

const res = await fetch(url, {
  method: 'POST',
  headers: {
    'x-api-key': apiKey,
    'Content-Type': contentType,
    'Content-Length': String(payload.length),
  },
  body: payload,
});

const text = await res.text();
if (!res.ok) {
  console.error(`Publish failed (HTTP ${res.status}):`, text);
  process.exit(1);
}

console.log('Published successfully!', text);
