import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const ACCESS_KEY = 'vibestore_access_token';
const REFRESH_KEY = 'vibestore_refresh_token';

/**
 * Session storage for native clients. Tokens are kept in the OS keychain /
 * keystore via expo-secure-store. On web (used only for preview/bundling) we
 * fall back to localStorage.
 */
let memoryAccess: string | null = null;
let memoryRefresh: string | null = null;
let hydrated = false;

async function readKey(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return globalThis.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function writeKey(key: string, value: string | null): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      if (value === null) globalThis.localStorage?.removeItem(key);
      else globalThis.localStorage?.setItem(key, value);
    } catch {
      // Storage unavailable — memory copy still works for this session.
    }
    return;
  }
  try {
    if (value === null) await SecureStore.deleteItemAsync(key);
    else await SecureStore.setItemAsync(key, value, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  } catch {
    // Keychain unavailable (e.g. simulator quirk) — memory copy still works.
  }
}

async function hydrate() {
  if (hydrated) return;
  hydrated = true;
  memoryAccess = await readKey(ACCESS_KEY);
  memoryRefresh = await readKey(REFRESH_KEY);
}

export const tokenStore = {
  async getAccess(): Promise<string | null> {
    await hydrate();
    return memoryAccess;
  },
  async getRefresh(): Promise<string | null> {
    await hydrate();
    return memoryRefresh;
  },
  async hasSession(): Promise<boolean> {
    await hydrate();
    return Boolean(memoryAccess || memoryRefresh);
  },
  async set(accessToken: string, refreshToken: string): Promise<void> {
    hydrated = true;
    memoryAccess = accessToken;
    memoryRefresh = refreshToken;
    await Promise.all([writeKey(ACCESS_KEY, accessToken), writeKey(REFRESH_KEY, refreshToken)]);
  },
  async clear(): Promise<void> {
    hydrated = true;
    memoryAccess = null;
    memoryRefresh = null;
    await Promise.all([writeKey(ACCESS_KEY, null), writeKey(REFRESH_KEY, null)]);
  },
};
