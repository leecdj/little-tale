/**
 * 대화 엔진 강화(누적 답변 주입 + 회상/인과/품질 가이드 + CROWD 메타회고 제거) 토글.
 * OFF = 현 라이브 프롬프트와 byte-동일. env DIALOGUE_ENRICHMENT=on 으로 켠다.
 * 결제 전 무료구간(전환 직결)이라 flag로 즉시 롤백 가능.
 */
type EnvLike = { get(key: string): string | undefined };

const TRUTHY = new Set(["on", "true", "1"]);

export function isDialogueEnrichmentEnabled(env?: EnvLike): boolean {
  const src: EnvLike =
    env ??
    (globalThis as unknown as { Deno?: { env: EnvLike } }).Deno?.env ??
    { get: () => undefined };
  const raw = (src.get("DIALOGUE_ENRICHMENT") ?? "").trim().toLowerCase();
  return TRUTHY.has(raw);
}
