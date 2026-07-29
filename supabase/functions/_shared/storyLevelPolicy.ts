/**
 * storyLevelPolicy.ts — 연령 레벨은 **서버가 확정한다** (보안 감사 P1-8).
 *
 * 무엇이 문제였나
 *   `storyLevel`은 요청 본문 값(`z.enum(["sprout","strong"]).default("sprout")`)이고,
 *   서버가 그대로 신뢰했다. 그런데 이 값이 **비용 경로를 가른다**:
 *     - `story-questions:127`  `companionNative = companionOn && storyLevel === "sprout"`
 *       → sprout은 저작 팔레트 결정론 조립으로 **LLM 0콜**, strong은 gpt-4o 경로
 *     - `chat-summary-titles`  sprout 0콜 vs strong 최대 7콜(analyzer 3 + main 3 + repair 1)
 *   즉 무인증 호출자가 `"storyLevel":"strong"` 한 줄로 **0콜을 최대비용 경로로 바꿀 수 있었다.**
 *
 *   제품은 4~8세 **sprout 단일 경험**이고 UI에 레벨 선택이 없다(ADR-0013).
 *   strong은 백엔드 코드에만 park돼 있는데, **서버에서는 park되어 있지 않았다** —
 *   공격자가 고를 수 있는 최대비용 경로로 살아 있었다(절대룰 #5의 사각지대).
 *
 * 왜 스키마에서 "strong"을 지우지 않는가
 *   지우면 그 값을 보내는 요청이 400이 된다. 잔존 백엔드 분기는 flag-OFF 롤백 경로와 코드를
 *   공유하므로(ADR-0018) 타입·분기는 그대로 두고, **런타임 값만 서버가 확정**한다.
 *   분기 삭제는 별도 cleanup 과제다.
 *
 * ⚠️ 재개 스위치를 두지 않는다
 *   초안에는 `STORY_LEVEL_STRONG_ENABLED` 탈출구가 있었으나 제거했다 —
 *   ADR-0018이 strong을 **영구 폐기**하고 "재개 계획 없음"을 명시했다(ADR-0013의 park 종료).
 *   제품이 방금 닫은 옵션을 코드로 되살리면 ADR과 코드가 어긋난다.
 *   감사 처방도 "서버 상수 고정"이지 스위치가 아니었다.
 */
export type StoryLevel = "sprout" | "strong";

/** 요청 값과 무관하게 항상 "sprout". 인자를 남긴 이유는 호출부에서 "무엇을 무시했는지" 보이게 하려는 것. */
export function resolveStoryLevel(_requested: unknown): StoryLevel {
  return "sprout";
}
