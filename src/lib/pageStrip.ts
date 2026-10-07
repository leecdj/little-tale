/**
 * 페이지 스트립의 순수 계산 계층 — 책을 **칸(cell) 목록**으로 편다.
 *
 * ## 왜 바가 아니라 칸인가 (2026-08-04 재설계)
 * 앞선 구조는 12px 알약 바 셋(삽화 진행 · 본문 위치 · 부록 위치)이었다. 문제는 색도 거리도
 * 아니었다 — **얇은 선을 탭하면 페이지가 바뀐다는 신호가 아이에게 없다.** 그건 비디오
 * 스크러버를 아는 성인의 유추다. 그리고 목적지가 숫자(`7쪽`)라 어디로 가는지도 모른다.
 * 아이는 "7쪽"이 아니라 **"공룡 나오는 데"**로 기억한다.
 *
 * 그래서 목적지를 **그림**으로 만든다. 칸 하나 = 페이지 하나, 탭하면 거기로. 설명이 필요 없다.
 * 덤으로 진행(지나온 칸)·생성(빈 칸이 채워짐)·잠금(접힌 칸)·부록(다른 칸)이 **한 줄**에 다 산다
 * — 바 3개와 안내 텍스트 1줄이 이 하나로 대체된다.
 *
 * ## 잠긴 쪽을 접는 이유
 * 미결제는 그려진 그림이 무료 4장뿐이라, 26칸을 다 늘어놓으면 21칸이 자물쇠다. 그 "자물쇠 벽"은
 * 아이에겐 좌절이고 화면은 다시 복잡해진다. 잠긴 구간을 **한 칸**으로 접으면 미결제 스트립은
 * 8칸 = 스크롤 0이 되고, 결제하면 칸이 펼쳐진다.
 *
 * ⚠️ 여기 나오는 페이지 번호는 **스토리 페이지**다 — flip 인덱스가 아니다.
 *    데스크탑은 본문 1페이지 = 2리프이므로 변환은 `previewFlipIndex.ts`가 한다.
 *
 * ⚠️ 본문 페이지 수·부록 장수는 **인자**다. 상수를 읽지 않는다 — 본문이 20장이든 15장이든
 *    같은 식이 성립해야 한다(부록 스펙 S11 "부록 코드에 본문 페이지 수 하드코딩 0건").
 */

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * 스트립의 한 칸. **모든 칸이 `page`를 갖는다 — 칸 하나 = 목적지 하나**가 이 컴포넌트의 문법이다.
 *
 * 🔴 `locked-appendix`만 page가 없었다(결정 A-1 · 2026-08-04 — "잠긴 곳으로 밀어넣고 나서
 *    사라고 하면 막다른 길이 된다"). **그 전제가 뒤집혔다**(편집장 지시 2026-08-14): 그때
 *    잠긴 쪽은 정말 막다른 길이었지만, 지금 그 쪽은 아이의 낱말 다섯 + 장마다 다른 데모 +
 *    결제 버튼을 가진 **완성된 CTA 화면**(`AppendixLockedCard`)이다. 안내 팝업을 따로 띄우면
 *    같은 말을 두 번 하고, 아이는 자기가 누른 칸으로 **가지 못한** 채 모달을 닫는다.
 *    → 이제 잠긴 낱말놀이 칸도 **그 자리로 데려간다.** 파는 일은 도착한 화면이 한다.
 */
export type StripCell =
  /** 표지 — 스토리 페이지 0. */
  | { kind: "cover"; page: 0 }
  /** 열려 있는 본문 한 쪽. */
  | { kind: "page"; page: number }
  /** 접힌 잠긴 본문 `count`장. `page` = 실제로 보낼 곳 = 첫 잠긴 쪽(= CTA 게이트). */
  | { kind: "locked-pages"; page: number; count: number }
  /**
   * 열려 있는 낱말놀이 한 칸.
   *
   * 🔴 `slot`은 **뒤장 통산 번호**다 — 낱말놀이 안에서의 1·2가 아니다(스펙 §13.1로 순서가
   *    뒤집힌 뒤로는 둘이 갈린다). 속마음 질문이 앞에 서는 구성에서 낱말놀이 칸은 뒤장
   *    **3·4번째**이고, 그래서 배지 숫자·조각색이 스트립에서 1,2,3,4로 이어진다.
   *    🔴 낱말놀이 쪽 자신의 마크도 **같은 통산 번호**를 말한다(스펙 §13.3 · 편집장 2026-10-02
   *       「하나 시스템으로 보이게」 — `BackMatterMark`). 종전에 둘이 자[尺]가 달랐던 것이
   *       그 판정으로 사라졌다.
   */
  | { kind: "appendix"; page: number; slot: number }
  /** 접힌 잠긴 낱말놀이 `count`칸. `page` = 첫 잠긴 슬롯 = 그 자리의 CTA 화면. */
  | { kind: "locked-appendix"; page: number; count: number }
  /**
   * 열려 있는 토론 한 칸(「속마음 질문 2 + 낱말놀이 2」 · VITE_BOOK_TALK). 뒤장의 **맨 앞**에
   * 선다(스펙 §13.1 — 「책은 대화로 시작해 놀이로 끝난다」). 낱말놀이가 그 뒤를 잇는다.
   *
   * 🔴 `slot`은 **뒤장 전체에서 몇 번째**다. 뒤장은 여전히 4장이고(속마음 질문 2 + 낱말놀이 2)
   *    그 4장은 **하나의 여정**이다. 토론 쪽 자신이 **상단 왼쪽** 진행 기호에 1/4·2/4를 그리므로
   *    (`buildTalkLeaves`의 `position = backOffset + i + 1`, 지금 `backOffset`은 0) 스트립도
   *    같은 숫자를 말해야 두 화면이 한 번호를 가르친다. 덤으로 숫자가 1,2,1,2로 겹쳐
   *    「칸 하나 = 목적지 하나」(이 파일 머리말)가 깨지는 것도 막는다.
   */
  | { kind: "talk"; page: number; slot: number };

export type StripInput = {
  storyPageCount: number;
  freePreviewPages: number;
  hasPaid: boolean;
  /** 0이거나 `appendixEntry`가 없으면 낱말놀이 칸 자체가 안 생긴다. */
  appendixCount?: number;
  /**
   * **뒤장이 시작되는 스토리 페이지**(= storyPageCount + 1). 이름은 부록이 뒤장의 전부였던
   * 시절에서 왔다 — 지금은 낱말놀이·토론 **둘의 공통 진입 쪽**이라, 낱말놀이가 0칸인 구성
   * (`appendixCount: 0 + talkCount: N`)에서도 반드시 넘겨야 한다. 안 넘기면 토론 칸도 안 생긴다.
   *
   * ⚠️ **낱말놀이가 시작되는 쪽이 아니다**(스펙 §13.1 이후). 토론이 `talkCount`장 앞에 서므로
   *    낱말놀이 첫 칸은 `appendixEntry + talkCount`다 — 그 환산은 이 파일이 한다. 호출부가
   *    낱말놀이 쪽을 직접 넘기면 토론 칸이 본문 위로 겹쳐 단조 증가가 깨진다.
   */
  appendixEntry?: number;
  /** 무료로 열려 있는 낱말놀이 칸 수(스펙 D8 = 1). */
  freeAppendixSlots?: number;
  /**
   * 토론 칸 수(「속마음 질문 2 + 낱말놀이 2」면 2 · 스펙 §13.1). 뒤장 **맨 앞**에 선다.
   * ⚠️ 없거나 0이면 토론 칸이 **하나도** 안 생긴다 — 플래그 OFF 경로는 종전과 완전히 같다
   *    (낱말놀이가 `appendixEntry`에서 그대로 시작한다 — 아래 `talkCount` 0의 산술).
   */
  talkCount?: number;
};

/**
 * 책 → 칸 목록. 왼쪽부터 표지 · 열린 본문 · (접힌 잠긴 본문) · **토론** · 열린 낱말놀이 ·
 * (접힌 잠긴 낱말놀이).
 *
 * 🔴 **뒤장 순서가 뒤집혔다**(스펙 §13.1 · 편집장 2026-10-01 23:0x — 「부록에서 속마음 질문이
 *    먼저 오고 그다음 단어가 나오도록」). 토론 칸이 뒤장 1·2, 낱말놀이가 3·4다. 플래그 OFF는
 *    `talkCount`가 0이라 **산술이 종전과 같은 값을 낸다**(낱말놀이가 `appendixEntry`부터, 슬롯
 *    번호도 1부터) — 리터럴로 고정한 테스트가 그 무변경의 자[尺]다(`pageStrip.test.ts`).
 *
 * 불변식: `page`를 가진 칸은 **왼쪽에서 오른쪽으로 단조 증가**한다. `activeCellIndex`의 스캔이
 * 이 순서에 기댄다.
 */
export function buildStrip(input: StripInput): StripCell[] {
  const storyPageCount = Math.max(0, input.storyPageCount);
  const appendixCount = Math.max(0, input.appendixCount ?? 0);
  const freeAppendixSlots = clamp(input.freeAppendixSlots ?? 0, 0, appendixCount);

  const cells: StripCell[] = [{ kind: "cover", page: 0 }];

  const openPages = input.hasPaid
    ? storyPageCount
    : clamp(input.freePreviewPages, 0, storyPageCount);
  for (let p = 1; p <= openPages; p++) cells.push({ kind: "page", page: p });

  const lockedPages = storyPageCount - openPages;
  if (lockedPages > 0) {
    // 보낼 곳은 첫 잠긴 쪽 — `resolveJumpTarget`·`shouldOpenPaywallOnNext`와 같은 자리(CTA 게이트).
    cells.push({ kind: "locked-pages", page: openPages + 1, count: lockedPages });
  }

  /*
    뒤장 — **토론이 먼저, 낱말놀이가 나중**(스펙 §13.1). 둘 다 `appendixEntry`에서 출발점을
    계산하므로 쪽 번호는 계속 늘어난다(단조 증가 불변식 유지).

    ⚠️ `talkCount`가 0이면(플래그 OFF) 아래 두 블록의 산술이 **종전 그대로**다 — 낱말놀이가
       `appendixEntry`부터 서고 슬롯 번호도 1부터다. 순서를 뒤집은 커밋이 OFF 경로를 한 칸도
       움직이지 않는 이유가 그것이다.
  */
  const talkCount = Math.max(0, input.talkCount ?? 0);
  if (talkCount > 0 && input.appendixEntry !== undefined) {
    for (let s = 1; s <= talkCount; s++) {
      cells.push({ kind: "talk", page: input.appendixEntry + s - 1, slot: s });
    }
  }

  if (appendixCount > 0 && input.appendixEntry !== undefined) {
    /*
      낱말놀이는 토론 **뒤**에서 시작한다. 쪽과 번호에 `talkCount`를 더하는 것이 이 커밋의
      전부다 — `slot`은 여전히 **뒤장 통산**이라 스트립 배지가 1,2,3,4로 이어지고
      (`StripCell`의 `appendix` 주석), 쪽은 토론 2장을 지난 자리다.
      ⚠️ 열린 슬롯 수가 아니라 **토론 총 장수**를 더한다: 번호도 쪽도 책의 구조이지 결제
         상태가 아니다(토론은 결제본에만 붙으므로 실제로 갈릴 일도 없다).
    */
    const entry = input.appendixEntry + talkCount;
    const openSlots = input.hasPaid ? appendixCount : freeAppendixSlots;
    for (let s = 1; s <= openSlots; s++) {
      cells.push({ kind: "appendix", page: entry + s - 1, slot: talkCount + s });
    }
    const lockedSlots = appendixCount - openSlots;
    // 보낼 곳은 **첫 잠긴 슬롯** — 열린 슬롯 바로 다음 쪽이 그 장의 CTA 화면이다.
    if (lockedSlots > 0) cells.push({ kind: "locked-appendix", page: entry + openSlots, count: lockedSlots });
  }

  return cells;
}

/**
 * 지금 읽는 쪽이 어느 칸인가. 접힌 칸 안에 있으면 그 접힌 칸을 가리킨다
 * (미결제가 CTA 게이트 쪽에 서 있는 경우 = "여기부터 잠김" 자리).
 *
 * 어느 칸에도 못 미치면 0(표지) — 칸 목록은 항상 표지로 시작하므로 빈 결과가 없다.
 */
export function activeCellIndex(cells: readonly StripCell[], currentPage: number): number {
  let active = 0;
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    if (cell.kind === "locked-appendix") {
      /*
        접힌 잠금 칸도 **그 구간에 서 있으면 눌린 것으로 표시한다**(2026-08-05). 종전엔 그냥
        건너뛰어서, 잠긴 슬롯 2를 펼치고 있는데 스트립은 **슬롯 1**을 가리켰다 — 아이가 보는
        위치와 스트립이 말하는 위치가 달랐다. `locked-pages`가 이미 같은 상황을 "여기부터
        잠김" 칸으로 표시한다(이 함수 머리말) — 그 규칙을 맞춘다.

        ⚠️ **구간 밖까지 삼키지 않는다.** 잠긴 슬롯은 `page`부터 `count`장뿐이다. 범위를 안 두면
           책 밖의 쪽 번호(계산 사고·복원 중간 상태)까지 이 칸으로 빨려 들어가
           "마지막 page 칸에 머문다"는 기존 계약이 깨진다.
        ⚠️ `break`하지 않고 `continue`다. 종전 근거는 "이 칸이 스트립의 마지막"이었는데,
           §13.1로 순서가 뒤집혀 **다시** 마지막이 됐다(토론이 앞으로 갔다). 그래도 `continue`를
           되돌리지 않는다 — 뒤에 무엇이 오든 맞는 식이고(뒤 칸은 `page > currentPage`로 break),
           이 자리가 「뒤에 칸이 올 수 있다」는 가정을 한 번 틀린 자리이기 때문이다.
           (실제로 둘이 같은 책에 함께 서지는 않는다 — 미결제 책에는 토론이 안 붙는다.)
      */
      if (currentPage >= cell.page && currentPage < cell.page + cell.count) active = i;
      continue;
    }
    if (cell.page > currentPage) break;
    active = i;
  }
  return active;
}

/**
 * 탭한 쪽으로 실제로 보낼 곳.
 *
 * 미결제가 잠긴 쪽을 요청하면 **본문 깊숙이 밀어넣지 않고 CTA 게이트 쪽**으로 보낸다 —
 * 기존 `shouldOpenPaywallOnNext` 정책(마지막 무료 다음 장이 CTA)과 같은 자리다.
 *
 * 스트립의 칸은 이미 안전한 목적지만 갖고 있어 보통은 통과 함수지만, 결제 상태가 렌더 사이에
 * 뒤집히는 창(결제 직후 등)에서 마지막 방어선이 된다.
 */
export function resolveJumpTarget(
  requestedPage: number,
  freePreviewPages: number,
  hasPaid: boolean,
): number {
  if (hasPaid) return requestedPage;
  if (requestedPage > freePreviewPages) return freePreviewPages + 1;
  return requestedPage;
}
