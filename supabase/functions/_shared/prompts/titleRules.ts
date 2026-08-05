/**
 * titleRules.ts — 완주 팝업 제목 후보의 **기계 판정 규칙** 한 곳.
 *
 * 왜 테스트 밖으로 나왔나: 규칙이 `companionPalette.test.ts` 안에만 있으면, 편집장이 엑셀에서
 * 제목을 고칠 때 워크북이 같은 규칙을 **복제**해야 한다. 한글 자모 연산(endsWithEodo)까지 두 벌이
 * 되면 한쪽만 고쳤을 때 엑셀이 거짓말을 한다(gen_workbook.ts의 길이 경고가 같은 이유로 게이트와
 * 같은 숫자를 쓴다). 그래서 규칙은 여기 하나, 테스트와 워크북 게이트가 함께 import한다.
 *
 * ⚠️ 런타임 코드가 아니다 — 판정 전용이라 Edge 번들에 들어가지 않는다(import하는 쪽이 테스트·스크립트뿐).
 * 근거·기각 이력은 companionPalette.test.ts의 [제목 기준] 주석이 계속 원본이다.
 */

/** 제목 길이 측정용 표준 이름 — 실제 이름은 1~4음절이라 저작 시점의 기준값을 고정한다. */
export const NAME_STANDIN = "루비";

export const renderTitle = (t: string): string =>
  t.replace(/\{주인공:이가\}/g, `${NAME_STANDIN}가`).replace(/\{주인공[^}]*\}/g, NAME_STANDIN);

export const syllables = (t: string): number => renderTitle(t).replace(/[^가-힣]/g, "").length;

/** K4 — '-아/어도' 연결어미 종결인가. '도' 앞 음절이 받침 없는 ㅏㅐㅑㅒㅓㅔㅕㅖㅘㅙㅚㅝㅞ 계열일 때만.
 *  명사 '지도'(ㅣ)·'포도'(ㅗ)·'창고'는 걸리지 않는다 — 잡으려는 건 "떨려도·밀려와도·기우뚱해도". */
const EOMI_JUNGSEONG = [0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 14, 15];
function endsWithEodo(word: string): boolean {
  if (!/도$/.test(word) || word.length < 2) return false;
  const c = word.charCodeAt(word.length - 2);
  if (c < 0xac00 || c > 0xd7a3) return false;
  return (c - 0xac00) % 28 === 0 && EOMI_JUNGSEONG.includes(Math.floor((c - 0xac00) / 28) % 21);
}

/** K4 — 소리 내어 읽으면 문장이 끝나는가. 후보는 탭하면 낭독된다(StoryStudio.tsx). */
export function isFragment(title: string): boolean {
  const last = renderTitle(title).replace(/[!?~,.]/g, "").trim().split(/\s+/).pop() ?? "";
  return /(까지|에서|으며|면서|고서)$/.test(last) || endsWithEodo(last);
}

/** 부정·결핍어 — 편집장이 기각한 23개 중 9개에 있었고 채택 13개엔 0개였다.
 *  아이가 표지에서 만나는 첫 문장이므로 결핍이 아니라 앞으로 나아가는 말로 짓는다. */
export const NEGATIVE_WORDS = /(안 |못 |없|잃|혼자|않|말고|아니)/;

/** 제목 3개 한 세트의 기계 판정 — 테스트와 워크북 게이트가 같은 목록을 쓴다.
 *  세트 밖 규칙(테마 내 첫 어절 재사용·144개 완전중복)은 호출부가 전권을 들고 판정한다. */
export function checkTitleSet(titles: readonly string[]): string[] {
  const errs: string[] = [];
  if (titles.length !== 3) errs.push(`제목 ${titles.length}개 (3개여야)`);

  const named = titles.filter((t) => t.includes("{주인공"));
  if (named.length !== 1) errs.push(`이름 토큰 ${named.length}개 (정확히 1개여야)`);
  if (named[0]?.startsWith("{주인공")) {
    errs.push(`이름이 선두다 — 소유격 대신 [역할] {주인공} 형태로: "${named[0]}"`);
  }
  if (!titles.some((t) => !t.includes("{주인공"))) errs.push("무슬롯 제목 없음");

  for (const t of titles) {
    if (isFragment(t)) errs.push(`말이 끝나지 않는 제목: "${t}"`);
    const n = syllables(t);
    if (n < 6 || n > 11) errs.push(`${n}음절 (6~11 벗어남): "${t}"`);
    if (NEGATIVE_WORDS.test(t)) errs.push(`부정·결핍어: "${t}"`);
    if (t.includes("!")) errs.push(`느낌표 — "유치하다" 판정으로 금지: "${t}"`);
    if (t.includes("—") || t.includes("–")) errs.push(`대시(voice-bible K1): "${t}"`);
    if (t.includes("{이름")) errs.push(`북 필드에 아이 이름 토큰: "${t}"`);
    for (const w of ["선택", "골라", "무서", "안도감"]) {
      if (t.includes(w)) errs.push(`금지어 ${w}: "${t}"`);
    }
  }
  if (new Set(titles.map((t) => t.split(/\s+/)[0])).size !== 3) errs.push("세트 내 첫 어절 중복");
  return errs;
}
