const pad = (value: number) => (value < 10 ? `0${value}` : `${value}`);

/** Số tiền đầy đủ: 12580000 -> "12.580.000đ" */
export const formatCurrency = (value: number): string =>
  `${Math.round(value).toLocaleString('vi-VN')}đ`;

/** Số tiền rút gọn cho nhãn nhỏ: 12580000 -> "12,6 tr" */
export const formatCompactCurrency = (value: number): string => {
  if (Math.abs(value) >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(1).replace('.', ',')} tỷ`;
  }
  if (Math.abs(value) >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace('.', ',')} tr`;
  }
  if (Math.abs(value) >= 1_000) {
    return `${Math.round(value / 1_000)}k`;
  }
  return `${Math.round(value)}đ`;
};

export const toDate = (value: string | Date): Date | null => {
  const date = typeof value === 'string' ? new Date(value) : value;
  return Number.isNaN(date.getTime()) ? null : date;
};

/** "10:42" */
export const formatTime = (value: string | Date): string => {
  const date = toDate(value);
  if (!date) return '--:--';
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/** "28/11/2026" */
export const formatDate = (value: string | Date): string => {
  const date = toDate(value);
  if (!date) return '--/--/----';
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
};

/** "28/11" */
export const formatShortDate = (value: string | Date): string => {
  const date = toDate(value);
  if (!date) return '--/--';
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`;
};

/** "28/11/2026 · 10:42" */
export const formatDateTime = (value: string | Date): string => {
  const date = toDate(value);
  if (!date) return '--';
  return `${formatDate(date)} · ${formatTime(date)}`;
};

const isSameDay = (date: Date, target: Date): boolean =>
  date.getFullYear() === target.getFullYear() &&
  date.getMonth() === target.getMonth() &&
  date.getDate() === target.getDate();

export const isToday = (value: string | Date): boolean => {
  const date = toDate(value);
  return date ? isSameDay(date, new Date()) : false;
};

/** Trong 7 ngày gần nhất (tính cả hôm nay) */
export const isWithinLastDays = (value: string | Date, days: number): boolean => {
  const date = toDate(value);
  if (!date) return false;
  const diff = Date.now() - date.getTime();
  return diff >= 0 && diff <= days * 24 * 60 * 60 * 1000;
};

export const isInCurrentMonth = (value: string | Date): boolean => {
  const date = toDate(value);
  if (!date) return false;
  const now = new Date();
  return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
};

export const isInCurrentYear = (value: string | Date): boolean => {
  const date = toDate(value);
  return date ? date.getFullYear() === new Date().getFullYear() : false;
};

/** Thu ngân được tính là đang trong ca khi hoạt động POS trong 30 phút gần nhất */
export const POS_ACTIVE_WINDOW_MS = 30 * 60 * 1000;

export const lastActiveMs = (lastActivePOSAt?: string): number | null => {
  if (!lastActivePOSAt) return null;
  const date = toDate(lastActivePOSAt);
  if (!date) return null;
  const diff = Date.now() - date.getTime();
  return diff < 0 ? 0 : diff;
};

export const isActiveInShift = (lastActivePOSAt?: string): boolean => {
  const diff = lastActiveMs(lastActivePOSAt);
  return diff !== null && diff <= POS_ACTIVE_WINDOW_MS;
};

export const formatRelativeActivity = (lastActivePOSAt?: string): string => {
  const diff = lastActiveMs(lastActivePOSAt);
  if (diff === null) return 'Chưa đăng nhập POS';

  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Vừa hoạt động';
  if (minutes < 60) return `${minutes} phút trước`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;

  return formatShortDate(lastActivePOSAt as string);
};
