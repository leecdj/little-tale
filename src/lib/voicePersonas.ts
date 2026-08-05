// 읽어주기 페르소나 (프론트) — 엣지 _shared/tts/personas.ts 와 동일 5종 enum.
export type Persona = "grandma" | "grandpa" | "mom" | "dad" | "child";

/**
 * 화면 노출 순서 = 이 배열 순서(피커 그리드·캐러셀 순환·기본 선택 전부 여기서 파생).
 * [2026-08-05 편집장 결정] 엄마 · 아빠 · 할머니 · 할아버지 · 아이 — 가장 많이 읽어주는
 * 사람을 앞에 둔다. 첫 항목이 기본 목소리가 되므로(PreviewStory `DEFAULT_PERSONA`)
 * 순서를 바꾸면 **처음 들리는 목소리도 바뀐다**.
 * ⚠️ Edge `_shared/tts/personas.ts`의 `PERSONAS`는 검증용 집합이라 순서가 무관하다 —
 *    여기 순서를 저쪽에 맞춰 되돌리지 말 것.
 */
export const PERSONA_UI: { key: Persona; label: string }[] = [
  { key: "mom", label: "엄마" },
  { key: "dad", label: "아빠" },
  { key: "grandma", label: "할머니" },
  { key: "grandpa", label: "할아버지" },
  { key: "child", label: "아이" },
];

/** 기본 목소리 = 노출 순서의 첫 항목. 하드코딩하면 순서와 어긋난다. */
export const DEFAULT_PERSONA: Persona = PERSONA_UI[0].key;
