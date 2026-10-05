/**
 * 부록의 여정 — 네 장이 문제집이 아니라 **한 이야기**가 되게 하는 층(스펙 §4.2).
 *
 * 4막이다: 만난다 → 안다 → **흩어진 것을 세운다(위기)** → 내 세계로 가져간다.
 * 슬롯 3의 "흩어졌어요"가 게임이 왜 3번인지를 아이 언어의 **사건**으로 설명한다.
 *
 * 어투는 `docs/content/voice-bible.md` — 존댓말 · 대시 금지 · 문어체 금지.
 * 테마 무관 4줄로 시작한다(스펙 §4.2 "테마별 변주는 저작 여력이 생기면").
 *
 * 🔴 **다섯 장이 네 장이 됐다**(편집장 판정 2026-08-06).
 *    "낱말 쓰기"(칠해서 깨우기 · 어제 들어온 슬롯 4)를 뺀다. 남는 넷은
 *    듣고 찾기 · 뜻 알기 · 글자 쌓기 · 질문하기이고, **질문하기가 4번**이 된다.
 *    장수는 `APPENDIX_PAGE_COUNT`가 진실이고 이 배열의 길이와 같아야 한다
 *    (`appendixJourney.test.ts`가 그 일치를 잡는다).
 *
 * 🔴 **이름은 아이 말이고, 장당 하나다**(편집장 판정 2026-08-05).
 *    ①한때 `의미·인출·귀속` 같은 학습심리 술어였다 — 4~8세의 말이 아니고 부모도 설명을 요구한다.
 *    ②그 뒤에도 `title`/`layer` 두 벌이 남아 한 화면에 같은 장의 이름이 두 번 떴다.
 *    지금은 **이 네 줄이 화면에 뜨는 이름의 전부**다. 기준: 아이가 아는 동사 + 그 장에서
 *    **실제로 하는 일**.
 */
export interface AppendixSlot {
  index: number;
  /**
   * 이 장의 여정 삽화 번호(`journeyArtSrc`) — **자리(index)가 아니라 정체를 따른다.**
   *
   * 🔴 슬롯 4를 빼면서 질문하기가 5번 → 4번이 됐는데, 삽화를 자리로 고르면 질문하기 장에
   *    낱말 쓰기용 그림(journey-4: 카드 든 아이)이 붙는다. 질문하기의 그림은 **부모와 아이가
   *    같이 책을 보는 journey-5**다. 그래서 번호를 명시한다 — journey-4.webp는 이제 안 쓴다.
   */
  art: number;
  /**
   * 이 장의 이름 — **하나뿐이다**(편집장 판정 2026-08-05).
   *
   * 종전엔 `title`(듣고 찾기)과 `layer`(만나기)가 따로 있어서 한 펼침에 **같은 장을 가리키는
   * 이름이 두 개** 떴다 — 레일은 "만나기", 바로 아래 머리글은 "1 / 5 · 만나기 / 듣고 찾기".
   * 아이가 둘을 다른 것으로 읽을 이유가 없고, 부모에겐 그냥 중복이다. `layer`를 없앤다.
   */
  title: string;
  narration: string;
  /**
   * 잠겨 있을 때 **그 문 뒤에 뭐가 있는지** 한 줄로 말한다(편집장 2026-08-05).
   *
   * 종전엔 잠긴 네 장이 전부 `이 낱말들이 여기서 또 놀아요` 한 문장을 돌려 썼다 — 넘겨도 같은
   * 화면이라 **넷을 사는 이유가 하나로 뭉개졌고**, 문장 자체도 무엇을 하는지 말하지 않았다.
   * 이제 장마다 다른 말을 하고, 그 말이 바로 옆 데모(`LockedSlotDemo`)가 보여주는 것과 같다.
   */
  lockedTeaser: string;
}

export const APPENDIX_SLOTS: readonly AppendixSlot[] = [
  { index: 1, art: 1, title: "듣고 찾기",
    narration: "{이름}의 책에서 다섯 낱말이 걸어 나왔어요.",
    lockedTeaser: "낱말 소리를 듣고 찾아보는 곳이에요." },
  { index: 2, art: 2, title: "뜻 알기",
    narration: "낱말들이 자기가 무슨 뜻인지 알려주고 싶대요.",
    lockedTeaser: "뜻을 듣고 그림으로 찾아보는 곳이에요." },
  /**
   * ⚠️ 이름은 **지금 화면에 서는 것**을 따른다(화면에 없는 것을 서사가 약속하면 아이가 배신당한다).
   * 이력: "글자 조각 맞추기"(계획) → "짝꿍 찾기"(임시) → **"글자 쌓기"**(편집장 판정 2026-08-04).
   * 서사는 원래 문장으로 돌아왔다 — 조각이 흩어지는 것이 실제로 이 활동이 됐기 때문이다.
   */
  { index: 3, art: 3, title: "글자 쌓기",
    narration: "어라, 낱말들이 조각조각 흩어졌어요!",
    lockedTeaser: "흩어진 글자를 다시 쌓는 곳이에요." },
  /**
   * 🔴 **질문하기가 마지막 장이다**(편집장 결정 2026-08-06 — 슬롯 4 "낱말 쓰기" 폐지).
   *
   * 그리고 이 장이 하는 일이 바뀌었다: 종전엔 `"성벽"이 책 어디서 나왔는지 기억나?` 같은
   * **인출 시험**이었다. 정답이 있는 질문은 4~8세에게 마지막 장을 "지는 판"으로 만든다.
   * 이제는 낱말을 **집 안에서 찾아오게** 한다 — 책 안의 낱말이 내 세계의 것이 되는 순간이
   * 어휘 전이(transfer)이고, 그 심부름이 곧 부모와의 대화다(상세 = `parentTalk.ts`).
   * 서사도 "되었어요"(완료)에서 "가져가요"(시작)로 옮긴다.
   */
  { index: 4, art: 5, title: "질문하기",
    narration: "다섯 낱말을 {이름}의 집으로 데려가 볼까요?",
    lockedTeaser: "낱말을 집에서 찾아보는 곳이에요." },
] as const;

/**
 * 영어 부록의 네 장 — **번역이 아니라 그 언어의 말**이다.
 *
 * 3장이 다른 놀이라 이름부터 다르다(글자 쌓기 → 운 모으기). 나머지 셋은 하는 일이 같으므로
 * 같은 사건을 영어로 말한다. 어투 기준은 한국어판과 같다: 아이가 아는 동사 + 그 장에서
 * **실제로 하는 일**. 학습 술어(phoneme·rime 같은 말)는 화면에 안 쓴다 — 부모도 설명을 요구한다.
 *
 * ⚠️ `{이름}` 토큰을 그대로 쓴다 — 치환기가 언어를 안 가린다. 다만 영어는 소유격이
 *    이름 **뒤**에 붙으므로(`{이름}'s`) 문장을 그렇게 썼다.
 */
export const APPENDIX_SLOTS_EN: readonly AppendixSlot[] = [
  { index: 1, art: 1, title: "Listen and find",
    /* 🔴 이름이 비면 `{이름}'s`를 통째로 지우므로 «out of book»(관사 누락)이 됐다(검수 지적).
       그래서 소유격이 **문장 끝**에 안 오게 다시 썼다 — 이름이 빠져도 문장이 성립한다. */
    narration: "Five words walked right out of the book, {이름}!",
    lockedTeaser: "Here you listen and find the word." },
  { index: 2, art: 2, title: "What it means",
    narration: "The words want to tell you what they mean.",
    lockedTeaser: "Here you hear the meaning and find the picture." },
  /** 3장만 놀이가 다르다 — 한글의 «흩어진 글자» 자리에 «같은 소리»가 들어온다. */
  { index: 3, art: 3, title: "Same sound",
    narration: "Listen! Some words end the same way.",
    lockedTeaser: "Here you gather the words that rhyme." },
  { index: 4, art: 5, title: "Ask about it",
    narration: "Shall we take the five words home, {이름}?",
    lockedTeaser: "Here you look for the words at home." },
] as const;

/**
 * 그 언어의 장들. `slotCount`로 앞에서 자른다 — 「낱말놀이 2 → 토론 2」(VITE_BOOK_TALK)는 2,
 * 종전 부록은 4(기본값 — 인자 없는 호출부는 한 글자도 안 바뀐다). 아직 그 언어판이 없으면
 * 한국어로 떨어진다(낱말과 같은 규칙).
 */
export function appendixSlotsFor(language: "ko" | "en", slotCount = 4): readonly AppendixSlot[] {
  const all = language === "en" ? APPENDIX_SLOTS_EN : APPENDIX_SLOTS;
  const n = Math.max(1, Math.min(all.length, slotCount));
  // ⚠️ 꽉 찬 길이(기본 호출)는 **같은 배열 레퍼런스**를 돌려준다 — `rhymeCollect.test.ts`가
  //    `appendixSlotsFor("ko") === APPENDIX_SLOTS`를 참조 동일성으로 잡는다. slice()는 길이가
  //    같아도 새 배열을 만들어 그 불변식을 깬다(OFF 경로 "한 글자도 안 바뀐다"엔 레퍼런스도 포함).
  return n === all.length ? all : all.slice(0, n);
}

/**
 * 서사의 이름 자리를 채운다. 이름이 비면 토큰만 지운다(문장은 그대로 성립).
 *
 * ⚠️ 영어 문장은 `{이름}'s`처럼 **소유격이 토큰 뒤에** 붙는다. 이름이 비면 그 `'s`도 함께
 *    지워야 `'s book`이 남지 않는다 — 한국어의 `{이름}의`를 지우는 것과 같은 일이다.
 */
export function narrationFor(slot: AppendixSlot, authorName: string): string {
  const name = authorName.trim();
  if (!name) {
    return slot.narration
      .replace(/\{이름\}의\s*/g, "")
      .replace(/\{이름\}[’']s\s*/g, "")
      .replace(/,\s*\{이름\}([!?.])/g, "$1")   // "…the book, {이름}!" → "…the book!"
      .replace(/\s*with \{이름\}/g, "")
      .replace(/\{이름\}/g, "");
  }
  return slot.narration.replace(/\{이름\}/g, name);
}
