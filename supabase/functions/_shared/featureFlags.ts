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

/**
 * 선택형 스토리 게임 대화(동행 캐릭터 화자 재배치 + 5각도) 토글.
 * OFF(기본) = 현행 byte-동일(프론트 라벨·edge 프롬프트·childName 전달). env COMPANION_CHAT=on.
 */
export function isCompanionChatEnabled(env?: EnvLike): boolean {
  return readFlag(env, "COMPANION_CHAT");
}

/**
 * [영어 챗 ADR 대기 · 2026-08-31] 챗·카드·게임 지시문을 **책 언어로** 내보내는 토글.
 * OFF(기본) = 현행 byte-동일 — step3에서 English를 골라도 챗은 한국어다(책만 영어).
 * ON = `language`가 저작 조립까지 내려가 그 언어 문구를 고른다. env EN_CHAT=on.
 *
 * 🔴 **켜는 순서가 있다 — 플래그가 먼저면 화면에서 언어가 갈린다.**
 *    ①저작 표가 실린 코드 배포 → ②`EN_CHAT=on`. 거꾸로 하면 표가 빈 채로 영어 경로를 타서
 *    Q4가 「Just then, 마법사 할머니 and 아기 유니콘 came over!」가 된다(2026-09-01 실측 재현).
 *    조립 프레임은 저작 표가 아니라 **언어**로 갈리기 때문이다(`companionChatFramesEn.ts`).
 *
 * 📌 옛 조건(«영어 책 24권 번역 완료 뒤»)은 **충족됐다** — 48권 전량 번역이 main에 있다(2026-08-31).
 *    편집장 지시 2026-09-01: 런칭 전이니 직접 보겠다 → **켠다.**
 */
export function isEnChatEnabled(env?: EnvLike): boolean {
  return readFlag(env, "EN_CHAT");
}

/**
 * [완전저작 spec 2026-07-07 §⑥] companion 저작 버블 위 LLM 양념 버블(additive) 토글.
 * OFF(기본) = 챗 턴 외부 콜 0 (완전 저작). ON = 저작 조립 후 감정 한 마디 버블 1개 추가 시도
 * (실패·검증 불통과 시 조용히 생략 — 폴백 불필요). env COMPANION_LLM=on.
 */
export function isCompanionLlmEnabled(env?: EnvLike): boolean {
  return readFlag(env, "COMPANION_LLM");
}

/**
 * [Q3 페이월] 챗 유료 게이트 토글. OFF(기본) = 현행 byte-동일(q 제한 없음).
 * ON = q>=5에 신원·소유권·결제 확인, 미결제는 403 chat_paywall_required.
 *   (경계는 `CHAT_PAYWALL_FIRST_PAID_Q` 하나가 정한다 — 4→5, 2026-10-06 ADR-0063.)
 * env CHAT_PAYWALL_Q3=on. 🔴 이 플래그가 게이트의 **유일한 진실**이다 —
 * 프런트는 403을 보고 반응하므로 프런트 플래그와 어긋나도 챗은 정상 동작한다.
 */
export function isChatPaywallQ3Enabled(env?: EnvLike): boolean {
  return readFlag(env, "CHAT_PAYWALL_Q3");
}
