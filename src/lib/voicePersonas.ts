// 읽어주기 페르소나 (프론트) — 엣지 _shared/tts/personas.ts 와 동일 5종 enum.
export type Persona = "grandma" | "grandpa" | "mom" | "dad" | "child";

export const PERSONA_UI: { key: Persona; label: string; emoji: string }[] = [
  { key: "grandma", label: "할머니", emoji: "👵" },
  { key: "grandpa", label: "할아버지", emoji: "👴" },
  { key: "mom", label: "엄마", emoji: "👩" },
  { key: "dad", label: "아빠", emoji: "👨" },
  { key: "child", label: "아이", emoji: "🧒" },
];
