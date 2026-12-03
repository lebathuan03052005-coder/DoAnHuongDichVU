import { requestJson } from './apiClient';
import { SERVICE_URLS, USE_MOCK } from './config';

export interface CleanupRequest {
  id: string;
  notificationCode: string;
  itemCount: number;
  status: string;
  createdAt: string;
  expiresAt: string;
  resolvedAt?: string;
}

export const cleanupService = {
  async getPending(): Promise<CleanupRequest | null> {
    if (USE_MOCK) return null;
    const { data } = await requestJson<CleanupRequest | null>(
      SERVICE_URLS.NOTIFICATIONS,
      '/api/cleanup-requests/pending'
    );
    return data;
  },

  async decline(id: string): Promise<void> {
    if (USE_MOCK) return;
    await requestJson(
      SERVICE_URLS.NOTIFICATIONS,
      `/api/cleanup-requests/${encodeURIComponent(id)}/decline`,
      { method: 'PATCH' }
    );
  },
};
