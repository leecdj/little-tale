/**
 * 대화 엔진 강화(누적 답변 주입 + 회상/인과/품질 가이드 + CROWD 메타회고 제거) 토글.
 * OFF = 현 라이브 프롬프트와 byte-동일. env DIALOGUE_ENRICHMENT=on 으로 켠다.
 * 결제 전 무료구간(전환 직결)이라 flag로 즉시 롤백 가능.
 */
type EnvLike = { get(key: string): string | undefined };

const TRUTHY = new Set(["on", "true", "1"]);

function readFlag(env: EnvLike | undefined, key: string): boolean {
  const src: EnvLike =
    env ??
    (globalThis as unknown as { Deno?: { env: EnvLike } }).Deno?.env ??
    { get: () => undefined };
  const raw = (src.get(key) ?? "").trim().toLowerCase();
  return TRUTHY.has(raw);
}

export function isDialogueEnrichmentEnabled(env?: EnvLike): boolean {
  return readFlag(env, "DIALOGUE_ENRICHMENT");
}

/**
 * 동화책 생성 재설계 v2 토글. OFF = 현 파이프라인과 byte-동일(tool schema/프롬프트 flag 분기).
 * 유료 콘텐츠(본편 생성)라 안전 롤아웃 필수. env STORY_GEN_V2=on 으로 켠다.
 */
export function isStoryGenV2Enabled(env?: EnvLike): boolean {
  return readFlag(env, "STORY_GEN_V2");
}

/**
 * beat 장면화 enricher 토글. OFF(기본) = enricher 미실행 = 현 파이프라인 동일.
 * ON일 때만 chat-summary-titles가 outline20 beat를 gpt-5.5로 장면 지시서로 재작성한다.
 * 신규 외부 콜(+~27s)이라 독립 kill-switch로 분리(STORY_GEN_V2와 별개). env BEAT_ENRICH_ENABLED=on.
 */
export function isBeatEnrichEnabled(env?: EnvLike): boolean {
  return readFlag(env, "BEAT_ENRICH_ENABLED");
}
