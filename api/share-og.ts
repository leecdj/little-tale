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
import { injectShareOg } from "../src/lib/shareOgHtml";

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

export default async function handler(req: Request): Promise<Response> {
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
