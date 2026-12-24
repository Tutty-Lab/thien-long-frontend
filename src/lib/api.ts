import { rateLimitMessage } from './feedback';
import { apiUrl } from './tenant';

export class ApiFailure extends Error {
  constructor(message: string, readonly status: number, readonly reason = '') {
    super(message);
  }
}

/** Calls an action of the current shop. A failure carries a message the owner can read. */
export async function api<T = unknown>(action: string, method = 'GET', body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(apiUrl(action), {
      method,
      ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new ApiFailure('Không kết nối được máy chủ. Vui lòng thử lại.', 0);
  }
  const data = await response.json().catch(() => null);
  if (response.ok) return data as T;
  const { status } = response;
  // Messages meant for the owner are Vietnamese; the plain English ones are for scripts and logs.
  const said = /[^\x00-\x7f]/.test(data?.error ?? '') ? (data.error as string) : '';
  const message =
    status === 429 ? rateLimitMessage(response)
    : status === 401 ? 'Phiên đăng nhập hết hạn'
    : status >= 500 ? 'Máy chủ đang gặp lỗi. Vui lòng thử lại.'
    : said ? said
    : method === 'GET' ? 'Không thể tải dữ liệu'
    : status === 409 ? 'Dữ liệu này đã tồn tại hoặc vừa được đổi ở nơi khác.'
    : 'Chưa lưu được. Kiểm tra lại thông tin vừa nhập.';
  throw new ApiFailure(message, status, data?.reason);
}
