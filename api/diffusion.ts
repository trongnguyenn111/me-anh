/**
 * VÒNG 38 (BẢN NHÁP — CHƯA ÁP VÀO SOURCE THẬT, CHƯA TEST BẰNG KEY THẬT).
 *
 * Proxy diffusion server cho AI Portrait / HD Enhance — backend Pollinations
 * (thay Hugging Face, xem research.md cùng thư mục).
 *
 * Route gọi POST https://gen.pollinations.ai/v1/images/edits (OpenAI-compatible)
 * với model black-forest-labs/flux.1-kontext-pro.
 *
 * CÂU HỎI CỐT LÕI ĐÃ CÓ ĐÁP ÁN (docs chính thức Pollinations, đọc live
 * 08/12/2026 — xem research.md §2): endpoint có xác thực NHẬN ĐƯỢC ảnh
 * base64/data URL trực tiếp từ client mà KHÔNG cần URL công khai, bằng
 * multipart/form-data: field `image` là file upload (bytes giải mã từ
 * base64 client gửi lên). Docs ghi rõ "Accepts JSON with image URLs or
 * multipart/form-data with file uploads" và ví dụ curl `-F "image=@./photo.png"`.
 * Vì vậy route này KHÔNG cần upload ảnh lên đâu trước, KHÔNG bị chặn kiến trúc.
 * (Dạng JSON của /v1/images/edits chỉ nhận image URL hoặc mảng {image_url} —
 * docs không khẳng định data URI được chấp nhận ở đó — nên route dùng
 * multipart, là dạng đã được docs khẳng định.)
 *
 * Auth: Authorization: Bearer <POLLINATIONS_API_KEY> (key sk_*, đọc từ env
 * lúc chạy; thiếu key -> 500 như bản V37). Key là Secret write-only trên
 * Vercel — KHÔNG bao giờ log key/header, KHÔNG ghi vào file.
 *
 * Response thành công của upstream là JSON:
 *   {created, data: [{b64_json, media_type, url?}], usage: {...}}
 * (response_format=b64_json, mặc định). Route trả lại cho client đúng contract
 * cũ: {image: data URL, model, width, height, ms}.
 *
 * Lỗi upstream KHÔNG nuốt thành 502 chung chung: route trả 502 kèm
 * `upstreamStatus` (HTTP status hoặc 'timeout'/'network'), `upstreamError`
 * (đầu error body / error.message, tối đa 300 ký tự) và `ms`, đồng thời ghi
 * log server-side để lần test sau đo được chính xác upstream trả gì.
 * Timeout 45s để fail nhanh trước khi platform kill function ở maxDuration 60s.
 *
 * Giá live (GET /image/models, 08/12/2026): flux.1-kontext-pro =
 * 0,03 Pollen/ảnh (1 Pollen = $1), paid_only=false (dùng được Quest balance).
 * Số dư quan sát $0,25 -> đủ ~8 ảnh Kontext Pro. Xem research.md §5.
 *
 * LƯU Ý KIỂM CHỨNG LIVE: vercel.json đang rewrite /api/:path* -> PocketBase.
 * Function trong api/ được Vercel ưu tiên trước rewrite, nhưng phải kiểm
 * chứng live sau deploy rằng POST /api/diffusion thật sự tới function này
 * chứ không bị rewrite sang PocketBase.
 */

export const maxDuration = 60;

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '2mb',
    },
  },
};

const MODEL = 'black-forest-labs/flux.1-kontext-pro';
const UPSTREAM_URL = 'https://gen.pollinations.ai/v1/images/edits';
const FETCH_TIMEOUT_MS = 45_000;
const DEFAULT_SIZE = '512x512';

/** Kiểu tối thiểu cho req/res của Vercel — tránh phụ thuộc thêm package. */
interface DiffusionRequest {
  method?: string;
  body?: unknown;
}

interface DiffusionResponse {
  status(code: number): DiffusionResponse;
  json(payload: unknown): void;
}

const DATA_URL_RE =
  /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const SIZE_RE = /^\d{1,4}x\d{1,4}$/;

function send(res: DiffusionResponse, code: number, message: string) {
  res.status(code).json({ message });
}

export default async function handler(
  req: DiffusionRequest,
  res: DiffusionResponse,
): Promise<void> {
  if (req.method !== 'POST') {
    send(res, 405, 'Phương thức không hỗ trợ.');
    return;
  }

  let body: unknown = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      send(res, 400, 'Dữ liệu gửi lên không hợp lệ.');
      return;
    }
  }
  if (!body || typeof body !== 'object') {
    send(res, 400, 'Dữ liệu gửi lên không hợp lệ.');
    return;
  }

  const { image, prompt, size } = body as {
    image?: unknown;
    prompt?: unknown;
    size?: unknown;
  };

  if (typeof image !== 'string' || !DATA_URL_RE.test(image)) {
    send(res, 400, 'Ảnh gửi lên không hợp lệ.');
    return;
  }
  if (
    typeof prompt !== 'string' ||
    prompt.trim().length < 1 ||
    prompt.length > 2000
  ) {
    send(res, 400, 'Mô tả (prompt) phải từ 1 đến 2000 ký tự.');
    return;
  }
  const sizeStr =
    typeof size === 'string' && SIZE_RE.test(size) ? size : DEFAULT_SIZE;

  const apiKey = process.env.POLLINATIONS_API_KEY;
  if (!apiKey) {
    console.error('[diffusion] missing POLLINATIONS_API_KEY');
    send(res, 500, 'Dịch vụ AI chưa sẵn sàng, thử lại sau.');
    return;
  }

  const match = /^data:(image\/[a-z]+);base64,(.*)$/s.exec(image);
  if (!match) {
    send(res, 400, 'Ảnh gửi lên không hợp lệ.');
    return;
  }
  const mime = match[1];
  const rawBase64 = match[2];
  const imageBytes = Buffer.from(rawBase64, 'base64');
  const [w, h] = sizeStr.split('x').map(Number);

  // Multipart: ảnh gửi dạng file bytes (giải mã từ base64 client gửi lên).
  // Đây là dạng đã được docs Pollinations khẳng định — không cần URL công khai.
  const form = new FormData();
  const ext =
    mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  form.append('image', new Blob([imageBytes], { type: mime }), `input.${ext}`);
  form.append('prompt', prompt);
  form.append('model', MODEL);
  form.append('size', sizeStr);
  form.append('response_format', 'b64_json');

  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  console.log(
    `[diffusion] start model=${MODEL} size=${sizeStr} promptLen=${prompt.length} imageBytes=${imageBytes.length}`,
  );

  try {
    const upstream = await fetch(UPSTREAM_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: form,
      signal: controller.signal,
    });

    const contentType = upstream.headers.get('content-type') || '';
    const elapsed = Date.now() - started;

    if (!upstream.ok) {
      console.error(
        `[diffusion] upstreamError status=${upstream.status} contentType=${contentType} ms=${elapsed}`,
      );
      // Error envelope của Pollinations là JSON {error:{code,message}}; đọc
      // dạng text rồi cắt ≤300 ký tự. Body nhị phân thì không đọc ra log.
      const isTextBody =
        contentType.startsWith('text/') ||
        contentType.includes('json') ||
        contentType === '';
      let errorBody = '';
      try {
        const raw = isTextBody
          ? await upstream.text()
          : `(non-text error body, content-type: ${contentType})`;
        try {
          const parsed = JSON.parse(raw) as {
            error?: { code?: unknown; message?: unknown };
          };
          const code =
            parsed.error && typeof parsed.error.code === 'string'
              ? parsed.error.code
              : '';
          const msg =
            parsed.error && typeof parsed.error.message === 'string'
              ? parsed.error.message
              : '';
          errorBody = ((code ? `${code}: ` : '') + msg || raw).slice(0, 300);
        } catch {
          errorBody = raw.slice(0, 300);
        }
      } catch {
        errorBody = '(không đọc được body)';
      }
      console.error(`[diffusion] upstreamErrorBody=${errorBody}`);
      res.status(502).json({
        message: 'Dịch vụ AI tạm thời không trả lời, thử lại sau.',
        upstreamStatus: upstream.status,
        upstreamError: errorBody,
        ms: elapsed,
      });
      return;
    }

    console.log(
      `[diffusion] upstreamOk status=${upstream.status} contentType=${contentType} ms=${elapsed}`,
    );

    // Thành công: JSON {data: [{b64_json, media_type}], usage: {...}}.
    let payload: unknown;
    try {
      payload = await upstream.json();
    } catch {
      res.status(502).json({
        message: 'Dịch vụ AI tạm thời không trả lời, thử lại sau.',
        upstreamStatus: upstream.status,
        upstreamError: '(upstream trả về không phải JSON)',
        ms: Date.now() - started,
      });
      return;
    }

    const data = (payload as { data?: unknown }).data;
    const first = Array.isArray(data) ? data[0] : undefined;
    const b64 =
      first && typeof first === 'object'
        ? (first as { b64_json?: unknown }).b64_json
        : undefined;
    const mediaType =
      first && typeof first === 'object'
        ? (first as { media_type?: unknown }).media_type
        : undefined;

    if (typeof b64 !== 'string' || b64.length === 0) {
      console.error(`[diffusion] upstreamNoImage ms=${Date.now() - started}`);
      res.status(502).json({
        message: 'Dịch vụ AI tạm thời không trả lời, thử lại sau.',
        upstreamStatus: upstream.status,
        upstreamError: '(upstream 200 nhưng không có ảnh b64_json)',
        ms: Date.now() - started,
      });
      return;
    }

    const outMime =
      typeof mediaType === 'string' && mediaType.startsWith('image/')
        ? mediaType
        : 'image/jpeg';
    const totalMs = Date.now() - started;
    const outBytes = Math.ceil((b64.length * 3) / 4);

    console.log(
      `[diffusion] success imageBytes=${outBytes} mediaType=${outMime} ms=${totalMs}`,
    );

    res.status(200).json({
      image: `data:${outMime};base64,${b64}`,
      model: MODEL,
      width: w,
      height: h,
      ms: totalMs,
    });
  } catch (err: unknown) {
    const elapsed = Date.now() - started;
    if (err instanceof Error && err.name === 'AbortError') {
      console.error(`[diffusion] timeout ms=${elapsed}`);
      res.status(502).json({
        message: 'Dịch vụ AI tạm thời không trả lời, thử lại sau.',
        upstreamStatus: 'timeout',
        upstreamError: `upstream timeout after ${FETCH_TIMEOUT_MS}ms`,
        ms: elapsed,
      });
    } else {
      console.error(
        `[diffusion] networkError name=${err instanceof Error ? err.name : 'unknown'} ms=${elapsed}`,
      );
      res.status(502).json({
        message: 'Dịch vụ AI tạm thời không trả lời, thử lại sau.',
        upstreamStatus: 'network',
        upstreamError: err instanceof Error ? err.message.slice(0, 300) : '',
        ms: elapsed,
      });
    }
  } finally {
    clearTimeout(timer);
  }
}
