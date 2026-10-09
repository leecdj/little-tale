/**
 * 부록 활동 ↔ 무대를 잇는 **작은 외부 스토어**.
 *
 * ⚠️ 왜 React 상태(`useState` in `PreviewStory`)가 아닌가 — **실측으로 배웠다**(2026-08-04):
 *   상위 상태가 바뀌면 `buildAppendixLeaves`가 새 배열을 만들고, 그게 `HTMLFlipBook`의
 *   자식 교체로 이어져 **react-pageflip이 DOM을 뒤엎는다**. 리프는 남아 있는데 그 안의
 *   요소가 `width:0`으로 죽었다(스피커 버튼이 사라짐).
 *   같은 뿌리의 사고가 이 레포에 이미 둘 있다 — 회전 크래시(2026-07-18)·배경 소실(2026-08-04).
 *
 * 외부 스토어를 쓰면 **구독한 컴포넌트만** 리렌더된다. 플립북 자식 배열은 그대로다.
 *
 * 상태는 세션 한정이고 영속하지 않는다(스펙 비목표 — 재방문 시 초기화).
 */
import { useSyncExternalStore } from "react";
import { trackFunnel } from "@/lib/funnelClient";
import { APPENDIX_SLOTS } from "@/lib/appendix/appendixJourney";

type State = {
  /**
   * 장마다 **지금 찾고 있는 낱말** — 그 자리가 무대에서 빈다.
   *
   * ⚠️ 전역 하나로 두면 **안 보이는 장이 덮어쓴다.** react-pageflip은 리프를 전부 DOM에
   *    상주시키므로 슬롯 2의 활동도 마운트돼 있고, 그쪽이 쓴 값이 슬롯 1의 무대에 나타난다.
   *    종전엔 `active`(펼쳐진 장인가) 인자가 그걸 막았는데, 자동재생을 없애면서 그 인자도
   *    사라졌다 — 이제 **버스가 장을 구분**해서 같은 사고를 구조로 막는다.
   */
  activeWordBySlot: Record<number, string | null>;
  /**
   * **슬롯별로** 모은 낱말 id.
   *
   * 🔴 종전엔 전역 배열 하나였다(`solvedWordIds`). 그러면 슬롯 1에서 다섯을 다 모은 아이가
   *    슬롯 2를 펼쳤을 때 **다섯 칸이 이미 꽉 차 있다** — 편집장 지적 2026-08-06
   *    ("왜 사전에 사진이 선택되어 있는 거야, 저 5칸에는 아무 사진도 없어야지").
   *    그 줄은 이 장의 **진행 표시**인데 지난 장의 기록을 보여주고 있었다.
   *    이제 장마다 제 줄을 갖고, 각 장은 빈 다섯 칸에서 시작한다.
   */
  solvedWordsBySlot: Record<number, string[]>;
  solvedSlots: number[];
  /**
   * 부록 목소리가 **지금 나고 있는가** — 읽는 화면 BGM이 이걸 보고 물러선다.
   *
   * 왜 여기 사는가: 부록 오디오는 리프 안쪽 컴포넌트(`useAppendixAudio`)가 울리는데
   * BGM은 `PreviewStory`가 쥐고 있다. 사이에 props를 놓으면 상위 상태가 바뀌고,
   * 그러면 플립북 자식 배열이 교체돼 리프가 죽는다(이 파일 머리말의 사고). 버스가 유일한 길이다.
   *
   * 종전엔 `ducked: readAloudPlaying`뿐이라 **낱말 소리와 배경음악이 그대로 겹쳤다**
   * (사용자 보고 2026-08-05 "부록 소리도 나오고 노래도 같이 겹쳐진다").
   */
  voicePlaying: boolean;
};

let state: State = { activeWordBySlot: {}, solvedWordsBySlot: {}, solvedSlots: [], voicePlaying: false };
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** 그 장에서 지금 찾는 낱말 — 무대는 그 자리를 비운다. */
export function setActiveWord(slot: number, id: string | null): void {
  if ((state.activeWordBySlot[slot] ?? null) === id) return;
  state = { ...state, activeWordBySlot: { ...state.activeWordBySlot, [slot]: id } };
  emit();
}

/** 그 장이 지금 찾고 있는 낱말. 없으면 null. */
export function activeWordIn(s: Pick<State, "activeWordBySlot">, slot: number): string | null {
  return s.activeWordBySlot[slot] ?? null;
}

/**
 * 맞힌 낱말 — 그 **장의** 자리에 그림이 든다. 같은 낱말을 다시 맞혀도 한 번만 센다.
 *
 * ⚠️ 슬롯을 반드시 넘긴다(위 `solvedWordsBySlot` 주석) — 안 그러면 다음 장이 지난 장의
 *    기록을 제 진행으로 보여준다.
 */
export function markWordSolved(slot: number, id: string): void {
  const cur = state.solvedWordsBySlot[slot] ?? [];
  if (cur.includes(id)) return;
  state = { ...state, solvedWordsBySlot: { ...state.solvedWordsBySlot, [slot]: [...cur, id] } };
  persist(boundStoryId);
  emit();
}

/** 그 장에서 지금까지 모은 낱말. 없으면 빈 배열 — 장은 늘 빈 다섯 칸에서 시작한다. */
export function solvedWordsIn(s: Pick<State, "solvedWordsBySlot">, slot: number): readonly string[] {
  return s.solvedWordsBySlot[slot] ?? [];
}

/**
 * 슬롯을 끝까지 풀었다 — 무대가 한 단계 자라고 지도가 나타난다.
 *
 * 🔴 **계측이 여기 사는 이유**(감사 ANL-P0-003 · 2026-08-06): 완주를 기록하는 자리가
 *    이 함수 하나뿐이라(듣고 찾기·뜻 알기·글자 쌓기·질문하기가 전부 여기로 온다),
 *    각 활동에 흩뿌리면 새 활동을 만들 때마다 빠뜨린다. **진실이 한 곳이면 계측도 한 곳.**
 * ⚠️ `trackFunnel`은 세션 1회 가드라 슬롯별로 안 갈린다 — 그건 의도다(단계 이름에 슬롯
 *    번호를 실으면 목록이 폭발한다). 여기서 세는 것은 "한 장이라도 끝냈나"와 "끝까지 갔나".
 *
 * `slotCount`는 **이 책에 실제로 선 장 수**다(「낱말놀이 2 → 토론 2」가 접으면 2).
 * 없으면 종전(`APPENDIX_SLOTS.length` = 4) — 인자 없는 호출부는 한 글자도 안 바뀐다.
 */
export function markSlotSolved(slot: number, slotCount: number = APPENDIX_SLOTS.length): void {
  if (state.solvedSlots.includes(slot)) return;
  state = { ...state, solvedSlots: [...state.solvedSlots, slot] };
  /* [2026-10-09 정합 감사] **실제 책에서만 센다.** 랜딩 샘플북(`magic-s3B` 같은 id)·책 없는 시연이
     같은 버스를 써서, 산 사람의 부록 사용을 재려던 이 칸이 7일 649건으로 방문 수에 맞먹게 부풀어 있었다. */
  if (isRealStoryId(boundStoryId)) {
    trackFunnel("appendix_slot_cleared");
    // 마지막 장까지 갔다 = 이 책의 낱말놀이가 하나의 여정으로 성립했다는 유일한 증거(2장이면 2장).
    if (state.solvedSlots.length >= slotCount) trackFunnel("appendix_finished");
  }
  persist(boundStoryId);
  emit();
}

/**
 * 부록 목소리 재생 상태 — BGM 더킹의 유일한 신호(위 `voicePlaying` 주석).
 *
 * ⚠️ 소리를 내는 훅 인스턴스가 여럿이라 **카운터**로 센다. 불리언이면 두 목소리가 겹쳤을 때
 *    먼저 끝난 쪽이 false로 덮어써서 아직 말하는 중인데 BGM이 올라온다.
 */
let voiceCount = 0;
export function setAppendixVoicePlaying(playing: boolean): void {
  voiceCount = Math.max(0, voiceCount + (playing ? 1 : -1));
  const next = voiceCount > 0;
  if (state.voicePlaying === next) return;
  state = { ...state, voicePlaying: next };
  emit();
}

/** 새 책·새 부록에 들어갈 때 — 이전 책의 진행이 남아 있으면 무대가 거짓말을 한다. */
export function resetAppendixProgress(): void {
  const empty = Object.keys(state.solvedWordsBySlot).length === 0
    && Object.keys(state.activeWordBySlot).length === 0;
  if (empty && state.solvedSlots.length === 0) return;
  // 목소리 상태는 재생 중인 엘리먼트가 진실이라 여기서 건드리지 않는다(카운터가 스스로 0으로 내려온다).
  state = { ...state, activeWordBySlot: {}, solvedWordsBySlot: {}, solvedSlots: [] };
  emit();
}

/* ─────────────────────────────────────────────────────────────────────────────
 * 진행 복구 (감사 EXP-P1-005 · 2026-08-06 → 기기 영속 2026-08-08)
 *
 * 🔴 **새로고침 한 번에 스무 번의 상호작용이 사라졌다.** 진행은 메모리에만 있었고
 *    (`grep -rn "localStorage|supabase" src/lib/appendix/` → 0건) 스펙은 "진행도 영속 = 비목표"
 *    라고 적었다. 그 판단은 설계 시점(5장 × 5문항, 아직 구현 전)에는 타당했지만 지금 부록은
 *    **4장 × 5낱말 = 20회**이고, 4~8세는 앱을 벗어났다 돌아오는 일이 잦다. 잃는 양이 커졌다.
 *
 * 🔴 **`sessionStorage` → `localStorage` (production 2회차 PRD-P1-002 · 편집장 A안 2026-08-08).**
 *    위 논리를 세션 경계에서 멈출 이유가 없었다 — **탭을 닫는 것은 새로고침보다 흔한데**
 *    (아이는 앱을 껐다 켠다) 잃는 양은 똑같다. 부록은 미니게임과 달리 **결제한 책의 일부**로
 *    팔리고, 아이에게 모은 낱말은 수집물이다. "산 책의 놀이가 다음 날 처음부터"는 게임이
 *    리셋되는 것과 다른 종류의 기대 위반이다. → 옛 "재방문 시 초기화"는 **의도적으로 폐기**한다.
 *
 * DB(B안)까지 가지 않는 이유: 스키마·RLS·삭제권이 딸려 온다. 같은 기기에서 되살아나면 충분하다.
 *    ⚠️ 저장은 계정이 아니라 **기기**에 붙는다 — 폰을 바꾸면 사라진다. 계정 간 이동이 실제
 *       문제로 관측되면 그때 DB로 올린다.
 *
 * ⚠️ **키에 책 id가 들어간다.** 안 그러면 FLOW-P0-001(두 번째 책이 첫 책의 진행을 물려받는
 *    사고)을 저장소가 되살린다 — 그 버그를 디스크에 굳히는 셈이다. 수명이 길어진 지금은
 *    이 규칙이 선택이 아니라 필수다(세션과 달리 **지우지 않으면 남는다**).
 * ⚠️ 저장에 담는 것은 **id뿐**이다(낱말 id·슬롯 번호). 아이 이름·문장은 담지 않는다 —
 *    같은 이유로 더 엄격해졌다. 개인정보 처리방침의 "최소 수집"과 같은 축이다.
 * ───────────────────────────────────────────────────────────────────────────── */

const SAVE_PREFIX = "lt-apx-progress-";
/** 저장 대상은 **진행 셋**뿐이다 — 지금 찾는 낱말·목소리 상태는 화면이 다시 정한다. */
type Saved = Pick<State, "solvedWordsBySlot" | "solvedSlots">;

/** 이 책의 진행을 저장한다. 실패는 무해하다(사파리 프라이빗 등) — 복구가 안 될 뿐이다. */
function persist(storyId: string | null): void {
  if (!storyId) return;
  try {
    const payload: Saved = {
      solvedWordsBySlot: state.solvedWordsBySlot,
      solvedSlots: state.solvedSlots,
    };
    localStorage.setItem(SAVE_PREFIX + storyId, JSON.stringify(payload));
  } catch { /* 저장 실패(사파리 프라이빗·용량 초과) = 복구 불가. 활동 자체는 그대로 돈다 */ }
}

/**
 * 그 책의 저장본을 지운다 — **책 삭제 경로가 부른다**(`deleteStoryEverywhere`).
 *
 * `localStorage`로 옮기면서 생긴 의무다: 세션 저장 시절엔 탭을 닫으면 저절로 사라졌지만
 * 이제는 지우지 않으면 **없는 책의 진행이 기기에 영구히 남는다.**
 * 멱등하다 — 없는 키를 지워도 무해하다.
 */
export function clearAppendixProgressFor(storyId: string): void {
  try {
    localStorage.removeItem(SAVE_PREFIX + storyId);
  } catch { /* 저장소 접근 실패는 무해 — 지울 것도 못 읽는 상태다 */ }
}

/** 지금 진행을 어느 책에 저장할 것인가 — 호출부가 한 번 알려주면 그 뒤로는 버스가 알아서 쓴다. */
let boundStoryId: string | null = null;

/** 실제 책 id(UUID)인가 — 샘플북·시연은 계측하지 않는다(`markSlotSolved` 주석). */
const isRealStoryId = (id: string | null): boolean =>
  !!id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

/**
 * 새로고침·재방문 뒤 그 책의 진행을 되살린다. **책이 바뀌면 되살리지 않고 비운다**(FLOW-P0-001).
 *
 * 반환값은 되살렸는지 여부 — 호출부가 로그·테스트에서 쓸 수 있다.
 */
export function restoreAppendixProgress(storyId: string | null): boolean {
  boundStoryId = storyId;
  resetAppendixProgress();
  if (!storyId) return false;
  try {
    const raw = localStorage.getItem(SAVE_PREFIX + storyId);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<Saved>;
    // ⚠️ 형태를 믿지 않는다 — 저장본은 옛 버전일 수 있다(슬롯 5장 시절 등).
    const slots = Array.isArray(parsed.solvedSlots)
      ? parsed.solvedSlots.filter((n): n is number => typeof n === "number") : [];
    const words = parsed.solvedWordsBySlot && typeof parsed.solvedWordsBySlot === "object"
      ? parsed.solvedWordsBySlot as Record<number, string[]> : {};
    if (slots.length === 0 && Object.keys(words).length === 0) return false;
    state = { ...state, solvedSlots: slots, solvedWordsBySlot: words };
    emit();
    return true;
  } catch {
    return false; // 깨진 저장본은 없는 것으로 친다 — 처음부터 하면 된다
  }
}

export function getAppendixProgress(): State {
  return state;
}

/** 구독 훅 — 이걸 쓰는 컴포넌트만 리렌더된다(플립북 자식 배열 불변). */
export function useAppendixProgress(): State {
  return useSyncExternalStore(subscribe, getAppendixProgress, getAppendixProgress);
}
