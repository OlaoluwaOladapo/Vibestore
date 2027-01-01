// Expo config wrapper around app.json.
//
// The monorepo keeps one shared .env at the repository root. Expo CLI only
// loads .env files from the app directory (apps/mobile), so we read the root
// file here and expose the two mobile-safe values both as EXPO_PUBLIC_* env
// vars (inlined by Metro) and as expo.extra (read by src/lib/config.ts).
// Values already set in the shell take precedence.
const fs = require('node:fs');
const path = require('node:path');

function loadRootExpoEnv() {
  const envPath = path.resolve(__dirname, '..', '..', '.env');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    if (!key.startsWith('EXPO_PUBLIC_') || key in process.env) continue;
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

loadRootExpoEnv();

// eslint-disable-next-line @typescript-eslint/no-require-imports
const appJson = require('./app.json');

module.exports = () => {
  const expo = appJson.expo;
  const extra = expo.extra ?? {};
  const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? extra.apiUrl ?? 'http://localhost:4000/api';
  const webUrl = process.env.EXPO_PUBLIC_WEB_URL ?? extra.webUrl ?? 'http://localhost:3000';

  if (!process.env.EXPO_PUBLIC_API_URL) process.env.EXPO_PUBLIC_API_URL = apiUrl;
  if (!process.env.EXPO_PUBLIC_WEB_URL) process.env.EXPO_PUBLIC_WEB_URL = webUrl;

  return {
    ...expo,
    extra: {
      ...extra,
      apiUrl,
      webUrl,
    },
  };
};
