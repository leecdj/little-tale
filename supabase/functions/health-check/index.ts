import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { handleCors } from "../_shared/cors.ts";
import { corsHeaders } from "../_shared/constants.ts";
import { fetchWithTimeout } from "../_shared/fetchWithTimeout.ts";
import { getImageModelUrl, PAGE_MODEL_PRIMARY } from "../_shared/imageModels.ts";
import { GEMINI_SAFETY_SETTINGS } from "../_shared/geminiSafety.ts";

// 임계 분리 — OpenAI 텍스트는 빠르고, Gemini 이미지는 정상도 최대 ~45s(generate-images 한도).
// timeout > slow 로 둬서 "느리지만 성공"과 "완전 실패(timeout)"를 구분.
const OPENAI_TIMEOUT_MS = 15_000;
const OPENAI_SLOW_MS = 12_000;
const GEMINI_TIMEOUT_MS = 60_000;
const GEMINI_SLOW_MS = 45_000; // 정상 이미지 생성은 허용, 이를 초과하면 throttle 의심

interface Probe { ok: boolean; ms: number; slow?: boolean; error?: string }

async function checkOpenAI(key: string): Promise<Probe> {
  const t = Date.now();
  try {
    const r = await fetchWithTimeout("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      timeoutMs: OPENAI_TIMEOUT_MS,
      body: JSON.stringify({
        model: "gpt-4o",
        messages: [{ role: "user", content: "ping" }],
        max_completion_tokens: 1,
      }),
    });
    const ms = Date.now() - t;
    if (!r.ok) return { ok: false, ms, error: `HTTP ${r.status}: ${(await r.text()).slice(0, 120)}` };
    const slow = ms >= OPENAI_SLOW_MS;
    return { ok: !slow, ms, slow };
  } catch (e) {
    return { ok: false, ms: Date.now() - t, error: e instanceof Error ? e.message : String(e) };
  }
}

async function checkGemini(key: string): Promise<Probe> {
  const t = Date.now();
  try {
    // 🔴 **실제 트래픽을 받는 모델을 찌른다** — PRIMARY다.
    //    2026-08-30 이전에는 PRIMARY와 FALLBACK이 같은 값이라 어느 쪽을 넣든 같았고,
    //    그래서 `FALLBACK_MODEL`로 쓰여 있었다. 모델이 갈린 지금 그대로 두면
    //    **서빙 모델이 죽어도 ok가 나오고, 안 쓰는 폴백이 죽으면 degraded 오탐**이 난다.
    //    (프로브는 실제 이미지를 1장 굽는다 = 과금. 그래서 둘 다 찌르지 않고 PRIMARY만 본다.)
    const r = await fetchWithTimeout(getImageModelUrl(PAGE_MODEL_PRIMARY), {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      timeoutMs: GEMINI_TIMEOUT_MS,
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: "a small red dot, white background" }] }],
        generationConfig: { responseModalities: ["IMAGE"] },
        // [보안 6단계 P0-5] 프롬프트가 고정 문자열이라 위험은 낮지만, "전 Gemini 호출에 명시"
        // 기준을 예외 없이 지킨다 — 예외를 두면 다음 호출부가 조용히 빠진다.
        safetySettings: GEMINI_SAFETY_SETTINGS,
      }),
    });
    const ms = Date.now() - t;
    if (!r.ok) return { ok: false, ms, error: `HTTP ${r.status}: ${(await r.text()).slice(0, 120)}` };
    const slow = ms >= GEMINI_SLOW_MS;
    return { ok: !slow, ms, slow };
  } catch (e) {
    return { ok: false, ms: Date.now() - t, error: e instanceof Error ? e.message : String(e) };
  }
}

serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  // 비용/남용 방지 — fail-closed: HEALTHCHECK_TOKEN 시크릿이 없으면 동작 안 함(유료 API 무인증 노출 차단).
  // 배포 시 반드시 `supabase secrets set HEALTHCHECK_TOKEN=<랜덤>` 후, 모니터 URL에 ?token=<값> 포함.
  const token = Deno.env.get("HEALTHCHECK_TOKEN");
  if (!token) {
    return new Response(
      JSON.stringify({ error: "HEALTHCHECK_TOKEN not configured — set it via `supabase secrets set`" }),
      { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
  if (new URL(req.url).searchParams.get("token") !== token) {
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const OPENAI = Deno.env.get("OPENAI_API_KEY");
  const GEMINI = Deno.env.get("GEMINI_API_KEY");

  const [openai, gemini] = await Promise.all([
    OPENAI ? checkOpenAI(OPENAI) : Promise.resolve<Probe>({ ok: false, ms: 0, error: "OPENAI_API_KEY not set" }),
    GEMINI ? checkGemini(GEMINI) : Promise.resolve<Probe>({ ok: false, ms: 0, error: "GEMINI_API_KEY not set" }),
  ]);

  const healthy = openai.ok && gemini.ok;
  console.log(`[health-check] openai=${openai.ms}ms(${openai.ok}) gemini=${gemini.ms}ms(${gemini.ok})`);

  return new Response(
    JSON.stringify({
      status: healthy ? "ok" : "degraded",
      openai,
      gemini,
      thresholds: { openaiSlowMs: OPENAI_SLOW_MS, geminiSlowMs: GEMINI_SLOW_MS },
    }),
    { status: healthy ? 200 : 503, headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
});
