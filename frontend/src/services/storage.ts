/**
 * Lưu token phiên đăng nhập:
 * - iOS/Android: expo-secure-store (Keychain/Keystore) — mã hoá.
 * - Web: localStorage (SecureStore không chạy trên web) để F5 không mất phiên.
 *
 * Lưu ý: localStorage không mã hoá; chỉ dùng cho bản web nội bộ/demo.
 */
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'storeops.accessToken';
const isWeb = Platform.OS === 'web';

const webStorage = (): Storage | null => {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

export const saveToken = async (token: string): Promise<void> => {
  if (isWeb) {
    webStorage()?.setItem(TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
};

export const readToken = async (): Promise<string | null> => {
  if (isWeb) return webStorage()?.getItem(TOKEN_KEY) ?? null;
  return SecureStore.getItemAsync(TOKEN_KEY);
};

export const clearToken = async (): Promise<void> => {
  if (isWeb) {
    webStorage()?.removeItem(TOKEN_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY);
};
