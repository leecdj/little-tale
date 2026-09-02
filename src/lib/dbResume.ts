/**
 * [전환] 책장 진행중 탭 DB 소스화 — DB in-progress row를 로컬 SavedStory로 "채택(adopt)"한다.
 *
 * 채택 후에는 기존 로컬 이어하기 경로(handleContinue → restoreFromSavedStory)를 그대로 타므로
 * StoryStudio 변경이 0이다. 이 경로가 살리는 사용자:
 * - 로그인 유저가 다른 기기에서 이어 만들기 (useAuth가 로그인 시 child_profile id를 적재)
 * - 로컬 기록이 MAX_SAVED_STORIES(10) 캡으로 축출됐거나 부분 소실된 경우
 *
 * fail-closed: 복원에 필수인 조각(messages·character 이름·currentQuestion)이 깨져 있으면
 * null을 반환해 카드를 아예 보여주지 않는다 — 아이 앞에서 깨진 이어하기가 열리는 것보다
 * 안 보이는 쪽이 낫다.
 */
import type { SavedStory } from './storyStorage';
import type { InProgressRow } from './storyPersistence';
import type { Character, CharacterType } from './bookTypes';
// ⚠️ 확장자 명시 — node --test(타입 스트리핑)가 확장자 없는 상대 import를 못 푼다(리포 관례).
import { goalBranch } from './backgroundSlots.ts';

/**
 * 시드 복원 전략 (ADR-0020) — 원본 클라이언트 variationSeed는 DB에 저장되지 않는다.
 *
 * 시드는 라이브 무대 배경(StageBackdrop → bgKeyFor/sceneKeyForActSeed)을 직접 결정하므로
 * 틀린 시드로 재개하면 **아이가 보던 배경이 바뀐다** (검수에서 반증된 초안 주석의 교훈 —
 * "책 생성의 Q1 역파생"은 백엔드 경로일 뿐 라이브 스테이지엔 대응물이 없다).
 *
 * 1차: 저장된 answers의 goal optionId로 역복원 — GOAL_PAIR는 (theme,seed)별 목표쌍이라
 *      goalBranch가 유일하게 매칭되는 시드가 곧 원본 시드다(Q3+ 진행분, 대부분의 실사용).
 *      단 인접 시드가 같은 goal을 공유할 수 있어(예: adventure.goal.1 → 시드 0·1)
 *      유일하지 않으면 복원하지 않는다.
 * 2차(폴백): row.id 해시 — 재개할 때마다 같은 값(결정론)만 보장. 이 경우 Act1 base 씬이
 *      원 세션과 다를 수 있음을 감수한다(goal 미선택 초반 이탈 = 로컬이 살아있을 확률이
 *      높아 이 카드 자체가 잘 안 뜨는 구간).
 */
export function recoverSeedFromAnswers(
  theme: string | undefined,
  answers: ReadonlyArray<{ question: string; answer: string; optionId?: string }>,
): number | null {
  if (!theme) return null;
  const list = answers as Parameters<typeof goalBranch>[2];
  const hits = [0, 1, 2, 3].filter((s) => goalBranch(theme, s, list) !== null);
  return hits.length === 1 ? hits[0] : null;
}

/** 2차 폴백 — 재개 간 결정론만 보장하는 row.id 해시 (0..3). */
export function seedFromStoryId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return ((h % 4) + 4) % 4;
}

type Msg = { text: string; isAI: boolean };

function isMessageArray(v: unknown): v is Msg[] {
  return (
    Array.isArray(v) &&
    v.length > 0 &&
    v.every(
      (m) =>
        !!m &&
        typeof m === 'object' &&
        typeof (m as Msg).text === 'string' &&
        typeof (m as Msg).isAI === 'boolean',
    )
  );
}

/**
 * answers는 {question,answer} 외의 필드(optionId·source)를 **보존**한다 —
 * optionId는 서버 deriveGameStateV2와 클라 bgKeyFor(goal 배경 분기)가 소비하는
 * 실배선 데이터다. 벗겨내면 시드가 맞아도 goal 배경이 base로 떨어진다.
 */
function asQaArray(v: unknown): Array<{ question: string; answer: string; optionId?: string }> {
  if (!Array.isArray(v)) return [];
  return v.filter(
    (a): a is { question: string; answer: string; optionId?: string } =>
      !!a &&
      typeof a === 'object' &&
      typeof (a as { question?: unknown }).question === 'string' &&
      typeof (a as { answer?: unknown }).answer === 'string',
  );
}

const PRESET_TYPES: ReadonlySet<string> = new Set([
  'child', 'rabbit', 'cat', 'dog', 'fox', 'bear', 'lion', 'dinosaur', 'fairy', 'wizard',
]);

/**
 * DB character_data → Character 복원.
 * character_data는 `toEdgeCharacterPayload` 산출물이라 world 필드
 * (type·characterType·species·speciesKo·signatureItem 등)가 그대로 실려 있다.
 * type이 프리셋 밖이면 'child'로 폴백하되, 세계관 필드(characterType/species)는
 * 독립적으로 복원되므로 동물↔사람 세계 정합(절대룰 #8 인접)은 깨지지 않는다.
 */
function characterFromDb(cd: Record<string, unknown> | null | undefined): Character | null {
  if (!cd || typeof cd !== 'object') return null;
  const name = typeof cd.name === 'string' ? cd.name.trim() : '';
  if (!name) return null;
  const type: CharacterType =
    typeof cd.type === 'string' && PRESET_TYPES.has(cd.type) ? (cd.type as CharacterType) : 'child';
  const c: Character = {
    type,
    name,
    signatureItem: typeof cd.signatureItem === 'string' ? cd.signatureItem : '',
  };
  if (typeof cd.authorName === 'string' && cd.authorName.trim()) c.authorName = cd.authorName.trim();
  if (typeof cd.customTypeDescription === 'string' && cd.customTypeDescription) {
    c.customTypeDescription = cd.customTypeDescription;
  }
  if (typeof cd.characterType === 'string' && cd.characterType) {
    c.characterType = cd.characterType as Character['characterType'];
  }
  if (typeof cd.species === 'string' && cd.species) c.species = cd.species;
  if (typeof cd.speciesKo === 'string' && cd.speciesKo) c.speciesKo = cd.speciesKo;
  if (typeof cd.accentColor === 'string' && cd.accentColor) c.accentColor = cd.accentColor;
  if (Array.isArray(cd.traits)) c.traits = cd.traits.filter((t): t is string => typeof t === 'string');
  if (typeof cd.ability === 'string' && cd.ability) c.ability = cd.ability;
  return c;
}

/** saveStory()에 바로 넣을 수 있는 형태(id·savedAt은 saveStory가 생성). */
export type AdoptableStory = Omit<SavedStory, 'id' | 'savedAt'>;

/** DB in-progress row → 채택 가능한 SavedStory. 복원 불가면 null (fail-closed). */
export function dbRowToSavedStory(row: InProgressRow): AdoptableStory | null {
  // 결제완료·완성 전 창(status=in-progress + paid)은 이 카드의 소관이 아니다 —
  // 결제 고객을 Q&A 챗으로 유인하면 완성/재시도 경로 대신 이미 끝난 질문으로 되돌린다.
  // 그 복구는 완성 흐름(PreviewStory)이 담당해야 할 별개 문제라 여기선 노출하지 않는다.
  if (row.payment_status === 'paid') return null;

  const r = row.row;
  const messages = r.messages;
  if (!isMessageArray(messages)) return null;

  const currentQuestion = r.current_question;
  if (typeof currentQuestion !== 'number' || !Number.isFinite(currentQuestion) || currentQuestion < 1) {
    return null;
  }

  const character = characterFromDb(r.character_data as Record<string, unknown> | null);
  if (!character) return null;

  const storyBible =
    r.story_bible && typeof r.story_bible === 'object'
      ? (r.story_bible as Record<string, unknown>)
      : undefined;

  const answers = asQaArray(r.answers);
  const theme = typeof r.theme === 'string' && r.theme ? r.theme : undefined;

  return {
    // handleContinue가 customCharacter를 우선 쓰므로 양쪽 다 채운다 —
    // character_data는 custom/builtIn 공용 직렬화라 어느 쪽으로도 유효하다.
    character: character as unknown as SavedStory['character'],
    customCharacter: character,
    storyTitle: typeof r.title === 'string' && r.title !== '새 이야기' ? r.title : undefined,
    storyTheme: theme,
    storyLanguage: typeof r.language === 'string' && r.language ? r.language : undefined,
    /* 🔴 **아이가 고른 언어로 대신하지 않는다.** `EN_CHAT`이 꺼져 있으면 English를 골라도
       챗은 한국어라, `language`를 챗 언어로 쓰면 «버블은 한국어, 틀만 영어»가 된다.
       컬럼이 없던 시절 기록은 undefined → 복원이 `"ko"`로 떨어뜨린다(종전과 같은 동작). */
    chatLanguage: typeof r.chat_language === 'string' && r.chat_language ? r.chat_language : undefined,
    messages: messages as SavedStory['messages'],
    currentQuestion,
    answers,
    storyBible,
    // [ADR-0019] 0차: 저장된 원본 시드(variation_seed 컬럼, 20260731100000) — 있으면 역파생 불필요.
    variationSeed:
      typeof row.row.variation_seed === 'number'
        ? (row.row.variation_seed as number)
        : recoverSeedFromAnswers(theme, answers) ?? seedFromStoryId(row.id),
    // storyLevel은 DB에 없음 — 소비부(totalQuestions)가 sprout(10문항)으로 폴백한다(ADR-0013).
    dbStoryId: row.id,
  };
}

/**
 * 이 DB row를 카드로 제안해야 하나 — 로컬 기록이 이미 그 row를 가리키면(dbStoryId 매핑)
 * 로컬 카드가 진실이므로 중복 제안하지 않는다.
 */
export function shouldOfferDbResume(
  rowId: string,
  saved: ReadonlyArray<Pick<SavedStory, 'dbStoryId'>>,
): boolean {
  return !saved.some((s) => s.dbStoryId === rowId);
}

/**
 * [T7 2026-07-30] 완성된 책이 '진행 중' 탭에도 같이 뜨던 문제.
 *
 * 진행중 목록의 소스는 localStorage(getSavedStories)인데, 책이 완성돼도 **그 로컬 기록을
 * 지우는 코드가 어디에도 없다** — `deleteSavedStory` 호출부는 사용자가 직접 누르는 삭제
 * 확인 하나뿐이다. 그래서 같은 책이 '진행 중'과 '완성됨'에 동시에 존재했다.
 *
 * 지우지 않고 **거르는** 이유: 완성책 조회가 일시적으로 실패하거나(네트워크·RLS) 프로필이
 * 바뀌면 completedIds가 잠깐 비는데, 그 순간 로컬 기록을 삭제해버리면 되돌릴 수 없다.
 * 렌더 시점 필터는 다음 조회에서 저절로 회복된다(fail-safe).
 *
 * ⚠️ dbStoryId가 없는 구버전 기록은 대조할 열쇠가 없어 걸러지지 않는다 —
 *    추측 매칭(제목 대조 등)은 하지 않는다. 남의 책을 숨기는 쪽이 더 나쁘다.
 */
export function excludeCompleted<T extends Pick<SavedStory, 'dbStoryId'>>(
  saved: ReadonlyArray<T>,
  completedStoryIds: ReadonlySet<string>,
): T[] {
  return saved.filter((s) => !(s.dbStoryId && completedStoryIds.has(s.dbStoryId)));
}
