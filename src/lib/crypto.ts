import { gcm } from '@noble/ciphers/aes.js';
import { bytesToUtf8, utf8ToBytes } from '@noble/ciphers/utils.js';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// Cifrado del texto en JavaScript (AES-256-GCM, @noble/ciphers).
// La clave vive en el llavero del sistema (Keychain en iOS) mediante expo-secure-store.
const KEY_NAME = 'romCompaneroKeyV1';
const PREFIX = 'enc1:';

let keyPromise: Promise<Uint8Array> | null = null;

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function toB64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += B64[a >> 2] + B64[((a & 3) << 4) | (b >> 4)];
    out += i + 1 < bytes.length ? B64[((b & 15) << 2) | (c >> 6)] : '=';
    out += i + 2 < bytes.length ? B64[c & 63] : '=';
  }
  return out;
}

function fromB64(text: string): Uint8Array {
  const clean = text.replace(/=+$/, '');
  const out = new Uint8Array(Math.floor((clean.length * 6) / 8));
  let buffer = 0;
  let bits = 0;
  let j = 0;
  for (const ch of clean) {
    const v = B64.indexOf(ch);
    if (v < 0) throw new Error('Datos cifrados no válidos');
    buffer = (buffer << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[j++] = (buffer >> bits) & 0xff;
    }
  }
  return out;
}

async function readStoredKey(): Promise<string | null> {
  if (Platform.OS === 'web') {
    // Solo para la vista web de revisión: el navegador no tiene Keychain.
    return globalThis.localStorage?.getItem(KEY_NAME) ?? null;
  }
  return SecureStore.getItemAsync(KEY_NAME);
}

async function writeStoredKey(value: string): Promise<void> {
  if (Platform.OS === 'web') {
    globalThis.localStorage?.setItem(KEY_NAME, value);
    return;
  }
  await SecureStore.setItemAsync(KEY_NAME, value, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

async function loadKey(): Promise<Uint8Array> {
  const stored = await readStoredKey();
  if (stored) return fromB64(stored);
  const fresh = await Crypto.getRandomBytesAsync(32);
  await writeStoredKey(toB64(fresh));
  return fresh;
}

function getKey(): Promise<Uint8Array> {
  if (!keyPromise) {
    keyPromise = loadKey().catch((e) => {
      keyPromise = null;
      throw e;
    });
  }
  return keyPromise;
}

export async function encryptText(plain: string): Promise<string> {
  const key = await getKey();
  const nonce = await Crypto.getRandomBytesAsync(12);
  const sealed = gcm(key, nonce).encrypt(utf8ToBytes(plain));
  const joined = new Uint8Array(nonce.length + sealed.length);
  joined.set(nonce, 0);
  joined.set(sealed, nonce.length);
  return PREFIX + toB64(joined);
}

export async function decryptText(value: string): Promise<string> {
  if (!value.startsWith(PREFIX)) return value;
  const key = await getKey();
  const joined = fromB64(value.slice(PREFIX.length));
  const nonce = joined.slice(0, 12);
  const sealed = joined.slice(12);
  return bytesToUtf8(gcm(key, nonce).decrypt(sealed));
}

/** Borra la clave. Lo que quedara cifrado con ella deja de poder leerse. */
export async function destroyKey(): Promise<void> {
  keyPromise = null;
  if (Platform.OS === 'web') {
    globalThis.localStorage?.removeItem(KEY_NAME);
    return;
  }
  await SecureStore.deleteItemAsync(KEY_NAME);
}

export function newId(): string {
  return Crypto.randomUUID();
}
