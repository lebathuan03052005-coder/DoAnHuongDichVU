import crypto from 'node:crypto';

/** Id ngắn, không trùng: `i-3f9a1c02`, `t-9b1d44e7`, `pr-1a2b3c4d`. */
export const newId = (prefix) => `${prefix}-${crypto.randomBytes(4).toString('hex')}`;

/** Mã chứng từ có tiền tố + ngày, VD: `PN-20261202-4F7A`. */
export const newDocumentCode = (prefix) => {
  const now = new Date();
  const day = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('');
  return `${prefix}-${day}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
};
