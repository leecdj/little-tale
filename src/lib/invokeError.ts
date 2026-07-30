/**
 * `supabase.functions.invoke` 오류에서 **서버가 보낸 JSON 본문**을 꺼낸다.
 *
 * ## 왜 이게 따로 필요한가 (F9에서 한 번 당했다)
 * `error.context`는 파싱된 객체가 아니라 **원본 `Response`**다
 * (@supabase/functions-js가 `new FunctionsHttpError(response)`로 던진다).
 * 그래서 `context.body`는 JSON 문자열이 아니라 `ReadableStream`이고, 그대로 읽으면 `{}`가 나온다
 * → 서버가 구분해 보낸 사유가 **전부 일반 오류로 뭉개진다**(2026-07-31 검수 지적).
 * 반드시 `.text()`로 본문을 읽어야 한다. 이 한 줄을 놓치기 쉬워서 모듈로 고정한다.
 *
 * `clone()` 후 읽는 이유: 호출측이 이미 body를 소비했을 수 있다(두 번 읽으면 예외).
 */
export interface InvokeErrorBody {
  /** 파싱된 JSON 본문. JSON이 아니거나 읽기 실패면 null. */
  body: Record<string, unknown> | null;
  /** 원문 텍스트(파싱 실패 진단용). */
  raw: string;
  /** HTTP 상태(있으면). */
  status?: number;
}

export async function readInvokeError(error: unknown): Promise<InvokeErrorBody> {
  const ctx = (error as { context?: unknown } | null)?.context;
  if (!ctx || typeof ctx !== "object") return { body: null, raw: "" };
  const res = ctx as Partial<Response>;
  const status = typeof res.status === "number" ? res.status : undefined;
  if (typeof res.text !== "function") return { body: null, raw: "", status };
  try {
    const src = typeof res.clone === "function" ? res.clone() : (res as Response);
    const raw = await src.text();
    try {
      const parsed = JSON.parse(raw) as unknown;
      return {
        body: parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null,
        raw,
        status,
      };
    } catch {
      return { body: null, raw, status };
    }
  } catch {
    return { body: null, raw: "", status };
  }
}

/**
 * 서버가 보낸 `{error: "..."}` 코드만 필요할 때. 본문이 JSON이 아니면 원문을 그대로 돌려준다
 * (빈 문자열보다 진단에 낫다).
 */
export async function readInvokeErrorCode(error: unknown): Promise<string> {
  const { body, raw } = await readInvokeError(error);
  const code = body?.error;
  return typeof code === "string" ? code : raw;
}
