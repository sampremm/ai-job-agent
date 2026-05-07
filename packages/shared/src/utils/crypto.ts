import * as nodeCrypto from 'crypto';

const ALGO   = 'aes-256-cbc';
const IV_LEN = 16;

// ──────────────────────────────────────────────────────────────────────────────
// Validate key at startup — fail loudly with a clear message
// ──────────────────────────────────────────────────────────────────────────────
const rawKey = process.env.ENCRYPTION_KEY || '';
if (rawKey.length < 64) {
  console.error(
    '[Crypto] ENCRYPTION_KEY must be a 64-character hex string (32 bytes). ' +
    'Generate one with: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"'
  );
}

const KEY = Buffer.from(rawKey, 'hex');

function encryptKey(plaintext: string) {
  if (!plaintext) return null;

  // randomBytes provides the initialization vector (IV)
  const iv     = nodeCrypto.randomBytes(IV_LEN);
  const cipher = nodeCrypto.createCipheriv(ALGO, KEY, iv);
  const enc    = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return iv.toString('hex') + ':' + enc.toString('hex');
}

function decryptKey(ciphertext: string) {
  if (!ciphertext) return null;

  try {
    const parts = ciphertext.split(':');
    if (parts.length !== 2) throw new Error('Invalid ciphertext format');

    const iv       = Buffer.from(parts[0], 'hex');
    const encryptedText = Buffer.from(parts[1], 'hex');
    const decipher = nodeCrypto.createDecipheriv(ALGO, KEY, iv);
    return Buffer.concat([decipher.update(encryptedText), decipher.final()]).toString('utf8');
  } catch (err) {
    return null;
  }
}

export { encryptKey, decryptKey };
