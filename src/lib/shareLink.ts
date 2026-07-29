/**
 * 공유 링크 클라이언트 (F9) — 발급/취소 호출 + 링크 조립.
 *
 * 서버가 진실이다: 자격 판정(결제·완성·삽화 온전성)·토큰 생성·화이트리스트는 전부 Edge 몫.
 * 여기는 호출과 URL 조립만 한다.
 */
import { supabase } from "@/integrations/supabase/client";
import { shareUrlFromToken } from "./shareUrl";

export { shareUrlFromToken };

export interface ShareResult {
  ok: boolean;
  url?: string;
  /** 사용자에게 그대로 보여줄 한국어 사유. 서버 코드(402/409)를 화면 문구로 번역한다. */
  error?: string;
}

/** 서버 사유 → 부모가 읽을 문장. 모르는 사유는 일반 문구로 뭉뚱그린다(내부 코드 노출 금지). */
function messageForError(raw: unknown, status?: number): string {
  const code = typeof raw === "string" ? raw : "";
  if (code.includes("illustrations")) return "그림이 아직 다 그려지지 않았어요. 잠시 후 다시 시도해 주세요.";
  if (code.includes("not purchased") || status === 402) return "결제한 책만 공유할 수 있어요.";
  if (code.includes("not completed") || code.includes("pages incomplete")) {
    return "책이 아직 완성되지 않았어요.";
  }
  return "링크를 만들지 못했어요. 잠시 후 다시 시도해 주세요.";
}

/** 공유 링크 발급. 살아있는 링크가 있으면 서버가 같은 토큰을 돌려준다(멱등). */
export async function createShareLink(storyId: string | null): Promise<ShareResult> {
  if (!storyId) return { ok: false, error: "책을 먼저 저장해 주세요." };
  const { data, error } = await supabase.functions.invoke("create-share-link", {
    body: { storyId },
  });
  const token = (data as { token?: string } | null)?.token;
  if (error || !token) {
    // functions.invoke는 non-2xx를 error로 주고 본문을 context에 담는다 — 사유를 살려 번역한다.
    const ctx = (error as { context?: { status?: number; body?: unknown } } | null)?.context;
    let bodyText = "";
    try {
      bodyText = typeof ctx?.body === "string" ? ctx.body : JSON.stringify(ctx?.body ?? "");
    } catch {
      bodyText = "";
    }
    return { ok: false, error: messageForError(bodyText, ctx?.status) };
  }
  return { ok: true, url: shareUrlFromToken(token) };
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
