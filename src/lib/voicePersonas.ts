// 읽어주기 페르소나 (프론트) — 엣지 _shared/tts/personas.ts 와 동일 5종 enum.
export type Persona = "grandma" | "grandpa" | "mom" | "dad" | "child";

export const PERSONA_UI: { key: Persona; label: string }[] = [
  { key: "grandma", label: "할머니" },
  { key: "grandpa", label: "할아버지" },
  { key: "mom", label: "엄마" },
  { key: "dad", label: "아빠" },
  { key: "child", label: "아이" },
];
