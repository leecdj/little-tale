/**
 * 🔴 버전을 반드시 박는다. 종전엔 `deno.land/x/zod/mod.ts`(버전 없음)였고,
 *    Deno 자신이 응답 헤더로 경고하고 있었다 — `x-deno-warning: Implicitly using latest version`.
 *
 * 왜 위험한가: **배포할 때마다 그 시점의 최신을 새로 받아온다.** 우리 리포에는 커밋 하나
 * 없는데 다음 배포에서 동작이 바뀔 수 있다는 뜻이다. zod가 major를 올리면 이 스키마들이
 * 쓰는 API가 통째로 달라지고, 그 파급은 요청 검증을 공유하는 **5개 함수**다
 * (chat-summary-titles · generate-story-pages · generate-tts · story-hints · story-questions).
 *
 * 2026-08-13 장애가 정확히 이 기전이었다 — 우리 코드는 그대로인데 배포가 원격 코드를
 * 다시 받아오면서 삽화 생성이 죽었다. 그때는 imagescript였고, 다음 차례는 여기였다.
 * 지금 라이브인 v3.25로 고정한다(= 동작 변화 0, 드리프트만 차단).
 */
import { z } from "https://deno.land/x/zod@v3.25/mod.ts";
import { corsHeaders } from "./constants.ts";
import { missingFieldForKind } from "./ttsRequestShape.ts";
import { STORYBOOK_PAGE_COUNT } from "./storyPageCount.ts";

/** 요청 본문 문자열 필드 상한 (공통) */
export const REQUEST_MAX_STRING = 1000;
/** 요청 본문 배열 최대 요소 수 (공통) */
export const REQUEST_MAX_ARRAY = 50;

const zStr = z.string().max(REQUEST_MAX_STRING);

export const qaPairSchema = z.object({
  question: zStr,
  answer: zStr,
  source: z.enum(["hint", "free"]).optional(),
  /** [장면 대본] companion V2 — 선택지의 팔레트 optionId(예: "adventure.goal.0"). 상태 resolve용. */
  optionId: z.string().max(80).optional(),
});

export const previousAnswersSchema = z.array(qaPairSchema).max(REQUEST_MAX_ARRAY).default([]);

/** story-questions / story-hints / summary / story-pages 공통 캐릭터 필드 */
export const characterBodySchema = z
  .object({
    id: z.union([z.string().max(200), z.number()]).optional(),
    name: z.string().max(200).optional(),
    description: zStr.optional(),
    personality: zStr.optional(),
    dream: zStr.optional(),
    signatureItem: zStr.optional(),
    accentColor: z.string().max(200).optional(),
    type: z.string().max(200).optional(),
    characterType: z.enum(["human", "animal", "fantasy", "custom"]).optional(),
    species: z.string().max(200).optional(),
    speciesKo: z.string().max(200).optional(),
    customTypeDescription: zStr.optional(),
    traits: z.array(zStr).max(REQUEST_MAX_ARRAY).optional(),
    ability: zStr.optional(),
    imageUrl: zStr.optional(),
  })
  .strip()
  .optional();

export const storyQuestionsBodySchema = z
  .object({
    previousAnswers: previousAnswersSchema,
    currentQuestionNumber: z.number().int().positive().max(500),
    totalQuestions: z.number().int().positive().max(500).optional(),
    character: characterBodySchema,
    storyTitle: zStr.optional(),
    storyTheme: zStr.optional(),
    storyLevel: z.enum(["sprout", "strong"]).default("sprout"),
    childName: z.string().max(100).optional(),
    /** [영어 챗 P0] step3에서 아이가 고른 책 언어. 서버가 `resolveChatLanguage`로
     *  강등 판정한다 — 여기서는 **받기만** 한다(모르는 값은 그쪽이 "ko"로 떨어뜨린다). */
    language: zStr.optional(),
    /** [변주시드] 0-3 — companion 재플레이 변주 (시작 배경·goal/helper 후보 로테이션). */
    variationSeed: z.number().int().min(0).max(3).optional(),
    /**
     * [Q3 페이월] 결제 게이트의 소유권 대조 대상.
     *
     * 🔴 [Fix round 3 — 2026-08-31 주석 정정] 종전 주석 *"없으면 서버가 최근 in-progress로
     * 폴백한다"* 는 **코드와 반대**였다. 그 폴백은 라운드 1에서 실제 우회로로 판명돼 제거됐다 —
     * `chatPaywallGate.verifyChatPaid`는 이제 `storyId`가 없으면 소유권 조회에 들어가기 전에
     * `{ ok:false, reason:"no-story-id" }`로 **fail-closed**한다(다른 책의 결제를 빌려 쓰던
     * 경로였다). 스키마에서 `optional()`인 것은 구 클라이언트 호환 때문이지 폴백이 있어서가
     * 아니다 — **안 보내면 유료 구간이 막힌다**(경계 = `CHAT_PAYWALL_FIRST_PAID_Q`, 숫자를 여기
     * 복제하지 않는다 — 실제로 4→5 로 옮겨졌다 2026-10-06). 근거·사고 경위는
     * `chatPaywallGate.ts`의 같은 함수 주석.
     */
    storyId: z.string().uuid().optional(),
    // [보안 2026-07-28 M-4] scenePlan·planOnly 제거. planOnly는 무인증 24회 호출로 6테마 전
    // 에피소드 설계도를 반환했고, scenePlan은 받기만 하고 읽는 코드가 0건이었다(orphan).
    // 프런트 배선은 d49c8caf에서 이미 제거됨. `.strip()`이라 구 클라가 보내도 무시된다.
  })
  .strip();

export const storyHintsBodySchema = z
  .object({
    currentQuestion: z.union([zStr, z.number()]).optional(),
    previousAnswers: previousAnswersSchema,
    character: characterBodySchema,
    storyLevel: z.enum(["sprout", "strong"]).default("sprout"),
    storyTheme: zStr.default("adventure"),
    currentQuestionNumber: z.number().int().positive().optional(),
    totalQuestions: z.number().int().positive().optional(),
    childName: z.string().max(100).optional(),
    /**
     * [영어 챗 2026-08-31] 여기엔 `language`가 **일부러 없다.**
     * `story-hints`는 저작 팔레트를 안 쓰는 **LLM 경로**이고, companion+sprout가 켜져 있으면
     * 프런트가 이 fetch 자체를 건너뛴다(`StoryStudio.tsx` 인라인 힌트). 즉 flag-OFF/Strong
     * 롤백 전용 잔존 경로다. 받기만 하고 안 읽는 필드를 두면 «배선됐다»는 착각이 남는다 —
     * 이 리포는 같은 실수(`scenePlan`)를 이미 한 번 걷어냈다.
     * 영어 힌트 카드는 저작 카드(`renderAuthoredTurn`)가 담당한다.
     */
  })
  .strip();

export const chatSummaryTitlesBodySchema = z
  .object({
    theme: zStr.optional(),
    bookLanguage: z.string().max(50).optional(),
    character: characterBodySchema,
    allAnswers: z.array(qaPairSchema).max(REQUEST_MAX_ARRAY).default([]),
    storyLevel: z.enum(["sprout", "strong"]).default("sprout"),
    /** [변주시드] 0-3 — mustInclude 배경 결정의 백업 (1차는 Q1 역파생). */
    variationSeed: z.number().int().min(0).max(3).optional(),
    /** [북 연동 2026-07-08] 아이(작가) 이름 — {이름} 슬롯 서버 치환용. raw 캐스팅에서 정식 편입. */
    childName: z.string().max(100).optional(),
    /**
     * [2026-10-09 부모 1분 모드(A)] 챗 없이 책을 만든다 — 서버가 `allAnswers`를 «질문마다 기본 카드»로 채운다
     * (`_shared/quickBookAnswers.ts`). 보낸 `allAnswers`는 무시한다(클라가 고른 답을 믿지 않는다 — 결제 뒤
     * 재유도 체크섬과 어긋나는 책이 생기지 않게).
     */
    quick: z.boolean().optional(),
  })
  .strip();

export const generateStoryPagesBodySchema = z
  .object({
    theme: zStr.optional(),
    bookLanguage: z.string().max(50).optional(),
    // [ADR-0019] 유료 범위(5장~) 요청의 소유권·결제 대조 대상. ⚠️ 이 스키마는 `.strip()`이라
    // 여기 없는 필드는 **에러 없이 사라진다** — storyId를 빼면 서버가 게이트를 못 세운다(설계검토 v1 위험 3).
    storyId: z.string().uuid().optional(),
    character: characterBodySchema,
    finalTitle: zStr.optional(),
    allAnswers: z.array(qaPairSchema).max(REQUEST_MAX_ARRAY).optional(),
    storyLevel: z.enum(["sprout", "strong"]).default("sprout"),
    /** [북 연동 2026-07-08] 아이(작가) 이름 — {이름} 슬롯 서버 치환용. raw 캐스팅에서 정식 편입. */
    childName: z.string().max(100).optional(),
    outline20: z.array(z.record(z.string(), z.unknown())).max(REQUEST_MAX_ARRAY).optional(),
    factPack: z.record(z.string(), z.unknown()).optional(),
    storyBible: z.unknown().optional(),
    answers: z.array(qaPairSchema).max(REQUEST_MAX_ARRAY).optional(),
    language: z.string().max(50).optional(),
    // 미리보기 async 2+18 split: 이번 호출에서 생성할 페이지 범위(pageNumber 양끝 포함).
    // 미지정=전체 15장(현 동작). 지정 시 그 범위만 생성.
    pageRange: z
      .object({
        start: z.number().int().min(1).max(STORYBOOK_PAGE_COUNT),
        end: z.number().int().min(1).max(STORYBOOK_PAGE_COUNT),
      })
      .refine((r) => r.start <= r.end, { message: "pageRange.start must be <= end" })
      .optional(),
    // 앞서 확정된 원고(무료 미리보기 구간) — 나머지 배치의 문체 앵커 + 합본 15장 commitment 문맥.
    // 무료 미리보기 장수(FREE_PREVIEW_PAGES)만큼만 앵커로 실으므로 상한은 작게 — payload 가드 의미 유지.
    priorPages: z
      .array(
        z.object({
          pageNumber: z.number().int().min(1).max(STORYBOOK_PAGE_COUNT),
          storyText: z.string().max(2000),
        }),
      )
      .max(10)
      .optional(),
  })
  .strip();

/**
 * [보안 2026-07-28 P1-4] storyId는 Storage 키의 **첫 경로 세그먼트**로 그대로 쓰인다
 * (`${storyId}/${seg}-${persona}.mp3` — tts/ttsHelpers.ts). 이전 `zStr`(max 1000, 형식 무검증)은
 * `a/b/c`를 허용해 무인증 호출자가 story-tts 버킷 임의 깊이에 쓸 수 있었다(service_role이라 RLS 우회).
 *
 * ⚠️ UUID 강제는 **틀린 처방**이다 — fetch 호출부 4곳으로 흘러드는 정상 값 5개 형태
 * (DB uuid · `q1pre-{uuid}` · `pre-{uuid}` · `story_{ts}_{rand}` · `"preview"`) 중 4개를 깨뜨린다.
 * 그중 질문 낭독은 **무료 구간**이라 절대룰 #6 대상이다(전수 목록은 securitySurface.test.ts).
 * 게다가 공격자는 UUID를 무한 생성할 수 있어 레이트리밋 우회는 그대로다.
 * 실제 취약점은 **경로 주입**이므로 경로 구분자·상대경로만 차단한다.
 * (레이트리밋 우회의 근본 해결은 per-user 축이 필요하고, 그건 프런트가 세션 JWT를 보내야 가능 — BACKLOG W5-1.)
 */
const storagePathSegment = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/, "storyId는 경로 구분자 없는 단일 세그먼트여야 합니다");

export const generateTtsBodySchema = z
  .object({
    storyId: storagePathSegment,
    pageNumber: z
      .union([z.number().int().min(0).max(50), z.literal("preview")])
      .optional(),
    persona: z.enum(["grandma", "grandpa", "mom", "dad", "child"]),
    /** page·question 전용. turn은 `bubbles`가 원본이라 여기 안 쓴다(아래 superRefine이 강제). */
    text: z.string().min(1).max(2000).optional(),
    kind: z.enum(["page", "question", "turn"]).default("page"),
    /**
     * [ADR-0041] turn 전용 — 한 턴의 버블 **전부**. 서버가 이걸로 합성 스크립트를 만든다.
     * 🔴 조인된 문자열을 클라이언트가 보내게 하지 않는 이유: 그러면 스크립트의 원본이
     *    클라이언트와 서버 둘이 되어 씨더 해시와 갈라진다. 원본은 `turnScript(bubbles)` 하나다.
     * 상한 8 = 실제 턴 최대(2~4)의 두 배 — 무한 스크립트로 합성비를 태우는 것만 막는다.
     */
    bubbles: z.array(z.string().min(1).max(2000)).min(1).max(8).optional(),
    // question kind 전용 — 같은 턴의 앞/뒤 버블 (smart 문맥 연기 + 문맥 포함 캐시 해시)
    prevText: z.string().max(2000).optional(),
    nextText: z.string().max(2000).optional(),
    /**
     * [보안 8단계 P0-4] 아이 실명. **캐시 네임스페이스 판정에만** 쓴다 —
     * 이 이름이 text에 들어 있으면 전역 q9/ 캐시를 쓰지 않는다(아래 isNameBearingText).
     * ⚠️ 절대 로그에 찍지 말 것(7단계 P1-13과 같은 이유).
     */
    childName: z.string().max(100).optional(),
  })
  .strip()
  /**
   * kind마다 필수 필드가 다르다. 판정은 `missingFieldForKind`(zod 밖 순수 함수)가 한다 —
   * 이 파일은 node 테스트도 typecheck도 못 보는 사각지대라 로직을 두면 안 된다(그 주석 참조).
   * ⚠️ 이 블록은 **generateTtsBodySchema에만** 붙는다. 다른 스키마엔 `kind`·`text`·`bubbles`가
   *    아예 없어서 붙는 순간 모든 요청이 400이 된다(2026-08-27에 실제로 그랬다).
   */
  .superRefine((v, ctx) => {
    const missing = missingFieldForKind(v.kind, v);
    if (missing) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [missing],
        message: missing === "bubbles" ? "bubbles required for turn kind" : "text required",
      });
    }
  });

export type StoryQuestionsBody = z.infer<typeof storyQuestionsBodySchema>;
export type StoryHintsBody = z.infer<typeof storyHintsBodySchema>;
export type ChatSummaryTitlesBody = z.infer<typeof chatSummaryTitlesBodySchema>;
export type GenerateStoryPagesBody = z.infer<typeof generateStoryPagesBodySchema>;

export function jsonBadRequest(message: string, details: Array<{ path: string; message: string }>): Response {
  return new Response(JSON.stringify({ error: "Invalid request body", message, details }), {
    status: 400,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export function responseFromZodError(zodError: z.ZodError): Response {
  const details = zodError.issues.map((issue) => ({
    path: issue.path.length ? issue.path.map(String).join(".") : "(root)",
    message: issue.message,
  }));
  const message = zodError.issues
    .map((issue) => `${issue.path.length ? issue.path.join(".") : "body"}: ${issue.message}`)
    .join("; ");
  return jsonBadRequest(message, details);
}
