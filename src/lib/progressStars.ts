export type StarState = "done" | "current" | "upcoming";

/** total개 별 중 current(1-based)까지의 상태 배열. current는 [1,total]로 클램프. */
export function starStates(total: number, current: number): StarState[] {
  const t = Math.max(0, Math.floor(total));
  if (t === 0) return [];
  const c = Math.min(Math.max(1, Math.floor(current)), t);
  return Array.from({ length: t }, (_, i) =>
    i < c - 1 ? "done" : i === c - 1 ? "current" : "upcoming",
  );
}
