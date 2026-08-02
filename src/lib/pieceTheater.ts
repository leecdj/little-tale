/**
 * [조각 극장] 이미지 생성 대기 자리표시의 "내가 고른 조각" 순수 규칙 (B안, 편집장 확정 2026-08-02).
 *
 * 챗에서 아이가 고른 힌트 카드를 미리보기 이미지 대기 화면에 띄운다 — 표지~20페이지 전부,
 * 새 이미지 생성 0장(카드 아트는 로컬 /assets/choice-cards/{id}.webp 재사용).
 * 챗의 조각 회상(S9)이 PR #820으로 빠지면서 조각 연출은 여기가 유일한 자리다.
 *
 * 추출 규칙은 옛 summaryRecallCards와 동일한 진실을 쓴다 — 사용자 메시지의 `hintCard`
 * (카드 선택 답변에만 마킹, StoryStudio handleSendMessage) + 표시 라벨(text, 선두 이모지 strip).
 * 타이핑 답변·게임 답변은 카드가 아니므로 제외.
 *
 * 선별 규칙(편집장 확정): **최대 5장** — 10장 전부는 산만(특히 모바일). 여정 뼈대 우선:
 * 시작(play) · 목표(goal) · 조력자(helper) · 위기(obstacle) · 마무리(celebrate/bye).
 * 뼈대에 없는 슬롯은 여정 순서대로 채우고, 최종 표시도 여정 순서를 유지한다.
 */
import { stripLeadingEmoji } from "./choiceCardArt.ts";

export interface TheaterPiece {
  /** choice-cards/{id}.webp 아트 키 — 없으면 렌더가 테마 글리프로 폴백 */
  id?: string;
  /** 카드에 그대로 렌더됐던 표시 라벨 */
  label: string;
}

/** theaterPiecesFromMessages가 읽는 최소 메시지 형태 (storyCreationData.messages의 부분집합) */
export interface TheaterSourceMessage {
  isAI: boolean;
  text: string;
  hintCard?: { id?: string };
  block?: string;
}

/** 무대에 동시에 올리는 조각 상한 — 배치 슬롯(PieceTheaterLoader) 수와 1:1. */
export const THEATER_MAX_PIECES = 5;

/** 대기 문구 — 편집장 확정 원문("네" 없이 깔끔하게). 책 본문 유입 금지, UI 전용. */
export const THEATER_CAPTION = "조각들이 모여 그림이 되고 있어…";

/**
 * 여정 뼈대 판별 — 카드 id의 슬롯 세그먼트로 매칭한다(팔레트 id 규약:
 * `{theme}.play.N` / `{theme}.goal.N` / `{theme}.helper.N` / `{theme}.epN.obstacle.X` /
 * `{theme}.celebrate.N`·`{theme}.epN.byeN.X`). 순서 = 뼈대 우선순위.
 */
const SKELETON_SLOTS: readonly RegExp[] = [
  /\.play\./,
  /\.goal\./,
  /\.helper\./,
  /\.obstacle\./,
  /\.(celebrate\.|bye)/,
];

/** 메시지 로그 → 조각 목록 (선택 순서 유지, 옛 summaryRecallCards와 동일 규칙). */
export function theaterPiecesFromMessages(
  messages: readonly TheaterSourceMessage[],
): TheaterPiece[] {
  const pieces: TheaterPiece[] = [];
  for (const msg of messages) {
    if (msg.isAI || msg.block || !msg.hintCard) continue;
    const label = stripLeadingEmoji(msg.text);
    if (!label) continue;
    pieces.push({ id: msg.hintCard.id, label });
  }
  return pieces;
}

/**
 * 뼈대 우선 최대 N장 선별. 뼈대 슬롯당 첫 매칭 1장 → 남은 자리는 여정 순서로
 * (아트가 있는 id 보유 조각 우선 — 극장은 시각 연출이라 글리프보다 그림이 낫다).
 * 반환은 **여정 순서**로 정렬 — 화면에서 아이가 고른 순서가 유지된다.
 */
export function selectTheaterPieces(
  pieces: readonly TheaterPiece[],
  max: number = THEATER_MAX_PIECES,
): TheaterPiece[] {
  if (max <= 0 || pieces.length === 0) return [];
  const picked = new Set<number>();
  for (const slot of SKELETON_SLOTS) {
    if (picked.size >= max) break;
    const idx = pieces.findIndex((p, i) => !picked.has(i) && !!p.id && slot.test(p.id));
    if (idx !== -1) picked.add(idx);
  }
  const filler = pieces
    .map((p, i) => ({ p, i }))
    .filter(({ i }) => !picked.has(i))
    .sort((a, b) => Number(!!b.p.id) - Number(!!a.p.id) || a.i - b.i);
  for (const { i } of filler) {
    if (picked.size >= max) break;
    picked.add(i);
  }
  return [...picked].sort((a, b) => a - b).map((i) => pieces[i]);
}
