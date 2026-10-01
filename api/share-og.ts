/**
 * /s/:token 서빙 — 메신저 공유 카드가 **그 책으로** 뜨게 한다.
 *
 * 카카오톡·페이스북 크롤러는 자바스크립트를 실행하지 않는다. 그래서 SPA가 렌더 후
 * `document.title`을 바꿔도 그들에겐 홈페이지 기본 문구만 보였다(2026-08-04 라이브 실측).
 * 이 함수가 껍데기 HTML의 og 태그만 갈아끼워 돌려준다 — 사람에겐 지금과 똑같은 앱이 뜬다.
 *
 * 🔴 **절대 깨지면 안 되는 경로다.** 공유 링크를 받은 사람 전원이 여기를 지난다.
 *    그래서 모든 실패(메타 조회 실패·타임아웃·주입 오류)는 **원본 껍데기 그대로**로 떨어진다 —
 *    최악의 경우가 "오늘과 같은 카드"이지 흰 화면이 아니다.
 *
 * 🔴 조회수를 **세지 않는** meta 전용 엔드포인트를 쓴다(`?meta=1`). 크롤러 방문을 조회로
 *    세면 바이럴 계수(K)가 부풀려지고, K는 지금 광고를 대신하는 유일한 채널이다.
 */
/* ─────────────────────────────────────────────────────────────────────────────
 * og 주입 로직은 **이 파일 안에 있어야 한다** (2026-08-04 프로덕션 500 실사고).
 *
 * 처음엔 `src/lib/shareOgHtml.ts`에서 import했는데, Vercel Node 빌더는 `api/*.ts`를
 * **번들하지 않고 트랜스파일만** 한다 — 상대 import가 배포 패키지에 딸려 오지 않아
 * 런타임에 `ERR_MODULE_NOT_FOUND: /var/task/src/lib/shareOgHtml`로 전 요청이 500이 됐다.
 * ✅ 2026-10-01부터는 **브랜치도 프리뷰를 굽는다**(`ignoreCommand` 제거 — WORKFLOW §8.0-F).
 *    즉 이 부류의 결함은 **머지 전에 프리뷰에서 잡힌다.** 종전엔 브랜치 빌드가 스킵돼
 *    머지 후 프로덕션에서야 터졌다 — 그게 2026-08-04 사고의 조건이었다.
 *
 * ⚠️ 이 파일 밖으로 로직을 다시 빼지 말 것. 테스트는 여기서 직접 import한다.
 * ───────────────────────────────────────────────────────────────────────────── */

export interface ShareOgMeta {
  title?: string | null;
  coverImageUrl?: string | null;
  /** 공유 링크의 정규 주소 — 원본 `og:url`(홈)을 그대로 두면 크롤러가 홈으로 정규화한다. */
  shareUrl?: string | null;
}

/** HTML 속성값으로 안전하게 — 따옴표 하나가 새면 태그가 깨져 카드 전체가 사라진다. */
export function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** `<meta property="og:title" content="...">` 형태의 content만 교체(태그가 없으면 무변경). */
function replaceMeta(html: string, attr: "property" | "name", key: string, value: string): string {
  const re = new RegExp(
    `(<meta\\s+${attr}="${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"\\s+content=")[^"]*(")`,
    "i",
  );
  return re.test(html) ? html.replace(re, `$1${escapeAttr(value)}$2`) : html;
}

/** 표지 비율이 og 기본값(1200×630)과 달라 크롭되는 것을 막는다 — 치수 태그를 걷어낸다. */
function dropImageDimensions(html: string): string {
  return html
    .replace(/\s*<meta\s+property="og:image:width"[^>]*>/gi, "")
    .replace(/\s*<meta\s+property="og:image:height"[^>]*>/gi, "");
}

/**
 * 껍데기 HTML에 이 책의 카드 정보를 주입한다.
 *
 * ⚠️ 실패할 수 없는 함수다 — 어떤 필드가 비어도 그 부분만 건너뛰고 **항상 유효한 HTML**을
 *    돌려준다. 호출부(서버리스 함수)는 이 함수가 던지지 않는다는 전제로 폴백을 짠다.
 */
export function injectShareOg(html: string, meta: ShareOgMeta): string {
  const title = typeof meta.title === "string" ? meta.title.trim() : "";
  const cover = typeof meta.coverImageUrl === "string" ? meta.coverImageUrl.trim() : "";
  const url = typeof meta.shareUrl === "string" ? meta.shareUrl.trim() : "";
  let out = html;

  if (title) {
    const cardTitle = `${title} — Little Tale`;
    // 설명은 제목을 되풀이하지 않는다 — 카드에 같은 문장이 두 줄로 겹쳐 보인다.
    const description = "아이가 직접 만든 동화책이에요. 링크를 열면 처음부터 읽을 수 있어요.";
    out = out.replace(/<title>[^<]*<\/title>/i, `<title>${escapeAttr(cardTitle)}</title>`);
    out = replaceMeta(out, "property", "og:title", cardTitle);
    out = replaceMeta(out, "name", "twitter:title", cardTitle);
    out = replaceMeta(out, "property", "og:description", description);
    out = replaceMeta(out, "name", "twitter:description", description);
    out = replaceMeta(out, "name", "description", description);
  }

  if (cover.startsWith("https://")) {
    out = dropImageDimensions(out);
    out = replaceMeta(out, "property", "og:image", cover);
    out = replaceMeta(out, "name", "twitter:image", cover);
    out = replaceMeta(out, "property", "og:image:alt", title ? `${title} 표지` : "동화책 표지");
  }

  if (url) {
    out = replaceMeta(out, "property", "og:url", url);
    // 공유 카드는 한 권짜리 콘텐츠다 — 사이트 홈(website)이 아니라 article로 알린다.
    out = replaceMeta(out, "property", "og:type", "article");
  }

  return out;
}


/** 크롤러를 오래 기다리게 하지 않는다 — 늦으면 카드가 아예 안 뜬다. */
const META_TIMEOUT_MS = 2500;

function tokenFrom(url: URL): string | null {
  const q = url.searchParams.get("token");
  if (q) return q;
  // 리라이트가 쿼리를 못 실어 준 경우의 안전망 — /s/<token>에서 직접 뽑는다.
  const m = url.pathname.match(/\/s\/([^/?#]+)/);
  return m ? m[1] : null;
}

async function fetchMeta(token: string): Promise<{ title?: string; coverImageUrl?: string } | null> {
  const base = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), META_TIMEOUT_MS);
  try {
    const res = await fetch(
      `${base}/functions/v1/shared-story?meta=1&token=${encodeURIComponent(token)}`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` }, signal: ctrl.signal },
    );
    if (!res.ok) return null;
    const body = (await res.json()) as { data?: Record<string, unknown> } & Record<string, unknown>;
    // successResponse 계약이 바뀌어도(래핑 유무) 양쪽을 받는다.
    const d = (body.data ?? body) as { title?: unknown; coverImageUrl?: unknown };
    return {
      title: typeof d.title === "string" ? d.title : undefined,
      coverImageUrl: typeof d.coverImageUrl === "string" ? d.coverImageUrl : undefined,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * ⚠️ **웹 표준 핸들러 형태를 지킬 것** (`export default { fetch }`).
 *
 * `export default async function handler(req)`로 쓰면 Vercel Node 런타임이 이걸
 * **`(req, res)` 노드 핸들러**로 읽는다. 그러면 req는 IncomingMessage라 `req.url`이
 * 절대 URL이 아니라 `/api/share-og?token=…` 상대 경로가 되고, `new URL(req.url)`이
 * 즉시 throw한다 — **공유 링크 전원이 500을 본다.** 폴백조차 못 탄다.
 *
 * `{ fetch }` 형태인 이유(named `GET` 대신): 메신저 크롤러는 GET 말고 **HEAD**로도 긁는다.
 * 이 형태는 메서드 구분 없이 한 함수가 전부 받는다.
 * 근거: Vercel Functions API reference — "Create Node.js functions using fetch".
 */
async function handleShareOg(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const origin = `${url.protocol}//${url.host}`;

  // 껍데기는 정적 파일에서 그대로 가져온다 — 빌드 해시가 박힌 스크립트 태그를 손으로 만들지 않는다.
  let shell: string;
  try {
    const res = await fetch(`${origin}/index.html`, { headers: { "x-share-og": "1" } });
    if (!res.ok) throw new Error(`shell ${res.status}`);
    shell = await res.text();
  } catch {
    // 껍데기조차 못 읽으면 이 함수가 할 수 있는 일이 없다 — 앱 진입으로 넘긴다.
    return Response.redirect(`${origin}/`, 302);
  }

  const headers = {
    "content-type": "text/html; charset=utf-8",
    // 공유 카드는 자주 안 바뀐다. 크롤러 재방문과 사람 재방문을 CDN에서 받는다.
    "cache-control": "public, max-age=0, s-maxage=600, stale-while-revalidate=86400",
    // 비공개 책이다 — 검색 노출 금지(vercel.json 헤더와 같은 계약, 여기서도 명시).
    "x-robots-tag": "noindex, nofollow",
  };

  const token = tokenFrom(url);
  if (!token) return new Response(shell, { headers });

  const meta = await fetchMeta(token);
  // 메타를 못 받았으면(취소된 링크·네트워크 실패) 원본 그대로 — 앱이 정직한 안내 화면을 띄운다.
  if (!meta) return new Response(shell, { headers });

  return new Response(
    injectShareOg(shell, { ...meta, shareUrl: `${origin}/s/${token}` }),
    { headers },
  );
}

export default { fetch: handleShareOg };
