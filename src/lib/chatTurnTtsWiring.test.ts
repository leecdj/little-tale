import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * 챗 낭독 턴 원테이크(ADR-0041)의 **배선 계약**을 소스에서 확인한다.
 *
 * 왜 소스 검사인가: 지키려는 것이 "화면에 무엇이 보이나"가 아니라 **"어느 전략으로 도는가"**이고,
 * 그 판정은 훅 안의 분기 한 줄이다. 컴포넌트 테스트로 도달하려면 오디오 언락·Storage·Edge를
 * 전부 세워야 하는데 정작 계약은 한 줄이다(`audioStartGateWiring.test.ts`와 같은 방침).
 *
 * 🔴 지키는 것 셋:
 *   ① 플래그는 **기본 OFF** — 켜지 않으면 종전 Typecast 버블별 경로 그대로다. 되돌리기가 공짜여야 한다.
 *   ② 턴 경로는 **조인된 스크립트를 보내지 않는다** — bubbles를 보낸다. 클라이언트가 스크립트를
 *      만들면 스크립트의 원본이 둘이 되어 씨더 해시와 갈라지고 캐시가 영구 미스된다.
 *   ③ 턴 경로에는 **배속·쉼 타이머가 없다** — 시간축 신축과 하드코딩 쉼을 없애는 게 이 작업의 목적이다.
 */
const srcDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const codeOnly = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
const hook = codeOnly(readFileSync(join(srcDir, "hooks/useBubbleSequencer.ts"), "utf8"));
const cache = codeOnly(readFileSync(join(srcDir, "lib/turnAudioCache.ts"), "utf8"));
const flagSrc = codeOnly(readFileSync(join(srcDir, "lib/chatTurnFlag.ts"), "utf8"));
const q1 = codeOnly(readFileSync(join(srcDir, "lib/q1VoicePrefetch.ts"), "utf8"));
const qAudio = codeOnly(readFileSync(join(srcDir, "hooks/useQuestionAudio.ts"), "utf8"));
const studio = codeOnly(readFileSync(join(srcDir, "pages/StoryStudio.tsx"), "utf8"));

test("① 턴 모드 플래그는 기본 OFF — 명시적으로 «1»일 때만 켜진다", () => {
  assert.match(
    flagSrc,
    /import\.meta\.env\.VITE_CHAT_TTS_TURN === "1"/,
    "기본값이 ON이 되면 되돌리기가 공짜가 아니게 된다",
  );
  assert.match(hook, /if \(TURN_MODE\)\s*\{\s*runTurn\(/, "playBubbles가 플래그로 전략을 갈라야 한다");
  assert.match(hook, /isChatTurnTtsEnabled\(\)/, "훅도 단일 스위치를 봐야 한다");
});

/**
 * 🔴 [회귀 2026-08-27] 선굽기가 플래그를 안 보고 있었다. 플래그 OFF인 프로덕션에서도
 * 매 「이야기 시작」마다 Gemini 콜드 합성 1회를 태웠고(bucketId가 매번 새 UUID라 100% 미스),
 * 그 오디오를 읽는 runTurn은 플래그 ON일 때만 돈다 — **아무도 안 듣는 소리에 돈을 썼다.**
 * 게다가 await라 지금 살아 있는 버블별 워밍이 최대 7.3초 밀렸다.
 */
test("⑥ Q1 선굽기는 플래그 뒤에 있고, 공유 캐시를 거친다", () => {
  const turnWarm = q1.indexOf("isChatTurnTtsEnabled()");
  assert.ok(turnWarm > 0, "선굽기가 플래그를 보지 않는다 — 플래그 OFF에서도 합성비가 나간다");
  assert.match(q1, /requestTurnAudio\s*\(/,
    "raw fetch로 데우면 재생이 isTurnAudioInFlight로 인지하지 못해 대기 상한 분기가 죽는다");
  // kind:"turn" 요청은 캐시 모듈에만 있어야 한다 — 여기서 직접 만들면 서킷브레이커·중복방지 밖이다
  assert.ok(!/kind:\s*"turn"/.test(q1), "턴 요청 본문을 선굽기가 직접 만들면 안 된다");
});

test("② 턴 요청은 bubbles를 보낸다 — 조인된 스크립트를 클라이언트가 만들지 않는다", () => {
  const body = cache.match(/kind: "turn"[^}]*\}/);
  assert.ok(body, 'kind:"turn" 요청 본문을 찾지 못했다');
  assert.match(body[0], /bubbles/, "bubbles를 보내야 서버가 스크립트의 유일한 원본이 된다");
  for (const [name, src] of [["훅", hook], ["캐시", cache]] as const) {
    assert.ok(!/turnScript\s*\(/.test(src), `${name}이 turnScript를 부르면 스크립트 원본이 둘이 된다 — 서버에만 둘 것`);
  }
});

test("④ 훅은 generate-tts를 직접 부르지 않는다 — 선굽기와 겹치면 같은 턴을 두 번 합성한다", () => {
  const turn = hook.slice(hook.indexOf("const runTurn"), hook.indexOf("const playBubbles"));
  assert.ok(turn.length > 0, "runTurn 블록을 찾지 못했다");
  assert.ok(
    !/fetch\s*\(/.test(turn),
    "턴 경로가 직접 fetch하면 진행 중인 선굽기와 겹친다 — requestTurnAudio를 거칠 것(지갑은 이미지와 공유)",
  );
  assert.match(turn, /requestTurnAudio\s*\(/, "공유 캐시를 거쳐야 진행 중 요청에 합류한다");
  assert.match(turn, /turnAudioWaitCapMs\s*\(/, "대기 상한은 턴 프로파일로 다시 유도한 값을 써야 한다");
});

test("③ 턴 경로엔 배속·쉼이 없다 — 신축과 하드코딩 쉼을 없애는 게 목적이다", () => {
  const turn = hook.slice(hook.indexOf("const runTurn"), hook.indexOf("const playBubbles"));
  assert.ok(turn.length > 0, "runTurn 블록을 찾지 못했다");
  assert.ok(!/applyChatPlaybackRate|CHAT_PLAYBACK_RATE/.test(turn), "턴 경로에 배속이 남아 있다");
  assert.ok(!/advanceGapMs|BUBBLE_GAP_MS/.test(turn), "턴 경로에 하드코딩 쉼이 남아 있다");
  // reveal은 타이머가 아니라 재생 위치가 정한다 — 소리와 글이 구조적으로 붙는 지점.
  assert.match(turn, /ontimeupdate/, "턴 경로의 reveal은 timeupdate가 몰아야 한다");
});

/**
 * 🔴 결정성 계약 — 선굽기가 데운 키와 재생이 조회하는 키가 **글자 그대로** 같아야 한다.
 * 다르면 워밍이 통째로 무효가 되고, 이름 든 턴은 스토리 스코프가 갈려 같은 턴을 두 번 합성한다.
 * (q1VoicePrefetch가 같은 이유로 같은 경고를 달고 있다 — 2026-07-11 실사고.)
 * 이 어긋남은 **조용하다**: 타입도 테스트도 안 깨지고 합성비만 두 배가 된다.
 */
test("⑤ 음성 네 경로가 **세션 고정** 네임스페이스를 쓴다 — 도중에 바뀌는 값 금지", () => {
  /**
   * 🔴 [라이브 결함 2026-08-28] 네 호출부가 `currentStoryId ?? ttsSessionIdRef.current`를 썼는데
   * `currentStoryId`는 **세션 도중에 생긴다**(로그인 게이트 도입 후 Q1보다 먼저). 그 순간
   * 선굽기가 쓴 `q1pre-…`와 재생이 조회하는 `story_…`가 갈려 **Q1만 무음**이 됐다
   * (Q2부터 멀쩡 = 이름 없는 턴은 전역 t{n}/이라 storyId 무관). 스토리지에 같은 해시가 두
   * 네임스페이스에 각각 합성된 흔적이 남아 확정했다.
   *
   * 앞선 두 라운드에서 «두 곳 비교 → 세 곳 비교»로 넓혔는데도 **네 번째(선굽기 모듈)** 에서
   * 터졌다. 그래서 이제 «서로 같은가»가 아니라 **«도중에 안 바뀌는 값인가»** 를 본다 —
   * 그게 진짜 계약이다.
   */
  // [ADR-0045] 네 번째 자리(`prefetchTeaserNarration`)는 사라졌다 — 티저 산문 낭독이 폐지됐다.
  //   리빌 편지 문구는 questionAudio 폴백이 읽으므로 첫 자리에 이미 포함돼 있다.
  const SITES = ["useQuestionAudio({", "useBubbleSequencer({", "prewarmTurnAudio("];
  for (const site of SITES) {
    const at = studio.indexOf(site);
    assert.ok(at > 0, `${site} 호출부를 찾지 못했다`);
    const seg = studio.slice(at, at + 400);
    const storyId = site === "prewarmTurnAudio("
      ? /prewarmTurnAudio\(\s*([^,\n]+)/.exec(seg)?.[1]?.trim()
      : /storyId:\s*([^,\n]+)/.exec(seg)?.[1]?.trim();
    assert.equal(
      storyId,
      "ttsSessionIdRef.current",
      `${site} 가 세션 고정 값을 안 쓴다 — 도중에 바뀌면 선굽기가 데운 캐시를 못 찾는다`,
    );
    const childName = /childName:\s*([^,\n}]+)/.exec(seg)?.[1]?.trim();
    assert.equal(childName, "customCharacter?.authorName ?? undefined", `${site} 의 childName 식이 갈렸다`);
  }
  // 🔴 세션 도중에 값이 바뀌는 원인 자체를 금지한다.
  const code = studio.replace(/\/\/[^\n]*/g, "");
  assert.ok(
    !/currentStoryId\s*\?\?\s*ttsSessionIdRef/.test(code),
    "TTS 네임스페이스에 currentStoryId를 섞으면 세션 도중에 값이 바뀐다 — 그게 Q1 무음의 원인이었다",
  );
});

/**
 * [ADR-0041 ①②] 한 줄 낭독(힌트 카드 라벨 · 오퍼/피날레 폴백)도 턴 경로를 탄다.
 *
 * 🔴 왜: 버블만 옮겼더니 같은 화면에서 «버블=Leda, 카드 라벨=Typecast child»가 되어
 * **아이 목소리가 둘**이 됐다. 아이가 "누가 말하는 거지?"가 되는 건 이번 작업이 없애려던 문제다.
 * 새 서버 분기를 만들지 않고 `kind:"turn"`에 버블 1개를 보낸다 — 캐시·서킷브레이커·
 * 이중합성 방지를 그대로 물려받는다.
 */
test("⑦ 한 줄 낭독도 플래그 뒤에서 턴 경로를 탄다", () => {
  assert.match(qAudio, /isChatTurnTtsEnabled\(\)/, "플래그를 봐야 되돌리기가 공짜다");
  assert.match(qAudio, /requestTurnAudio\(\s*storyId,\s*\[text\]/,
    "버블 1개짜리 턴으로 보내야 캐시·서킷브레이커를 공유한다");
  // 플래그 OFF 경로(Typecast)는 그대로 남아 있어야 한다 — 되돌리기가 플래그 한 칸이려면
  assert.match(qAudio, /kind: "question"/, "OFF 경로가 사라지면 되돌릴 수 없다");
});

/**
 * [Q1 무음 2026-08-29] take 경계는 **서버가 정하고 클라는 받기만 한다.**
 *
 * 왜 이 계약이 중요한가: Q1은 이름이 들어 씨딩이 불가한 유일한 턴이었고, 그래서 매 세션
 * 콜드 10~12초가 대기 상한 8초를 넘겨 **첫 화면이 통째로 무음**이었다. 인사를
 * «접두부(이름·테마무관) | 장소·초대·질문(씨딩됨)»으로 가르면 풀리는데, 그 경계를
 * 씨더·서버·프런트가 **각자 세면 갈린다** — 씨더가 구워 둔 꼬리를 프런트가 다른 경계로
 * 조회해 캐시가 통째로 빗나간다(ADR-0041에서 실제로 터진 결함 클래스, 그때도 조용했다).
 * 그래서 유도는 `nameHeadCount` 한 곳이고, 프런트는 `turnSplit`을 **그대로 실어 나른다.**
 */
test("⑧ take 경계는 서버가 준 turnSplit뿐 — 클라가 이름으로 다시 세지 않는다", () => {
  assert.match(hook, /runTurn\(bubbles, seq, splitAt\)/, "playBubbles가 경계를 runTurn에 안 넘긴다");
  assert.match(
    hook,
    /const cuts = splitAt > 0 && splitAt < bubbles\.length/,
    "구간을 splitAt에서 유도하지 않는다 — 경계가 클라에서 다시 계산되면 씨딩분과 갈린다",
  );
  // 🔴 클라는 이름으로 경계를 **추론하지 않는다**. 하면 서버 규칙과 조용히 갈린다.
  assert.ok(
    !/nameHeadCount|childName\s*\)\s*\?\s*1/.test(hook),
    "훅이 이름으로 경계를 스스로 세고 있다 — 원본이 둘이 된다",
  );
  // 버블과 경계는 **한 몸**으로 세팅된다(따로 두면 앞 턴 경계가 남아 엉뚱한 자리에서 갈린다).
  // 원시 세터는 `applySayBubbles` 안에서 **딱 한 번**만 불린다 — 다른 곳에서 부르면
  // 그 경로만 경계 없이 재생돼 조용히 통짜로 돌아간다.
  const setters = studio.match(/\bsetSayBubbles\(/g) ?? [];
  assert.equal(setters.length, 1, "원시 세터를 여러 곳에서 부른다 — applySayBubbles 하나로 모아야 한다");
  const apply = studio.slice(studio.indexOf("const applySayBubbles"));
  assert.ok(
    apply.indexOf("setSayBubbles(") > 0 && apply.indexOf("setSayBubbles(") < 300,
    "유일한 세터 호출이 applySayBubbles 안에 있지 않다",
  );
  assert.match(
    studio,
    /playBubbles\(sayBubbles, sayBubblesSplitRef\.current\)/,
    "재생에 경계를 안 넘긴다 — Q1이 통짜 한 take으로 돌아가 다시 무음이 된다",
  );
});

/**
 * [Q1 무음 · 2026-09-05] 인사 **접두부 선굽기는 은퇴했다** — 그 자리를 «왜 은퇴했는가»로 바꾼다.
 *
 * 여기 있던 ⑨번은 «접두부를 이름 확정 직후에 굽는가»를 잠갔다(ADR-0046 인사 분할).
 * ADR-0048이 화자를 밀리로 고정하면서 **인사에 토큰이 0개**가 됐고, 그래서
 * `nameHeadCount`가 늘 0 → 서버가 `turnSplit`을 안 싣고 → 선굽기가 «split이 없으면 굽지 않는다»
 * 에 걸려 **한 장도 굽지 않았다**(라이브 응답으로 확인: `turnSplit` 없음). 죽은 코드를 지키는
 * 가드였으므로 코드와 함께 걷는다.
 *
 * 🔴 **대신 그것을 죽게 만든 불변식을 잠근다.** 인사에 변수가 하나라도 다시 들어오면
 *    Q1은 전역 씨딩 대상에서 빠지고 매 세션 콜드가 된다 — 그게 ADR-0046이 분할까지 해가며
 *    막으려던 «Q1만 무음»이다. 되살릴 일이 생기면 ADR-0046을 먼저 읽을 것.
 */
test("⑨ Q1 인사는 이름에 종속되지 않는다 — 전 테마·전 시드 (ADR-0048)", async () => {
  const { renderAuthoredTurn } = await import(
    "../../supabase/functions/_shared/prompts/companionTemplates.ts"
  );
  const { deriveGameStateV2 } = await import(
    "../../supabase/functions/_shared/prompts/companionGameState.ts"
  );
  /**
   * 🔴 판정은 프로덕션이 쓰는 **그 함수**로 한다 — `isNameBearingText`.
   *
   * 초판은 `nameHeadCount(bubbles, …) !== 0`이었는데, 그 함수는 «선두 연속 구간»만 세므로
   * 이름이 **두 번째 버블**에만 들어가면 0을 돌려준다 — 이름이 실제로 들어갔는데 테스트는
   * 초록이다(검수 지적 2026-09-05, FAIL). 대리 지표로 불변식을 지킬 수는 없다.
   *
   * ⚠️ 서버는 `isNameBearingText(turnScript(bubbles), …)`로 **이어붙인 스크립트**를 검사한다.
   *    여기서 `turnScript`를 import하지 않는 이유는 하나뿐이다 — 그 함수가 사는
   *    `geminiTurnTts.ts`를 앱 tsconfig(`strict: false`) 스코프로 끌어오면 그 파일의
   *    판별 유니온 내로잉이 깨져 typecheck가 통째로 빨개진다(💡 별건, 아래 note).
   *    대신 **버블 단위 검사**를 쓴다: 조인 전 원문을 보므로 정규화가 글자를 지우는 만큼
   *    **서버 판정보다 엄격하다**(놓치는 방향이 아니다).
   */
  const { isNameBearingText } = await import("../../supabase/functions/_shared/tts/ttsHelpers.ts");

  /**
   * 🔴 판정을 **이름 붙은 하나**로 묶는다 — 아래 루프와 decoy가 **같은 코드 경로**를 탄다.
   *
   * 2차 검수가 잡은 것: decoy를 `isNameBearingText`에 직접 걸어 두면 그건 «그 함수의 성질»만
   * 증명하고, 루프가 그 함수를 실제로 쓰는지는 아무것도 안 지킨다. 실제로 루프만
   * `nameHeadCount`로 되돌려도 테스트 9건이 전부 초록이었다(검수자 재현). 「보호하는 척만
   * 하는 가드」— 이번 라운드가 잡으려던 바로 그 병을 decoy가 다시 앓고 있었다.
   * 판정이 한 줄이면 그 줄을 약화시키는 순간 decoy가 먼저 깨진다.
   */
  const isTurnNameBound = (bubbles: readonly string[], name: string) =>
    bubbles.some((b) => isNameBearingText(b, name));

  const bound: string[] = [];
  for (const theme of ["adventure", "magic", "friendship", "family", "growth", "nature"]) {
    for (const seed of [0, 1, 2, 3]) {
      const state = deriveGameStateV2([], theme, seed);
      const t = renderAuthoredTurn({
        q: 1, theme, seed, childName: "체가", heroName: "체나", state, language: "ko",
      });
      const bubbles = [...t.say, t.questionBubble].map((b: string) => b.trim()).filter(Boolean);
      if (isTurnNameBound(bubbles, "체가")) bound.push(`${theme}/${seed}`);
    }
  }
  /**
   * 🔴 **이 검사가 실제로 빨개지는지 스스로 증명한다.** 초판은 `nameHeadCount`를 썼는데
   *    이름이 «두 번째 버블»에만 있으면 0을 돌려줘 초록이었다 — 지키는 척만 하는 가드였다.
   *    합성 픽스처로 그 자리를 못박는다(팔레트를 건드리지 않고).
   */
  const decoy = ["안녕! 나는 밀리야.", "체가야, 오늘도 신나는 하루야!", "무엇부터 해볼까?"];
  assert.equal(
    isTurnNameBound(decoy, "체가"),
    true,
    "이름이 비-선두 버블에 있는데 못 잡는다 — 판정이 대리 지표로 되돌아갔다(검수 2026-09-05 FAIL 사유). " +
      "이 줄은 위 루프와 **같은 함수**를 부른다 — 그래서 판정이 약해지면 여기가 먼저 깨진다.",
  );

  assert.deepEqual(
    bound,
    [],
    "Q1 인사에 아이 이름이 들어갔다 — 그 턴은 전역 씨딩이 불가해져 **매 세션 콜드**로 구워지고, " +
      "대기 상한을 넘기면 Q1이 무음이 된다(ADR-0046이 인사 분할까지 해가며 막던 그 결함). " +
      "되살리려면 ADR-0046을 먼저 읽고 선굽기·씨더·런타임 세 곳을 함께 되살릴 것: " + bound.join(", "),
  );
});

/**
 * 🔴 [Q1 무음 2026-09-15 · 세 번째 갈래] 상한 판정은 **요청을 등록한 뒤**여야 한다.
 *
 * 판정(`isTurnAudioInFlight`)이 `askSegment`보다 앞이면, 재생이 스스로 내는 첫 요청은
 * 판정에 안 잡힌다. 그러면 상한 8000ms는 «선굽기의 story-questions가 본 요청을 이겼는가»라는
 * 순수 레이스에 달리고, 지면(≈절반) 상한이 3000ms로 떨어진다 — 그런데 **캐시 히트조차
 * 브라우저 실왕복이 1.9~3.9초**(유선 데스크탑 CDP 실측, 2026-09-15)라 상한을 넘나들었고,
 * 늦은 합류 금지라 0.6초 늦은 오디오도 통째로 버려졌다. 「Q1이 읽힐 때도 안 읽힐 때도 있다 ·
 * 영어가 더 잦다(왕복이 더 길다)」의 근본원인. 순서가 곧 계약이라 소스에서 잠근다
 * (①~⑧과 같은 방침 — 컴포넌트로 재현하려면 오디오 언락·Edge·타이밍 전부를 세워야 한다).
 */
test("⑩ 대기 상한 판정은 askSegment 뒤 — 자기 요청도 «진행 중»으로 잡혀야 레이스가 없다", () => {
  const turn = hook.slice(hook.indexOf("const runTurn"), hook.indexOf("const playBubbles"));
  const ask = turn.indexOf("const fetched = askSegment(");
  const cap = turn.indexOf("turnAudioWaitCapMs(");
  assert.ok(ask > 0, "askSegment 호출부를 찾지 못했다");
  assert.ok(cap > 0, "turnAudioWaitCapMs 호출부를 찾지 못했다");
  assert.ok(
    ask < cap,
    "상한 판정이 요청보다 앞이다 — 재생이 낸 첫 요청이 판정에 안 잡혀 상한이 3000ms로 떨어지고, " +
      "캐시 히트 왕복(브라우저 1.9~3.9s)이 그 상한을 넘으면 Q1이 무음이 된다(2026-09-15 재현).",
  );
});
