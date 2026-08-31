/**
 * imageCrossProvider.ts — 이미지 생성의 **3단(마지막) 폴백: 다른 제공사**.
 *
 * ## 왜 있는가 — 2단 폴백이 실사고 클래스를 못 막는다
 *
 * `imageModels.ts`의 PRIMARY(LITE)와 FALLBACK(FLASH)은 **같은 `GEMINI_API_KEY`**를 쓴다.
 * 그래서 「모델 하나가 죽는」 장애는 막지만, 이 제품이 **실제로 겪은** 장애는 그게 아니었다 —
 * 선불 지갑이 마르자 프로젝트 전체가 429가 됐다(memory `gemini-prepay-wallet-outage`).
 * 그때 2단 폴백은 **죽은 지갑을 한 번 더 두드릴 뿐**이다. 배관은 있는데 실효가 0인 상태가
 * 2026-08-30 이전의 «폴백이 자기 자신» 버그와 같은 모양으로 되풀이된다.
 *
 * 그래서 3단은 **모델이 아니라 지갑을 바꾼다.** 판정 기준은 「어느 모델이 더 좋은가」가 아니라
 * 「같이 죽지 않는가」다.
 *
 * ## 왜 gpt-image-1-mini인가
 *   · `OPENAI_API_KEY`가 이미 Edge에 배선돼 있다(텍스트 함수들이 쓴다) — 새 시크릿 0개.
 *     몇 곳인지는 여기 적지 않는다 — `grep -rn 'OPENAI_API_KEY' supabase/functions/`가 진실이다.
 *   · 2026-08-30 베이크오프에서 우리 프로덕션 프롬프트로 **실제로 통과**했다: 화풍 3종,
 *     참조 초상 다중 첨부, 순백 배경. 다만 초상 17~19s / 장면 13~15s로 **느리다**.
 *   · 느린 것이 여기서는 결격이 아니다 — 이 경로는 「Gemini가 통째로 죽었다」에만 도는데,
 *     그때의 대안은 **빠른 그림이 아니라 그림 없음**이다. 상시 배정에서 이 지연 때문에
 *     탈락시킨 모델이 폴백에서는 맞는 모델이 되는 이유가 이것이다.
 *   · 장당 단가도 오히려 싸다 — 실측 `usage` 기준 $0.0123(참조 1장)~$0.0200(참조 3장)로
 *     LITE($0.0336)보다 낮다. 폴백 발동이 청구서를 키우지 않는다(원 환산은 `docs/DASHBOARD.md` ②-0).
 *
 * ## 두 제공사의 프롬프트 성질이 다르다 (실측 2026-08-30)
 * **Gemini는 안 준 것을 상상하고, gpt-image-1-mini는 준 것만 그린다.** 배경 서술 없이
 * 같은 프롬프트를 주면 Gemini는 배경을 지어내지만 이쪽은 빈 배경을 낸다 — 베이크오프 때
 * 이 차이를 모르고 «배경을 못 그린다»로 한 번 부당하게 떨어뜨렸다(DEV-LESSONS W29).
 * 우리 페이지 프롬프트는 `sceneSpec`의 FIXED SCENERY를 **720/720쪽 전부** 갖고 있어
 * 프롬프트를 갈아 끼울 필요가 없다. 즉 이 어댑터는 프롬프트를 손대지 않는다.
 *
 * ## 알고 감수한 것
 * ① **초상 화면비가 3:4가 아니다.** 이 API의 세로 규격은 1024x1536(2:3)뿐이라 평소보다
 *    세로로 길다. 장애 중 «조금 긴 초상» > «초상 없음»이라 감수한다.
 * ② **한 권 안에서 제공사가 섞일 수 있다.** 폴백이 페이지 단위이기 때문이다 —
 *    `imageModels.ts`의 FALLBACK 주석에 적은 저울(빈 쪽보다 화풍 한 장 어긋남이 낫다)과 같다.
 *
 * ## 왜 `fetchWithTimeout.ts`를 안 쓰나
 * 그쪽은 전역 `fetch`에 하드바인딩돼 있어 **주입이 안 된다**. 폴백은 정의상 평소에 안 도는
 * 경로라, 주입 못 하면 테스트도 못 하고 결국 «배관만 있고 실효 0»이 재발한다.
 * 이 파일이 Deno 전역에 의존하지 않는 것도 같은 이유다 — `imageCrossProvider.test.ts`가
 * node에서 이 체인을 실제로 태워 본다.
 */

import { safetyBlockedError } from "./geminiSafety.ts";
import type { ImageAspectRatio } from "./prompts/imageGenerationConfig.ts";

/** 교차 제공자 모델. 이름을 다른 곳에 복제하지 않는다(DEV-LESSONS W29). */
export const CROSS_PROVIDER_IMAGE_MODEL = "gpt-image-1-mini";

/**
 * 3단 폴백 타임아웃.
 *
 * 실측 13~19초에 여유를 얹은 값. 1·2단은 지갑이 죽으면 429가 **즉시** 오므로
 * 현실 경로는 «1초 + 1초 + 19초»다. 45+45+60=150초는 두 단이 모두 **hang**했을 때뿐이고,
 * 그건 지갑 고갈이 아니라 별개 장애다.
 */
export const CROSS_PROVIDER_TIMEOUT_MS = 60_000;

/** gpt-image-1 계열이 받는 규격. 1:1(페이지·표지) / 세로(초상). */
export type CrossProviderSize = "1024x1024" | "1024x1536";

/**
 * 우리 화면비 → 이 API의 규격.
 *
 * **호출부가 규격 문자열을 직접 쓰지 않게 하려고 있다.** 화면비 결정은 이미 두 곳에 있고
 * (페이지도 초상도 `imageGenerationConfig.ts`가 정한다 — 각각 1:1 / `PORTRAIT_ASPECT_RATIO`.
 * 2026-08-31까지 초상만 «프롬프트 문구»가 정했고, 모델이 바뀐 순간 그 요구가 조용히 어긋났다),
 * 여기서 세 번째 진실을 만들면 다음에 화면비를 바꿀 때 폴백만 조용히 어긋난다.
 *
 * ⚠️ **3:4는 정확히 못 맞춘다.** 이 API의 세로 규격은 1024×1536(2:3)뿐이다. 0.667 vs 0.75로
 * 평소보다 세로로 길게 나온다 — 장애 중 감수하는 열화이고, 1:1로 내는 것보다는 가깝다.
 */
export function crossProviderSizeFor(aspectRatio: ImageAspectRatio): CrossProviderSize {
  return aspectRatio === "1:1" ? "1024x1024" : "1024x1536";
}

/** 참조 이미지 — Gemini의 `inlineData`와 같은 모양이라 호출부가 변환 없이 넘긴다. */
export interface CrossProviderRef {
  mimeType: string;
  data: string;
}

export interface CrossProviderRequest {
  prompt: string;
  size: CrossProviderSize;
  apiKey: string;
  /** 있으면 `/images/edits`(멀티파트), 없으면 `/images/generations`(JSON). */
  references?: CrossProviderRef[];
  timeoutMs?: number;
  /** 테스트 주입용. 프로덕션은 전역 `fetch`. */
  fetchImpl?: typeof fetch;
}

/**
 * 3단을 켤 수 있는가. **키가 없으면 조용히 2단까지만 돈다** — 즉 이 파일을 넣는 것만으로는
 * 기존 동작이 바뀌지 않는다. 배포와 시크릿 주입이 어긋나도 회귀가 0이 되도록 한 것.
 */
export function crossProviderAvailable(apiKey: string | undefined | null): apiKey is string {
  return typeof apiKey === "string" && apiKey.trim().length > 0;
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * OpenAI 쪽 거절이 **안전 판정**인지 본다.
 *
 * 왜 굳이: 여기까지 왔다는 건 이미 «Gemini가 죽었다»로 판단하고 내려온 것이라, 모더레이션
 * 거절을 그대로 두면 장애 로그에 섞여 원인이 «제공사 장애»로 오독된다. 안전 신호는 장애가
 * 아니고 재시도 대상도 아니다 — Gemini 쪽과 **같은 태그**를 붙여 위쪽 규율에 태운다.
 * (문자열 매칭인 것은 인정한다. 응답 코드가 바뀌면 «장애»로 되돌아갈 뿐 더 나쁜 쪽으로
 *  틀리지는 않는다 — 폴백을 더 태우지 않는다는 뜻이므로.)
 */
function isModerationRejection(status: number, payload: unknown): boolean {
  if (status !== 400) return false;
  const blob = JSON.stringify(payload ?? "").toLowerCase();
  return blob.includes("moderation") || blob.includes("safety_violation");
}

/**
 * 교차 제공자로 이미지 1장. 성공 시 `data:image/png;base64,…` (Gemini 경로와 **같은 반환 계약**).
 *
 * 호출부가 이 함수 뒤에서 분기하지 않도록 반환 모양을 맞춘 것이다 — 폴백 경로가 다른 타입을
 * 내면 그 차이가 조용한 결함이 되어 장애 중에 드러난다.
 */
export async function generateImageCrossProvider(
  req: CrossProviderRequest,
): Promise<string> {
  const {
    prompt,
    size,
    apiKey,
    references = [],
    timeoutMs = CROSS_PROVIDER_TIMEOUT_MS,
    fetchImpl = fetch,
  } = req;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    if (references.length === 0) {
      response = await fetchImpl("https://api.openai.com/v1/images/generations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: CROSS_PROVIDER_IMAGE_MODEL,
          prompt,
          size,
          quality: "medium",
          n: 1,
        }),
      });
    } else {
      const fd = new FormData();
      fd.append("model", CROSS_PROVIDER_IMAGE_MODEL);
      fd.append("prompt", prompt);
      fd.append("size", size);
      fd.append("quality", "medium");
      references.forEach((r, i) => {
        const ext = r.mimeType.includes("webp") ? "webp" : r.mimeType.includes("jpeg") ? "jpg" : "png";
        fd.append(
          "image[]",
          new File([base64ToBytes(r.data) as BlobPart], `ref${i}.${ext}`, { type: r.mimeType }),
        );
      });
      response = await fetchImpl("https://api.openai.com/v1/images/edits", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: controller.signal,
        body: fd,
      });
    }
  } finally {
    clearTimeout(timer);
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    if (isModerationRejection(response.status, payload)) {
      throw safetyBlockedError(`${CROSS_PROVIDER_IMAGE_MODEL} moderation`);
    }
    throw new Error(
      `${CROSS_PROVIDER_IMAGE_MODEL} HTTP ${response.status}: ${JSON.stringify(payload).slice(0, 200)}`,
    );
  }

  const b64: unknown = (payload as { data?: Array<{ b64_json?: string }> } | null)?.data?.[0]?.b64_json;
  if (typeof b64 !== "string" || b64.length === 0) {
    throw new Error(`${CROSS_PROVIDER_IMAGE_MODEL}: 이미지 없음`);
  }

  return `data:image/png;base64,${b64}`;
}
