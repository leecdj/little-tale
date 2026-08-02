/**
 * [조각 극장] 이미지 생성 대기 자리표시의 "내가 고른 조각" 순수 규칙.
 *
 * 챗에서 아이가 고른 힌트 카드를 미리보기 이미지 대기 화면에 띄운다 — 표지~20페이지 전부,
 * 새 이미지 생성 0장(카드 아트는 로컬 /assets/choice-cards/{id}.webp 재사용).
 * 챗의 조각 회상(S9)이 PR #820으로 빠지면서 조각 연출은 여기가 유일한 자리다.
 *
 * 추출 규칙은 옛 summaryRecallCards와 동일한 진실을 쓴다 — 사용자 메시지의 `hintCard`
 * (카드 선택 답변에만 마킹, StoryStudio handleSendMessage) + 표시 라벨(text, 선두 이모지 strip).
 * 타이핑 답변·게임 답변은 카드가 아니므로 제외.
 *
 * 선별 규칙(편집장 확정 2026-08-02 밤, 피치 마법진 개편과 함께): **마지막 5장** —
 * Q6~Q10 구간에서 고른 카드들. 초기 구현의 여정 뼈대 선별(시작·목표·조력자·위기·마무리)은
 * 폐기 — 결말에 가까운 선택일수록 "방금 내가 만든 것"이라 대기 화면의 소유감이 강하다.
 * 게임·타이핑 턴이 섞여 카드가 5장 미만이면 있는 만큼만.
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

/** 무대에 동시에 올리는 조각 상한 — 마법진 공전 슬롯 수와 1:1. */
export const THEATER_MAX_PIECES = 5;

/** 대기 문구 — 편집장 확정 원문(2026-08-02, 말줄임표 없이). 책 본문 유입 금지, UI 전용. */
export const THEATER_CAPTION = "조각들이 그림을 그리고 있어";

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
 * 마지막 N장 선별 (편집장 확정: Q6~Q10 구간의 선택 = 카드 답변의 꼬리 5장).
 * 반환은 여정 순서 그대로 — 화면에서 아이가 고른 순서가 유지된다.
 */
export function selectTheaterPieces(
  pieces: readonly TheaterPiece[],
  max: number = THEATER_MAX_PIECES,
): TheaterPiece[] {
  if (max <= 0) return [];
  return pieces.slice(-max);
}
