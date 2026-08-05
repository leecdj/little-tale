/**
 * titleRules.ts — 완주 팝업 제목·요약의 **기계 판정 규칙** 한 곳.
 *
 * 왜 테스트 밖으로 나왔나: 같은 규칙이 세 테스트 파일에 복제돼 있었고, 편집장 편집으로 규칙이
 * 바뀌자 세 곳을 다 고쳐야 했다. 규칙은 여기 하나, 소비부가 import한다.
 *
 * **현재 소비부는 테스트 3곳뿐이다** — companionPalette.test · companionBook.test · companionBookRun.test.
 * 워크북(`scripts/apply_book_workbook.ts`)은 이 규칙을 쓰지 않는다: 책 워크북은 page 본문만
 * `check_book_prose.ts`로 검증하고, 챗 워크북 EDITABLE_SLOTS에 titles·summaries가 없다.
 * 엑셀에서 제목을 고치는 흐름이 생기면 그때 여기를 import하면 된다 — **지금은 연동돼 있지 않다.**
 *
 * ⚠️ 런타임 코드가 아니다 — 판정 전용이라 Edge 번들에 들어가지 않는다.
 *
 * ── [2026-08-05 편집장 전수 편집으로 규칙 교체] ────────────────────────────────
 * 앞선 규칙은 36후보 선택에서 **역산**한 것이었다. 그 뒤 편집장이 144개를 전수로 다시 쓰면서
 * 그중 다섯이 반증됐다. 내가 추론한 규칙보다 편집장이 실제로 쓴 문장이 우선한다:
 *
 *   폐기 · 이름 토큰 1개 + 호칭 맨 뒤 → 편집분 전체에 `{주인공}`이 **0건**이다.
 *                                     그 자리엔 "아기 토끼·꼬마 요정" 같은 이야기 인물이 온다.
 *   폐기 · 6~11음절            → 질문형이 길다("대롱대롱 매달린 인형을 구할 수 있을까?" 16음절)
 *   폐기 · 느낌표 금지          → 5건 사용("토끼야, 집으로 가자!")
 *   폐기 · 부정·결핍어 금지      → "주인 없는 돗자리의 비밀" · "날지 못하는 무당벌레를 도와줘!"
 *   폐기 · 조각 종결 금지        → "반짝이는 조명 아래에서"
 *   폐기 · 세트 내 첫 어절 비중복 → 핵심 명사 반복이 이 작법의 성질이다
 *                                ("아기 토끼는 집을 찾을 수 있을까?" / "아기 토끼의 집을 찾아서")
 *
 * 대신 편집장이 문서로 준 3칸 작법에서 **새 계약 하나**가 나왔다 —
 *   ① 질문형(목표·위치·장소를 묻고 결말은 숨긴다) ② 일반형("~를 찾아서" · 사물 명사구)
 *   ③ 오브젝트·모험형("{인물}의 {오브젝트}" · "{장소} 모험")
 * 이 중 **①이 세트마다 반드시 하나** 있어야 한다(편집분 48/48 충족). 결과형("~한 날")은
 * 스포일러라 테마당 1개까지인데, 코드가 "결과형"을 판정할 수 없어 이건 사람 몫으로 남긴다.
 * ────────────────────────────────────────────────────────────────────────────
 */

/** 길이 측정용 표준 이름 — 요약에는 아직 토큰이 있어 렌더가 필요하다(제목에는 없다). */
export const NAME_STANDIN = "루비";

export const renderTitle = (t: string): string =>
  t.replace(/\{주인공:이가\}/g, `${NAME_STANDIN}가`).replace(/\{주인공[^}]*\}/g, NAME_STANDIN);

export const syllables = (t: string): number => renderTitle(t).replace(/[^가-힣]/g, "").length;

/** 제목 하나의 판정 — 세트 규칙은 checkTitleSet이 따로 본다. */
function checkTitle(t: string): string[] {
  const errs: string[] = [];
  const n = syllables(t);
  // 상한은 편집장 최장 제목(16음절)에 맞춘다. 더 길면 후보 칩에서 줄이 넘어간다.
  if (n < 6 || n > 16) errs.push(`${n}음절 (6~16 벗어남): "${t}"`);
  // 제목엔 아이 캐릭터 이름이 들어가지 않는다 — 편집장 전수 편집의 결과다.
  if (t.includes("{주인공")) errs.push(`제목에 주인공 토큰: "${t}"`);
  if (t.includes("{이름")) errs.push(`북 필드에 아이 이름 토큰: "${t}"`);
  if (t.includes("—") || t.includes("–")) errs.push(`대시(voice-bible K1): "${t}"`);
  for (const w of ["선택", "골라", "무서", "안도감"]) {
    if (t.includes(w)) errs.push(`금지어 ${w}: "${t}"`);
  }
  return errs;
}

/** 제목 3개 한 세트의 기계 판정 — 소비부(테스트 3곳)가 같은 목록을 쓴다.
 *  세트 밖 규칙(144개 완전중복)은 호출부가 전권을 들고 판정한다. */
export function checkTitleSet(titles: readonly string[]): string[] {
  const errs: string[] = [];
  if (titles.length !== 3) errs.push(`제목 ${titles.length}개 (3개여야)`);
  // 질문형 최소 1개 — 결말을 숨겨 아이가 넘겨보게 만드는 자리다(편집장 작법 Step2·Step3).
  if (!titles.some((t) => t.trim().endsWith("?"))) {
    errs.push(`질문형 없음 — 셋 중 하나는 물음표로 끝나야 한다: ${titles.join(" / ")}`);
  }
  for (const t of titles) errs.push(...checkTitle(t));
  return errs;
}

// ── 요약(완주 팝업 본문) 판정 ──────────────────────────────────────────────
//  ⚠️ 요약↔책 산문 어긋남은 **테스트로 못 잡는다**(2026-08-05 실측: 옛 요약 어휘 커버리지 35~78%,
//  새 요약 50~81%로 분포가 겹쳐 단일 임계값이 오탐·누락을 동시에 낸다). 걸 수 있는 건 형식뿐이다.
//  커플링("산문을 재저작하면 summaries도 함께")은 companionPalette.ts의 타입 주석이 원본.

/** 요약 하나의 기계 판정. 이름 토큰은 **요약에는 남아 있다** — 제목과 다르다. */
export function checkSummary(summary: string): string[] {
  const errs: string[] = [];
  const len = summary.replace(/\{[^}]*\}/g, NAME_STANDIN).length;
  if (len < 85 || len > 130) errs.push(`요약 ${len}자 (85~130 벗어남)`);
  if (!/그림책이 됐어\.$/.test(summary)) errs.push(`요약 마무리 문형 이탈: "${summary.slice(-20)}"`);
  if (summary.split(/[.!?…]/).filter((x) => x.trim()).length > 6) errs.push("요약 6세그먼트 초과");
  if (!summary.includes("{주인공")) errs.push("요약에 주인공 토큰이 없다 — 아이 캐릭터가 사라진다");
  if (summary.includes("{이름")) errs.push("요약에 아이 이름 토큰");
  if (summary.includes("—") || summary.includes("–")) errs.push("요약 대시(voice-bible K1)");
  return errs;
}
