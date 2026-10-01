import type { TalkLine } from "./talkTypes.ts";
/** `_shared/koreanJosa.ts`의 FE 미러(부록 parentTalk.ts와 같은 관례 — 비한글은 받침형 폴백). */
function batchim(name: string): boolean {
  const c = name.charCodeAt(name.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return true;
  return (c - 0xac00) % 28 !== 0;
}
const PAIRS: Record<string, [string, string]> = { 이가: ["이", "가"], 이는: ["은", "는"], 을를: ["을", "를"], 이도: ["이도", "도"] };
export function fillHero(text: string, heroName: string): string {
  const name = heroName.trim();
  if (!name) return text.replace(/\{주인공(?::[가-힣]+)?\}\s*/g, "").replace(/\s{2,}/g, " ").trim();
  const b = batchim(name);
  return text.replace(/\{주인공(?::([가-힣]+))?\}/g, (_, key?: string) => {
    if (!key) return name;
    const pair = PAIRS[key];
    return pair ? name + (b ? pair[0] : pair[1]) : name;
  });
}
/** 한 줄 → 평문(TTS·게이트·테스트용). {q}는 저작 때 이미 “ ”를 품는다 — 여기서 덧씌우지 않는다. */
export function lineToText(line: TalkLine, heroName: string): string {
  return fillHero(line.map((p) => (typeof p === "string" ? p : p.q)).join(""), heroName);
}
