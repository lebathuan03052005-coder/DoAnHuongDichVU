/**
 * Ứng dụng HTTP: ghép router + xác thực + envelope JSON.
 * Không framework ngoài — chỉ node:http, đủ cho quy mô app này.
 */
import { config } from './config.mjs';
import { getDatabase } from './db/connection.mjs';
import { buildRouter, ENDPOINTS } from './routes/index.mjs';
import { corsHeaders, sendError, sendSuccess } from './http/respond.mjs';
import { authenticate, assertRequestPermission } from './middleware/auth.mjs';
import { AppError } from './utils/errors.mjs';
import { countProducts } from './repositories/catalog.repository.mjs';

const startedAt = Date.now();
const loginFailures = new Map();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 5;

export const createApp = () => {
  const db = getDatabase();
  const router = buildRouter();

  return async (req, res) => {
    const origin = req.headers.origin ?? '';
    const method = req.method ?? 'GET';

    if (method === 'OPTIONS') {
      res.writeHead(204, corsHeaders(origin));
      res.end();
      return;
    }

    try {
      let url;
      try {
        url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
      } catch {
        throw new AppError(400, 'VALIDATION_ERROR', 'Đường dẫn không hợp lệ.');
      }
      const { pathname } = url;

      // GET / hoặc GET /api → thông tin backend, không cần đăng nhập.
      if ((pathname === '/' || pathname === '/api') && method === 'GET') {
        sendSuccess(
          res,
          {
            data: {
              name: 'Store Manager Backend',
              version: '1.0.0',
              database: config.databaseLabel,
              endpoints: ENDPOINTS,
            },
          },
          origin
        );
        return;
      }

      // Health check cho monitoring / kiểm tra nhanh khi chạy.
      if (pathname === '/api/health' && method === 'GET') {
        sendSuccess(
          res,
          {
            data: {
              status: 'ok',
              database: 'connected',
              products: await countProducts(db),
              uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
            },
          },
          origin
        );
        return;
      }

      const { route, params, methodNotAllowed, badRequest } = router.match(method, pathname);
      if (badRequest) throw new AppError(400, 'VALIDATION_ERROR', 'Đường dẫn chứa mã hoá không hợp lệ.');
      if (!route) {
        throw methodNotAllowed
          ? new AppError(405, 'METHOD_NOT_ALLOWED', 'Method không hợp lệ.')
          : new AppError(404, 'NOT_FOUND', 'Không tìm thấy endpoint.');
      }

      const auth = route.public ? null : await authenticate(db, req);
      if (auth) await assertRequestPermission(db, auth, route);
      const query = Object.fromEntries(url.searchParams.entries());
      const loginKey = pathname === '/api/auth/login' ? (req.socket?.remoteAddress ?? 'unknown') : null;
      if (loginKey) {
        const attempt = loginFailures.get(loginKey);
        if (attempt && attempt.expiresAt > Date.now() && attempt.count >= LOGIN_MAX_FAILURES) {
          throw new AppError(429, 'LOGIN_RATE_LIMITED', 'Quá nhiều lần đăng nhập thất bại. Vui lòng thử lại sau 15 phút.');
        }
      }
      let result;
      try {
        result = await route.handler({ db, req, url, query, params, auth });
        if (loginKey) loginFailures.delete(loginKey);
      } catch (error) {
        if (loginKey && error?.code === 'INVALID_CREDENTIALS') {
          const previous = loginFailures.get(loginKey);
          const now = Date.now();
          for (const [key, entry] of loginFailures) {
            if (entry.expiresAt <= now) loginFailures.delete(key);
          }
          loginFailures.set(loginKey, {
            count: previous && previous.expiresAt > now ? previous.count + 1 : 1,
            expiresAt: previous && previous.expiresAt > now ? previous.expiresAt : now + LOGIN_WINDOW_MS,
          });
        }
        throw error;
      }

      sendSuccess(res, result ?? { data: null }, origin);
    } catch (error) {
      sendError(res, error, origin);
    }
  };
};
