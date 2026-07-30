/**
 * 공유 링크 클라이언트 (F9) — 발급/취소 호출 + 링크 조립.
 *
 * 서버가 진실이다: 자격 판정(결제·완성·삽화 온전성)·토큰 생성·화이트리스트는 전부 Edge 몫.
 * 여기는 호출과 URL 조립만 한다.
 */
import { supabase } from "@/integrations/supabase/client";
import { shareUrlFromToken, messageForError } from "./shareUrl";

export { shareUrlFromToken, messageForError };

export interface ShareResult {
  ok: boolean;
  url?: string;
  /** 사용자에게 그대로 보여줄 한국어 사유. 서버 코드(402/409)를 화면 문구로 번역한다. */
  error?: string;
}

/**
 * `functions.invoke` 에러에서 서버 사유 문자열을 꺼낸다.
 *
 * ⚠️ `error.context`는 파싱된 객체가 아니라 **원본 `Response`**다(@supabase/functions-js가
 * `new FunctionsHttpError(response)`로 던진다). 따라서 `context.body`는 JSON 문자열이 아니라
 * `ReadableStream`이고, 그걸 그대로 읽으면 `{}`가 나와 **409 사유 3종이 전부 일반 문구로
 * 뭉개진다**(검수 지적 2026-07-31). 반드시 `.text()`로 본문을 읽어야 한다.
 */
async function readServerReason(error: unknown): Promise<{ code: string; status?: number }> {
  const ctx = (error as { context?: unknown } | null)?.context;
  if (!ctx || typeof ctx !== "object") return { code: "" };
  const res = ctx as Partial<Response>;
  const status = typeof res.status === "number" ? res.status : undefined;
  if (typeof res.text !== "function") return { code: "", status };
  try {
    // clone() 후 읽는다 — 호출측이 body를 이미 소비했을 수 있다.
    const src = typeof res.clone === "function" ? res.clone() : (res as Response);
    const raw = await src.text();
    try {
      const parsed = JSON.parse(raw) as { error?: unknown };
      return { code: typeof parsed.error === "string" ? parsed.error : raw, status };
    } catch {
      return { code: raw, status };
    }
  } catch {
    return { code: "", status };
  }
}

/** 공유 링크 발급. 살아있는 링크가 있으면 서버가 같은 토큰을 돌려준다(멱등). */
export async function createShareLink(storyId: string | null): Promise<ShareResult> {
  if (!storyId) return { ok: false, error: "책을 먼저 저장해 주세요." };
  const { data, error } = await supabase.functions.invoke("create-share-link", {
    body: { storyId },
  });
  const token = (data as { token?: string } | null)?.token;
  if (error || !token) {
    const { code, status } = await readServerReason(error);
    return { ok: false, error: messageForError(code, status) };
  }
  return { ok: true, url: shareUrlFromToken(token) };
}

/**
 * 이 책이 지금 공유 중인가 — 취소 UI 표시 여부. 소유자는 RLS로 자기 행을 읽을 수 있다
 * (`story_shares` SELECT 정책 = child_profiles.parent_id 경유).
 */
export async function getActiveShareUrl(storyId: string | null): Promise<string | null> {
  if (!storyId) return null;
  const { data, error } = await supabase
    .from("story_shares")
    .select("token")
    .eq("story_id", storyId)
    .is("revoked_at", null)
    .limit(1)
    .maybeSingle();
  if (error || !data?.token) return null;
  return shareUrlFromToken(data.token);
}

/** 공유 취소 — 살아있는 링크를 전부 무효화(멱등). */
export async function revokeShareLink(storyId: string | null): Promise<{ ok: boolean }> {
  if (!storyId) return { ok: false };
  const { data, error } = await supabase.functions.invoke("create-share-link", {
    body: { storyId, action: "revoke" },
  });
  return { ok: !error && !!(data as { ok?: boolean } | null)?.ok };
}

/**
 * 링크를 사용자 손에 쥐여준다 — 모바일은 OS 공유 시트(카톡 선택 가능), 그 외는 클립보드.
 * 반환값은 화면에 띄울 안내 문구.
 */
export async function shareOrCopy(url: string, title: string): Promise<"shared" | "copied" | "failed"> {
  const nav = typeof navigator !== "undefined" ? navigator : undefined;
  if (nav && typeof nav.share === "function") {
    try {
      // ⏱️ 타임아웃 — OS 공유 시트가 응답을 돌려주지 않는 환경이 있다(자동화·일부 임베디드
      // 웹뷰에서 재현). 무한 대기하면 버튼이 "만드는 중"에 갇히므로 클립보드로 넘어간다.
      await Promise.race([
        nav.share({ title, url }),
        new Promise((_, reject) => setTimeout(() => reject(new Error("share-timeout")), 15_000)),
      ]);
      return "shared";
    } catch (e) {
      // 사용자가 시트를 닫은 것(AbortError)은 실패가 아니다 — 조용히 끝낸다.
      if ((e as { name?: string } | null)?.name === "AbortError") return "shared";
      /* 그 외 실패는 클립보드로 폴백 */
    }
  }
  try {
    await nav?.clipboard?.writeText(url);
    return "copied";
  } catch {
    return "failed";
  }
}
