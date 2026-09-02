/**
 * storyResume.ts — 순수 로직 (런타임 import 없음 → node:test 가능).
 * 복원 시 캐시(sessionStorage/localStorage) vs DB 중 어느 쪽을 쓸지 결정.
 */

/** 새로고침 자동 복원 마커의 sessionStorage 키 — {locationKey, storyId} JSON */
export const AUTO_RESUME_MARKER_KEY = 'studio_auto_resume_v1';

/**
 * 새로고침 자동 복원 판정 — 같은 history 엔트리의 리로드일 때만 storyId 반환.
 * location.key(내비게이션마다 고유, 새로고침엔 history.state로 유지)와
 * sessionStorage 마커의 locationKey가 일치 = 진행 중 화면의 새로고침.
 * 불일치 = 새 이야기 진입(캐릭터 선택 경유) — 이전 스토리 하이재킹 금지.
 */
export function resolveAutoResumeStoryId(
  locationKey: string | undefined,
  rawMarker: string | null,
): string | null {
  if (!locationKey || !rawMarker) return null;
  // 'default' = 하드 내비게이션(직접 URL 진입)의 공통 key — 서로 다른 진입끼리
  // 구분이 불가능해 마커가 일치해도 신뢰할 수 없다 → 항상 새 시작 (하이재킹 방지)
  if (locationKey === 'default') return null;
  try {
    const m = JSON.parse(rawMarker) as { locationKey?: unknown; storyId?: unknown };
    if (typeof m.locationKey !== 'string' || typeof m.storyId !== 'string') return null;
    return m.locationKey === locationKey ? m.storyId : null;
  } catch {
    return null;
  }
}

/** 복원 판정에 필요한 최소 메시지 형태(SavedStory.messages·Message 양쪽과 호환). */
export interface ResumeMessageLike {
  text: string;
  isAI: boolean;
  /** 미리보기 카드·재시도 안내·게임 오퍼 등 — 질문이 아님 */
  block?: unknown;
  /** [T2] 그 질문에 실제로 표시했던 선택 카드 2장. 이어하기가 이걸 그대로 되살린다. */
  choices?: unknown;
  /** [ADR-0042] 게임 오퍼가 붙은 질문 번호 — 보류된 다음 질문 = question + 1 */
  gameOffer?: { question: number };
  /** [ADR-0045] 리빌 편지가 **보류한 다음 질문 번호**. 자리가 고정이 아니라 메시지가 들고 있다. */
  characterReveal?: { heldQuestion: number };
}

/**
 * 복원 대상 질문 메시지 1개 — 텍스트 판정과 카드 판정이 **같은 메시지**를 봐야 하므로 공유한다.
 * (따로 훑으면 한쪽만 조건이 바뀌었을 때 질문과 카드가 어긋난다.)
 *
 * 게이트 2개가 여기 모여 있다 — 이 함수를 거치는 소비부는 전부 같은 판정을 받는다:
 * 피날레 도달(아래) · **이미 답한 질문**(T3, 루프 안).
 */
function findRestoreQuestionIndex(
  messages: ResumeMessageLike[] | undefined | null,
  answers: unknown[] | undefined | null,
  totalQuestions: number,
): number | null {
  const answered = answers?.length ?? 0;
  // 피날레 도달 — 카드가 아니라 제목 선택이 이어져야 한다
  if (totalQuestions > 0 && answered >= totalQuestions) return null;

  const msgs = messages ?? [];
  for (let i = msgs.length - 1; i >= 0; i--) {
    const m = msgs[i];
    // block 있는 메시지(미리보기 카드·재시도 안내)는 질문이 아님
    if (m?.isAI && !m.block) {
      // [T3] 이 질문 **뒤에** 아이 메시지가 있으면 이미 답한 질문이다 → 되살리면 중복 답변이 된다.
      // (재시도 안내는 아이 메시지를 롤백하고 붙으므로 여기 안 걸린다 — 정상 복원.)
      for (let j = i + 1; j < msgs.length; j++) {
        if (msgs[j] && !msgs[j].isAI) return null;
      }
      return i;
    }
  }
  return null;
}

function findRestoreQuestionMessage(
  messages: ResumeMessageLike[] | undefined | null,
  answers: unknown[] | undefined | null,
  totalQuestions: number,
): ResumeMessageLike | null {
  const i = findRestoreQuestionIndex(messages, answers, totalQuestions);
  return i === null ? null : (messages ?? [])[i];
}

/**
 * 복원 후 **선택 카드를 되살릴 질문 텍스트**를 고른다. 되살리면 안 되면 null.
 *
 * 배경(2026-07-26 감사 P0-4): `restoreFromSavedStory`가 대화·답변만 복원하고
 * 선택지를 복원하지 않아, 이어하기·새로고침 후 **탭할 카드가 0개**가 됐다.
 * 자유입력은 제거돼 있어(StoryStudio "D2: 자유입력 제거") 카드가 유일한 입력 수단이므로
 * 이야기가 그 자리에서 죽고 자동저장·이어하기 기능 전체가 무효였다.
 *
 * ⚠️ Q10까지 답한 상태(피날레 대기)에서는 **되살리지 않는다.**
 * 그 시점의 마지막 AI 메시지는 마무리 멘트인데 `block`이 없어 질문으로 오인된다 →
 * 되살리면 11번째 답변이 기록되고 요약(summary)이 재실행된다(중복 과금 + answers 오염).
 *
 * ⚠️ **이미 답한 질문도 되살리지 않는다**(T3 2026-08-02). 답변 수 세기가 아니라
 * "그 질문 뒤에 아이 메시지가 있는가"로 본다 — 이게 답변 완료의 직접 증거다.
 *
 * 재현 경로(유일하게 도달 가능한 상태): 리빌이 뜨는 턴(Q1 또는 Q2 · ADR-0045)에 답하면
 * `setAnswers`가 먼저 돌고 편지(`block: "character-reveal"`)를 붙인 뒤 `setIsLoading(false)` +
 * return 한다 → 자동저장이 그 상태를 기록하는데, 저장본의 마지막 **non-block** AI 메시지는
 * 이미 답한 그 질문이다. 그대로 되살리면 아이가 같은 질문에 두 번 답하고 `answers`에 중복이
 * 쌓인다(책 본문 입력 오염).
 * ("답변 직후 다음 질문 대기" 상태는 `isLoading=true`라 자동저장 자체가 안 돈다.
 *  게임(Q5)은 종료 시에야 답을 확정하므로 질문 뒤에 아이 메시지가 없다 → 정상 복원된다.)
 *
 * 카드를 안 깔아도 막다른 길이 아니다 — 그 상태엔 리빌 편지 카드가 함께 복원되고,
 * `flushHeldQuestion`은 ref가 비어도 `answers`에서 컨텍스트를 되만든다.
 */
export function resolveRestoreChoicePrompt(
  messages: ResumeMessageLike[] | undefined | null,
  answers: unknown[] | undefined | null,
  totalQuestions: number,
): string | null {
  const m = findRestoreQuestionMessage(messages, answers, totalQuestions);
  if (!m) return null;
  const t = typeof m.text === "string" ? m.text.trim() : "";
  return t.length > 0 ? m.text : null;
}

/**
 * 복원할 **선택 카드 2장**. 되살릴 게 없으면 null(= 기존 폴백 경로 그대로).
 *
 * 배경(T2 2026-08-02): 이어하기 첫 턴만 카드에 그림이 없고 저작 문구도 아니었다.
 * `SavedStory`에 카드가 없어서 복원이 카드를 **되살리는 게 아니라 새로 만들었기** 때문이다 —
 * `prefetchBranchHints`가 인라인 hints 없이 불리면 `companionFallbackChoices`(비상 폴백)로
 * 떨어지는데, 그 카드는 10개 역할 중 9개가 팔레트 `id`를 못 갖는다. `choiceCardArt`는 id가
 * 없으면 글리프를 주므로 **그림이 사라진다.** 답을 하면 정상 파이프라인이 돌아 그 다음 턴부터
 * 그림이 돌아왔다 — 그게 이 진단의 결정적 증거였다.
 *
 * ⚠️ 2장이 아니면 null(fail-closed) — 반쪽짜리 저장분을 흘려보내느니 항상 2장을 보장하는
 *    폴백에 맡긴다. 입력창이 없어서 카드가 유일한 진행 수단이다.
 */
export function resolveRestoreChoiceOptions(
  messages: ResumeMessageLike[] | undefined | null,
  answers: unknown[] | undefined | null,
  totalQuestions: number,
): unknown[] | null {
  const m = findRestoreQuestionMessage(messages, answers, totalQuestions);
  const c = m?.choices;
  return Array.isArray(c) && c.length === 2 ? c : null;
}

/**
 * 아직 **소비되지 않은 주인공 리빌**이 저장분에 들어 있는가.
 *
 * 리빌(`block: "character-reveal"`, ADR-0045)은 Q1(늦어도 Q2) 답변 직후 다음 질문을 보류하고
 * 뜨는 사건이다. 얼굴을 보는 시간이 지나면 `flushHeldQuestion`이 그제서야 다음 질문을
 * 배달한다 — 즉 리빌 뒤에 **block 없는 AI 질문**이 있으면 이미 소비된 것이다.
 *
 * ⚠️ 재생(replay) 경로가 이걸 보고 비켜서야 한다. 안 그러면 이어하기가 리빌을 건너뛰고
 *    다음 질문을 바로 배달해 **아이가 자기 주인공을 한 번도 못 본다**.
 */
export type OfferBlock = 'character-reveal' | 'game-offer';

/**
 * 아직 **소비되지 않은 오퍼**(리빌 편지 또는 게임 제안 — ADR-0042·0044)가 저장분에 들어 있는가.
 * 오퍼 뒤에 **block 없는 AI 질문**이 있으면 이미 소비된 것이다 — 플래그가 아니라 메시지 배열이 진실.
 */
export function hasUnconsumedOffer(
  messages: ResumeMessageLike[] | undefined | null,
  block: OfferBlock,
): boolean {
  const msgs = messages ?? [];
  let offerAt = -1;
  for (let i = msgs.length - 1; i >= 0; i--) {
    if (msgs[i]?.block === block) { offerAt = i; break; }
  }
  if (offerAt === -1) return false;
  for (let j = offerAt + 1; j < msgs.length; j++) {
    const m = msgs[j];
    if (m?.isAI && !m.block) return false; // 다음 질문이 이미 배달됨 = 소비됨
  }
  return true;
}

/** 리빌 편지 전용 래퍼 — 호출부가 블록 문자열을 손으로 적지 않게 한다. */
export function hasUnconsumedCharacterReveal(
  messages: ResumeMessageLike[] | undefined | null,
): boolean {
  return hasUnconsumedOffer(messages, 'character-reveal');
}

/**
 * 리빌 편지가 **이 이야기에 이미 배달된 적이 있는가** (소비 여부와 무관).
 *
 * 🔴 왜 필요한가 [2026-08-31]: `hasShownCharacterReveal`은 `useState(false)`로 시작해
 * 편지가 열리거나 포기될 때만 true가 된다. 그래서 **새로고침·이어하기로 복원하면 그 사실이
 * 사라진다.** 종전에는 그 망각이 무해했지만(낭독 프리페치 목록만 갈렸다), 이제 이 플래그가
 * «아이가 이미 만난 얼굴인가»를 판정해 마스코트 리액션을 연다 — 복원 뒤 세션 내내
 * 리액션이 조용히 죽는다(검수 지적). 그래서 플래그가 아니라 **메시지 배열이 진실**이라는
 * 이 파일의 규율(`hasUnconsumedOffer` 주석)을 여기에도 적용한다.
 *
 * ⚠️ 실패로 **거둬진** 편지(`abandonRevealCard`가 메시지를 지운다)는 false로 남는다 —
 *    맞는 값이다. 그 경우 초상이 끝내 없으므로 리액션이 띄울 얼굴도 없다.
 */
export function hasDeliveredCharacterReveal(
  messages: ResumeMessageLike[] | undefined | null,
): boolean {
  return (messages ?? []).some((m) => m?.block === 'character-reveal');
}

/**
 * [ADR-0042·0044] 마지막 미소비 오퍼가 **보류한 다음 질문 번호**. 새로고침 뒤
 * `heldQuestionRef`가 비었을 때 `flushHeldQuestion`이 이걸로 번호를 되찾는다.
 * 마지막 AI가 질문(block 없음)이면 보류가 없다(null). 그 외 block(재시도 안내 등)은
 * 건너뛰고 계속 본다.
 *
 * 🔴 두 오퍼 모두 **번호를 메시지가 들고 있다** — 상수로 되찾지 않는다. 리빌은 자리가
 *    고정이 아니기 때문이다(초상이 준비된 시점에 따라 Q1 뒤 또는 Q2 뒤 · ADR-0045 결정 3).
 *    상수를 쓰면 Q2에서 열린 리빌이 새로고침 뒤 Q2를 한 번 더 배달한다.
 *    옛 세션(번호 없음)은 null — 조용히 보류 없음으로 떨어지고, `flushHeldQuestion`의
 *    answers 재구성 경로가 이어받는다.
 */
export function heldQuestionNumber(
  messages: ResumeMessageLike[] | undefined | null,
): number | null {
  const msgs = messages ?? [];
  for (let i = msgs.length - 1; i >= 0; i--) {
    const m = msgs[i];
    if (!m?.isAI) continue;
    if (!m.block) return null;
    if (m.block === 'character-reveal') {
      const q = m.characterReveal?.heldQuestion;
      return typeof q === 'number' ? q : null;
    }
    if (m.block === 'game-offer') {
      const q = m.gameOffer?.question;
      return typeof q === 'number' ? q + 1 : null;
    }
  }
  return null;
}

/** 미답변 턴 재생 계획 (안 C). null이면 재생하지 않고 기존 복원 경로를 쓴다. */
export interface ReplayPlan {
  /** 서버에 다시 요청할 질문 번호 (1-based) — 답변 수 + 1이 곧 미답변 턴이다. */
  questionNumber: number;
  /** 화면에서 걷어낼 저장분 질문 메시지의 인덱스. null = 저장분에 그 질문이 없다(재요청만). */
  dropIndex: number | null;
}

/**
 * **답변만 진실로 삼는 복원**(안 C, 2026-08-04) — 아직 답하지 않은 턴을 통째로 버리고
 * 서버에서 그 턴을 다시 렌더할 계획을 세운다.
 *
 * 왜 스냅샷 복원을 대체하는가: 챗 한 턴은 서버에서 **완전 결정론**으로 조립된다
 * (`story-questions/index.ts` `renderAuthoredTurn` — 챗 턴 LLM 0콜). (테마·시드·답변)만 있으면
 * 아이가 봤던 질문 버블도 카드 2장도 그대로 재현된다. 그래서 "저장된 카드를 되살린다"는
 * 스냅샷 방식은 필연이 아니라 **선택**이었고, 그 선택이 두 결함을 낳았다:
 *
 *  1. `choices` 저장은 2026-08-02(16a49100)부터다 → 그 전 기록은 전부 폴백 카드
 *     (`companionFallbackChoices` — 팔레트 id가 없어 **그림이 사라진다**).
 *  2. 질문을 기다리는 중에 수동 저장(나가기·저장 버튼)하면 "이미 답한 질문"이 마지막 AI
 *     메시지가 되어 T3 가드가 복원을 막는다 → 탭할 카드 **0장**(입력창이 없어 이야기가 죽는다).
 *
 * 답변 수 + 1을 다시 요청하면 둘 다 사라진다 — 1번은 저작 카드가 서버에서 오고, 2번은
 * 애초에 "다음 턴"이 정확히 그 미배달 질문이다.
 *
 * ⚠️ 두 상태에서는 재생하지 않는다(호출부가 기존 경로 유지):
 *  · **완주**(answered ≥ totalQuestions) — 질문이 아니라 제목 선택이 이어져야 한다.
 *  · **미소비 오퍼 잔존**(리빌 편지·게임 제안) — 재생하면 그 사건을 건너뛴다.
 *
 * 🔴 [ADR-0045] 옛 판정에는 번호 게이트가 하나 더 있었다 — "다음 번호 = 티저 오퍼 경계면
 *    재생 금지". 티저는 자리가 Q4로 **고정**이라 번호가 곧 "후크가 대기 중"의 대리 지표였다.
 *    리빌은 자리가 고정이 아니고(Q1 또는 Q2), 무엇보다 그 번호에서 **카드 없이** 저장된
 *    세션을 막으면 남는 것이 스냅샷 복원뿐인데 그 상태엔 탭할 카드가 0장이다 —
 *    사건 하나를 지키려다 이야기를 죽인다. 그래서 판정은 **카드 존재**(아래) 하나로 좁힌다.
 *    카드가 있으면 복원 감시가 그것을 다시 몰고, 없으면 재생이 다음 턴을 되살린다.
 *
 * ⚠️ **이 축소는 다른 파일의 불변식에 기댄다**(검수 지적 2026-08-29). "답변은 커밋됐는데
 *    카드는 아직 messages에 없는" 중간 상태가 **저장되지 않아야** 카드 존재 판정이 안전하다.
 *    그 보장은 여기가 아니라 `StoryStudio.tsx`의 자동저장·이탈 flush가 둘 다 `!isLoading`으로
 *    게이트돼 있다는 사실이다(답 확정과 `setIsLoading(true)`가 같은 배치에서 커밋된다).
 *    **저장을 그 게이트 밖으로 옮기면 이 판정이 조용히 새고**, 그 대가는 아이가 자기 주인공을
 *    한 번도 못 보는 것이다. 그래서 그 불변식을 `characterRevealWiring.test.ts`가 직접 지킨다.
 */
export function resolveReplayPlan(
  messages: ResumeMessageLike[] | undefined | null,
  answers: unknown[] | undefined | null,
  totalQuestions: number,
): ReplayPlan | null {
  const answered = answers?.length ?? 0;
  if (totalQuestions > 0 && answered >= totalQuestions) return null;
  const questionNumber = answered + 1;
  if (hasUnconsumedCharacterReveal(messages)) return null;
  // [ADR-0042] 게임 제안이 살아 있으면 재생하지 않는다 — 재생은 Q6를 곧장 요청해 [게임하기][건너뛰기]를 삼킨다.
  if (hasUnconsumedOffer(messages, 'game-offer')) return null;
  return {
    questionNumber,
    dropIndex: findRestoreQuestionIndex(messages, answers, totalQuestions),
  };
}

/**
 * 재생 성공 시 화면에서 걷어낼 범위 — 미답변 질문 **이후 전부**.
 *
 * 인덱스 하나만 빼지 않고 뒤를 통째로 자르는 이유: 그 뒤에 남는 block 메시지는 재시도 안내
 * (`retry-notice` — 방금 재배달하므로 낡았다)뿐이고, 재생된 질문이 **배열의 마지막**이어야
 * 카드 부착(`applyChoices`가 마지막 non-block AI 메시지를 찾는다)과 버블 순서가 맞는다.
 * 미소비 오퍼는 `resolveReplayPlan`이 이미 걸러 여기 도달하지 않는다.
 */
export function dropReplayedQuestion<T>(messages: readonly T[], dropIndex: number | null): T[] {
  if (dropIndex === null || dropIndex < 0 || dropIndex >= messages.length) return [...messages];
  return messages.slice(0, dropIndex);
}

/**
 * 이 상태를 **저장할 가치가 있는가** — 이어할 것이 실제로 있는가.
 *
 * 배경(T4 2026-08-02): 자동저장은 `messages.length > 1`로 빈 상태를 걸러왔는데
 * **수동 저장 2곳(나가기 확인 다이얼로그·"저장하기" 버튼)에는 게이트가 없었다.**
 * 그래서 Q1 생성이 실패해 메시지 1개·카드 0개(탭할 것 없음)인 죽은 화면에서도
 * 나가기만 누르면 그 상태가 로컬·DB에 기록됐다. 그 기록은 내 책장 '진행 중'에 뜨는데
 * 이어하기를 하면 **저작본이 아닌 텍스트가 질문 자리에 앉고** 카드는 팔레트 id 없는
 * 폴백으로 깔린다 — 편집장이 본 "질문도 우리 결정론 질문이 아님"의 성립 경로다.
 *
 * 저장을 막으면 자동복원 마커도 안 써지므로 **새로고침이 깨끗한 재시작**이 된다
 * (죽은 기록을 되살리는 대신 Q1을 다시 생성). 즉 이 가드가 복구 경로이기도 하다.
 *
 * 기준은 자동저장과 **같게** 둔다(정책 하나) + 답변 신호를 더한다.
 */
export function hasResumableProgress(
  messages: ResumeMessageLike[] | undefined | null,
  answers: unknown[] | undefined | null,
): boolean {
  if ((answers?.length ?? 0) > 0) return true;
  return (messages?.length ?? 0) > 1;
}

/**
 * 챗 아바타에 쓸 **캐릭터 초상 URL**을 고른다. 없으면 undefined(= 이모지 글리프 폴백 유지).
 *
 * 배경(T1 2026-08-02): 이어하기로 들어오면 아이가 만든 캐릭터 대신 이모지가 떴다.
 * 아바타 소비부(`StudioChatLog` `aiAvatarUrl`)는 `customCharacter.avatarImageUrl` **하나만** 읽는데,
 * 그 필드는 저장 기록에 거의 남지 않는다:
 *  - `saveProgress`의 **갱신 분기는 `customCharacter`를 쓰지 않는다** — 최초 `saveStory` 때 한 번만 기록된다.
 *    자동저장 첫 발화는 Q1 답변 +1초인데 초상 생성(생성→Vision→Storage 업로드)은 그보다 한참 뒤라,
 *    최초 기록 시점엔 항상 비어 있고 이후 갱신이 절대 채워주지 않는다.
 *  - DB 경로는 아예 불가능 — `character_data`는 `toEdgeCharacterPayload` 산출물(LLM 페이로드)이라
 *    초상 URL을 담지 않으며, 담아서도 안 된다.
 *
 * 반면 `storyBible.visualAnchor.selectedImageUrl`은 **매 저장마다 갱신되고**(로컬·DB 양쪽)
 * 복원도 이미 하고 있다 — 즉 초상은 이미 저장돼 있었고 읽는 쪽이 없었을 뿐이다. 그래서 폴백 소스로 쓴다.
 *
 * ⚠️ 빈 문자열/공백을 그대로 흘리면 `<img src="">`가 되어 깨진 아이콘이 뜬다 → 없는 것으로 본다.
 */
export function resolveCharacterPortraitUrl(
  customCharacter: { avatarImageUrl?: unknown } | null | undefined,
  storyBible: unknown,
): string | undefined {
  const clean = (v: unknown): string | undefined => {
    if (typeof v !== 'string') return undefined;
    const t = v.trim();
    return t.length > 0 ? t : undefined;
  };
  const direct = clean(customCharacter?.avatarImageUrl);
  if (direct) return direct;
  const va = (storyBible as { visualAnchor?: { selectedImageUrl?: unknown } } | null | undefined)?.visualAnchor;
  return clean(va?.selectedImageUrl);
}

/**
 * 그 초상의 Vision 얼굴 상자 — **`resolveCharacterPortraitUrl`이 고른 그 초상의 것일 때만** 준다.
 *
 * 🔴 짝이 어긋나면 엉뚱한 곳을 확대한다. 상자는 `storyBible.visualAnchor.appearance`에만 살고,
 *    URL은 `customCharacter.avatarImageUrl`이 이길 수도 있다(그쪽이 우선순위 1). 라이브 경로에서는
 *    `patchPortraitUrl`이 둘을 같은 값으로 쓰지만, 그 불변식을 **여기서 확인**한다 —
 *    다르면 상자를 버리고 픽셀 폴백으로 내려간다(틀린 확대보다 낫다).
 *
 * 검증은 프런트 소비 지점(`portraitResponse`)에서 이미 끝났다. 여기서는 짝만 본다.
 */
export function resolveCharacterFaceBox(
  customCharacter: { avatarImageUrl?: unknown } | null | undefined,
  storyBible: unknown,
): { x: number; y: number; w: number; h: number } | undefined {
  const url = resolveCharacterPortraitUrl(customCharacter, storyBible);
  if (!url) return undefined;
  const va = (storyBible as {
    visualAnchor?: {
      selectedImageUrl?: unknown;
      appearance?: { faceBox?: { x: number; y: number; w: number; h: number } };
    };
  } | null | undefined)?.visualAnchor;
  if (typeof va?.selectedImageUrl !== 'string' || va.selectedImageUrl.trim() !== url) return undefined;
  return va.appearance?.faceBox;
}

/** 캐시 vs DB 중 어느 쪽으로 복원할지. */
export function pickResumeSource(
  cache: { cacheUpdatedAt: number } | null,
  db: { dbUpdatedAt: number } | null,
): 'cache' | 'db' | 'none' {
  if (!cache && !db) return 'none';
  if (!cache) return 'db';
  if (!db) return 'cache';
  // 동률이면 세션 내 캐시 신뢰 (방금 입력했을 수 있음)
  return cache.cacheUpdatedAt >= db.dbUpdatedAt ? 'cache' : 'db';
}
