/**
 * 공유 링크 순수 로직 (F9) — 토큰 생성 · 발급 자격 판정 · 응답 화이트리스트.
 *
 * 설계: docs/superpowers/specs/2026-07-31-f9-share-link-design.md
 * 이 모듈이 **성공기준 2·3을 구조로 보장**한다 — 필드 선별과 자격 판정이 여기 한 곳에 있고
 * 단위 테스트로 잠겨 있어, Edge 본체가 실수로 `data`를 그대로 반환하는 경로가 생기지 않는다.
 */

/** 공유 응답에 나가도 되는 페이지 필드 — 이 3개가 전부다. */
export interface SharedPage {
  number: number;
  content: string;
  imageUrl: string | null;
}

export interface SharedStoryPayload {
  title: string;
  authorName: string | null;
  theme: string | null;
  /**
   * 그 책의 언어 (ADR-0052). 공유 화면도 **책의 지면**을 그대로 그리므로 —
   * 앞 면지의 편지·쪽 안 문구가 이 값을 따른다.
   *
   * 🔴 이게 없어서 **영어 책을 공유하면 한국어 편지가 펼쳐졌다**(검수 2026-09-03).
   *    미리보기 화면만 고치고 공유 화면을 놓쳤다 — 같은 컴포넌트를 두 화면이 쓴다.
   * ⚠️ 화이트리스트에 필드를 더하는 것이므로 «나가도 되는 값인가»를 먼저 봤다:
   *    `"ko"`/`"en"` 두 값뿐이고 아이·부모를 식별하지 않는다.
   */
  language: string | null;
  coverImageUrl: string | null;
  pages: SharedPage[];
}

/**
 * 256비트 CSPRNG 토큰 (base64url, 43자).
 * `crypto.randomUUID()`를 쓰지 않는 이유: 이 리포에서 UUID는 **비밀이 아닌 식별자**로
 * 광범위하게 쓰인다(업로드 경로·레이트리밋 버킷 등). 형식을 달리해 "이건 시크릿"임을 드러낸다.
 */
export function generateShareToken(
  randomBytes: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n)),
): string {
  const bytes = randomBytes(32);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** 토큰 형식 사전 검증 — DB를 때리기 전에 명백한 쓰레기를 거른다. */
export function isWellFormedToken(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{40,50}$/.test(token);
}

export interface ShareEligibilityInput {
  paymentStatus: unknown;
  status: unknown;
  pages: unknown;
  /** 완성 기준 페이지 수(STORYBOOK_PAGE_COUNT) — 호출측이 상수를 넘긴다(수량 복제 금지). */
  expectedPageCount: number;
}

/**
 * 발급 자격 — **결제 완료 + 완성 + 페이지 온전성(개수 AND 삽화)**.
 *
 * 뒤 두 조건이 있는 이유(설계 §9-9): `syncPagesToDb`가 `pages`와 `status='completed'`를
 * 함께 쓰는 레이스가 코드 주석에 이미 기록돼 있다(결제 직후 복구 전 동기화 시 무료 N장으로
 * 덮어씀). `paid + completed`만 보면 그 창에서 **2페이지짜리 책**이 영구 공개된다.
 *
 * ⚠️ 삽화 조건이 별도인 이유(검수 지적 2026-07-31): 완성 가드는 **텍스트 길이만** 보고
 * `status='completed'`를 찍으므로, 페이지 20개가 전부 `imageUrl:null`인 상태(이미지 백그라운드
 * 생성 중)도 개수 검사만으로는 통과한다 → **삽화 0장짜리 책이 남에게 공유된다.**
 * 공유는 자랑이 목적이라 빈 페이지가 섞이면 기능 자체가 실패한다. 재방문 self-heal이 누락분을
 * 재생성하므로 이 거부는 영구 차단이 아니다(호출측이 "잠시 후 다시" 안내).
 */
export function assessShareEligibility(
  input: ShareEligibilityInput,
): { ok: true } | { ok: false; reason: string; httpStatus: number } {
  if (input.paymentStatus !== "paid") {
    // 미결제 책 공유 = 페이월 우회(감사 종료조건 #2). 발급 자체를 막는다.
    return { ok: false, reason: "book not purchased", httpStatus: 402 };
  }
  if (input.status !== "completed") {
    return { ok: false, reason: "book not completed", httpStatus: 409 };
  }
  const pages = Array.isArray(input.pages) ? input.pages : [];
  if (pages.length < input.expectedPageCount) {
    return { ok: false, reason: "book pages incomplete", httpStatus: 409 };
  }
  const illustrated = pages.filter((p) => {
    const url = (p as Record<string, unknown> | null)?.imageUrl;
    return typeof url === "string" && url.startsWith("http");
  }).length;
  if (illustrated < input.expectedPageCount) {
    return { ok: false, reason: "book illustrations incomplete", httpStatus: 409 };
  }
  return { ok: true };
}

/** DB row의 pages 원소를 **재매핑**한다 — 통째로 넘기면 imagePrompt(프롬프트 IP)가 샌다. */
function toSharedPages(rawPages: unknown): SharedPage[] {
  if (!Array.isArray(rawPages)) return [];
  return rawPages
    .map((p) => {
      const o = (p ?? {}) as Record<string, unknown>;
      const number = typeof o.pageNumber === "number" ? o.pageNumber : Number(o.pageNumber);
      if (!Number.isFinite(number)) return null;
      return {
        number,
        content: typeof o.content === "string" ? o.content : "",
        // data: URL은 내보내지 않는다(응답 비대 + 저장 안 된 임시값)
        imageUrl:
          typeof o.imageUrl === "string" && o.imageUrl.startsWith("http") ? o.imageUrl : null,
      };
    })
    .filter((p): p is SharedPage => p !== null)
    .sort((a, b) => a.number - b.number);
}

/**
 * 공유 응답 조립 — **화이트리스트**. DB row를 그대로 넘기지 않는다.
 *
 * 나가지 않는 것: messages(아이 챗 원문)·answers·story_bible·fact_pack·outline_20·
 * payment_status·child_profile_id·id(스토리 UUID)·character_data 전체.
 * ⚠️ authorName은 **의도적으로 포함**한다(편집장 결정 §7-2 — 자랑이 성립하려면 이름이 필요).
 */
export function buildSharedStory(row: Record<string, unknown>): SharedStoryPayload {
  const character = (row.character_data ?? {}) as Record<string, unknown>;
  const author = typeof character.authorName === "string" ? character.authorName.trim() : "";
  const finalTitle = typeof row.final_title === "string" ? row.final_title.trim() : "";
  const title = typeof row.title === "string" ? row.title.trim() : "";
  return {
    // 표시 경로와 동일하게 final_title 우선 — title만 쓰면 임시 제목이 공유된다(설계 §9-8)
    // 제목 폴백도 그 책의 언어를 따른다 — 영어 책이 「나만의 동화책」으로 공유되지 않게.
    title: finalTitle || title || (row.language === "en" ? "My Storybook" : "나만의 동화책"),
    authorName: author || null,
    theme: typeof row.theme === "string" ? row.theme : null,
    language: typeof row.language === "string" ? row.language : null,
    coverImageUrl:
      typeof row.cover_image_url === "string" && row.cover_image_url.startsWith("http")
        ? row.cover_image_url
        : null,
    pages: toSharedPages(row.pages),
  };
}
