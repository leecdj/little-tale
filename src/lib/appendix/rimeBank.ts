/**
 * rimeBank.ts — **운(rime) 가족 은행.** 영어 부록 3장(운 맞는 낱말 모으기)이 쓰는 재료다.
 *
 * ## 왜 이게 3장인가 (편집장 확정 2026-08-23)
 * 한국어 부록 3장은 **글자 쌓기**다(살·금·살·금). 한글은 네모 한 칸이 곧 한 소리라 조각이
 * 눈에 보이는데, 영어엔 그 단위가 없다 — `fluttered`를 나눌 자리는 글자에 안 적혀 있다.
 * 그래서 영어가 대신 쓰는 것이 **운**이고, 영어 그림책이 원래부터 하던 놀이이기도 하다.
 * 편집장이 세 안(음절 쌓기 · 소리 조각 · 운 모으기) 중 이것을 골랐다.
 *
 * ## 은행의 규칙
 * · 낱말은 **교육부 초등 권장 어휘**(`docs/content/en-level/moe-basic-vocab.json`) 안이거나,
 *   그림책 사물·소리말이어야 한다. 어려운 낱말로 운을 맞추면 놀이가 시험이 된다.
 * · 한 가족은 **최소 4개** — 세 개짜리는 화면에서 놀이가 안 된다(고를 것이 없다).
 * · **철자 가족**으로 묶는다(`-ake`: cake bake lake). 발음 기호로 묶으면 아이가 눈으로 못 찾는다.
 *   ⚠️ 처음엔 `tiptoe`를 소리가 같다고 `-ow`에 넣었다가 되돌렸다(테스트가 잡았다) —
 *   `tiptoe`는 `-oe`로 끝나므로 판에서 아이가 «같은 글자»를 못 찾는다. **소리로 묶고 싶은
 *   유혹이 이 은행의 주된 실패 모드**다. 어미 철자가 같지 않으면 같은 가족이 아니다.
 *
 * ⚠️ 여기 낱말을 늘릴 때 **책 본문에 없는 낱말이어도 된다.** 이 은행은 놀이판의 보기이지
 *    그 책의 낱말이 아니다 — 책의 낱말은 `wordDictionaryEn.ts`가 준다.
 */

/** 운 가족: 철자 어미 → 그 어미로 끝나는 쉬운 낱말들. */
export const RIME_BANK: Record<string, readonly string[]> = {
  op: ["hop", "top", "pop", "stop", "shop", "drop"],
  at: ["cat", "hat", "bat", "flat", "that"],
  ug: ["bug", "hug", "mug", "jug", "rug"],
  ig: ["big", "dig", "pig", "wig"],
  ake: ["cake", "bake", "lake", "make", "take", "wake"],
  ight: ["light", "night", "bright", "right", "tight"],
  all: ["ball", "tall", "wall", "call", "fall", "small"],
  ing: ["sing", "ring", "king", "wing", "thing", "swing"],
  ell: ["bell", "tell", "well", "smell", "shell"],
  ate: ["plate", "gate", "late", "skate"],   // ⚠️ eight는 뺐다 — 소리는 같아도 철자가 -ate가 아니다
  ap: ["clap", "flap", "map", "nap", "tap"],
  ump: ["jump", "bump", "lump", "pump"],
  ot: ["dot", "hot", "pot", "spot", "not"],
  ow: ["snow", "blow", "grow", "slow", "know", "low"],
  ock: ["clock", "sock", "rock", "lock", "knock"],
  ick: ["kick", "pick", "sick", "thick", "stick"],
  and: ["hand", "sand", "stand", "land"],
  un: ["sun", "run", "fun", "bun"],
  ed: ["bed", "red", "sled", "fed"],
  /* ── [ADR-0054 · Phase 2] 아래 넷은 2026-09-05에 늘렸다 ──
     영어 부록을 산문에 맞추자 **풀 전체에 운 낱말이 하나도 없는 배경**이 여섯 생겼고,
     그 책들은 3장이 통째로 사라질 참이었다. 고치는 길이 둘이었는데 —
     ⓐ 표제어를 다시 매긴다(그림을 열어 보고 판정 + 낱말이 바뀐다)
     ⓑ **은행에 가족을 늘린다**(그림도 낱말도 안 건드린다)
     넷은 ⓑ로 닫혔다. 넷 다 **그 책 산문에 이미 있는 낱말**이고 은행 규칙을 지킨다:
     철자 어미가 같고 · 가족이 4개 이상이고 · 교육부 초등 권장 어휘 안이다. */
  ay: ["play", "day", "say", "way", "clay", "sway"],
  air: ["chair", "hair", "pair", "stair"],
  ass: ["grass", "glass", "class", "pass"],
  eed: ["seed", "feed", "need", "weed"],
  ble: ["rumble", "bubble", "tumble", "mumble"],         // ⚠️ head·bread는 -ead다
  /* -oor는 아이 어휘에 door·floor·poor 셋뿐이라 은행에서 뺐다(넷 미만 = 판이 안 선다).
     four는 -our라 애초에 이 가족이 아니었다. floor는 운 없이 간다. */
  ong: ["song", "long", "strong", "along"],
  y: ["dry", "cry", "fly", "sky", "try", "my"],
  ush: ["hush", "brush", "rush", "push"],
  ix: ["mix", "six", "fix"],
  oon: ["spoon", "moon", "soon", "noon"],
  own: ["brown", "down", "town", "crown"],
  eet: ["sweet", "feet", "meet", "street"],
  ook: ["look", "book", "cook", "took"],
  arm: ["warm", "arm", "farm"],
  ill: ["still", "hill", "will", "fill", "spill"],
  eat: ["beat", "eat", "heat", "meat", "seat"],
  ave: ["brave", "cave", "wave", "save"],
  ad: ["glad", "sad", "mad", "bad", "dad"],
  id: ["did", "hid", "kid", "lid"],
};

/** 그 운 가족의 낱말들. 없는 가족이면 빈 배열. */
export function rimeFamily(rime: string): readonly string[] {
  return RIME_BANK[rime] ?? [];
}

/**
 * 놀이가 성립하는 운인가 — **가족이 넷 이상**이어야 한다.
 * 셋이면 아이가 고를 것이 사실상 둘이라 판이 서지 않는다.
 */
export function isPlayableRime(rime: string | undefined): boolean {
  return !!rime && rimeFamily(rime).length >= 4;
}
