const cryptoModule = require('crypto');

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

function encryptKey(plaintext) {
  if (!plaintext || typeof plaintext !== 'string') return null;
  if (KEY.length !== 32) throw new Error('ENCRYPTION_KEY is not 32 bytes — cannot encrypt');

  const iv     = cryptoModule.randomBytes(IV_LEN);
  const cipher = cryptoModule.createCipheriv(ALGO, KEY, iv);
  const enc    = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return iv.toString('hex') + ':' + enc.toString('hex');
}

function decryptKey(ciphertext) {
  if (!ciphertext || typeof ciphertext !== 'string') return null;
  if (KEY.length !== 32) throw new Error('ENCRYPTION_KEY is not 32 bytes — cannot decrypt');

  const parts = ciphertext.split(':');
  if (parts.length !== 2) throw new Error('Invalid ciphertext format');

  const iv       = Buffer.from(parts[0], 'hex');
  const enc      = Buffer.from(parts[1], 'hex');
  const decipher = cryptoModule.createDecipheriv(ALGO, KEY, iv);
  return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
}

module.exports = { encryptKey, decryptKey };
export {};
