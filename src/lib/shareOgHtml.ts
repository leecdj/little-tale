/**
 * shareOgHtml.ts — 공유 링크가 메신저에 **그 책으로** 뜨게 만드는 HTML 주입 (순수 로직).
 *
 * ## 왜 필요한가 (2026-08-04 전수 점검 P1)
 *
 * 공유 주소 `/s/:token`은 앱 껍데기(`index.html`)로 리라이트된다. 카카오톡·페이스북
 * 크롤러는 **자바스크립트를 실행하지 않으므로**, `SharedStory`가 렌더 후 `document.title`을
 * 바꿔도 그들에겐 보이지 않는다. 라이브 실측 결과 공유 카드에는 언제나 홈페이지의
 * 일반 문구·기본 이미지가 떴다 — 받는 사람은 **무엇을 받았는지 알 수 없다.**
 *
 * 광고 기여가 2.4%인 구조에서 유일한 무료 유입이 공유이므로, 카드가 비면 그 손실이 곧 성장 손실이다.
 *
 * ## 계약
 * - 크롤러가 읽는 `og:*`·`twitter:*`·`<title>`만 갈아끼운다. **스크립트·스타일은 손대지 않는다**
 *   → 사람이 열면 지금과 똑같이 SPA가 뜬다.
 * - 아이 이름은 싣지 않는다. **책 제목과 표지 그림**만 — 표지 이미지에는 글자가 없다.
 * - 값이 없으면(제목 미상 등) 그 태그는 **원본 그대로 둔다**. 반쪽 카드보다 기존 카드가 낫다.
 * - `og:image:width/height`는 제거한다 — 원본은 1200×630인데 표지는 1:1이라, 그대로 두면
 *   메신저가 잘못된 비율로 잘라 낸다.
 */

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
