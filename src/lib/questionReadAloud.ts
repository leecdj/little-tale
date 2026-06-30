// 질문 읽기 토글 기본값 — Sprout(4-6, 글 못 읽음)=ON, Strong(6-8)=OFF.
export function defaultReadAloud(level: "sprout" | "strong"): boolean {
  return level === "sprout";
}
