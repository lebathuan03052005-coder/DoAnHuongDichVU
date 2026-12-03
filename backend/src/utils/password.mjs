/**
 * Băm & kiểm tra mật khẩu bằng scrypt (module có sẵn của Node) — không cần
 * package ngoài. Định dạng lưu trong CSDL: `scrypt$<salt hex>$<hash hex>`.
 * Tài khoản seed dùng chung mật khẩu `123456`, nhưng CSDL chỉ chứa hash.
 */
import crypto from 'node:crypto';

const KEY_LENGTH = 64;
const SALT_BYTES = 16;

export const hashPassword = (password) => {
  const salt = crypto.randomBytes(SALT_BYTES);
  const hash = crypto.scryptSync(String(password), salt, KEY_LENGTH);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
};

export const verifyPassword = (stored, password) => {
  if (typeof stored !== 'string') return false;
  const [scheme, saltHex, hashHex] = stored.split('$');
  if (scheme !== 'scrypt' || !saltHex || !hashHex) return false;

  const expected = Buffer.from(hashHex, 'hex');
  const actual = crypto.scryptSync(String(password), Buffer.from(saltHex, 'hex'), expected.length);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
};
