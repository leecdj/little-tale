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
    /**
     * 🔴 **턴 선굽기는 아이 이름을 안 받는다** (편집장 지시 2026-10-07).
     *
     * 챗 턴 문장에는 이름이 안 들어가므로(아래 ⑨가 전수로 못박는다) 서버가 알 필요가 없고,
     * 알면 `script.includes(name)` 이 **챗이 말한 보통 낱말을 이름으로 오인**해 씨딩분
     * 6,084개를 통째로 버리고 그 턴을 무음으로 만든다(라이브 A/B: "토토" 3.8초 히트 ↔
     * "하늘" 11.4초 미스). 게다가 그 값은 `authorName` = **아이 실명**이라, 쓰지도 않을
     * 개인정보를 서버로 보내던 셈이다.
     *
     * 두 훅은 `childName` 을 **계속 받는다** — `kind:"question"` 폴백(플래그 롤백 경로)이
     * 아직 그 판정을 쓴다. 비상 경로라 건드리지 않았다.
     */
    const childName = /childName:\s*([^,\n}]+)/.exec(seg)?.[1]?.trim();
    if (site === "prewarmTurnAudio(") {
      assert.equal(
        childName,
        undefined,
        "턴 선굽기에 childName 이 되돌아왔다 — 보통 낱말이 아이 이름과 같기만 하면 그 턴이 " +
          "무음이 된다(2026-10-07에 걷어낸 그 결함).",
      );
    } else {
      assert.equal(childName, "customCharacter?.authorName ?? undefined", `${site} 의 childName 식이 갈렸다`);
    }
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
test("⑨ 챗 턴은 어디서도 이름에 종속되지 않는다 — 전 질문 × 전 테마 × 전 시드 × 두 말 (ADR-0048)", async () => {
  const { renderAuthoredTurn } = await import(
    "../../supabase/functions/_shared/prompts/companionTemplates.ts"
  );
  const { deriveGameStateV2 } = await import(
    "../../supabase/functions/_shared/prompts/companionGameState.ts"
  );
  /**
   * 🔴 **범위를 Q1·한국어(24턴)에서 «전 질문 × 전 테마 × 전 시드 × 두 말»(3,216턴)로 넓혔고,
   *    판정 방법을 바꿨다** (2026-10-07).
   *
   * 이 가드는 이제 **서버가 이름을 안 받는 근거 전부**다. `generate-tts` 턴 분기가
   * `childName` 을 받지 않게 됐으므로, 「챗에 이름이 들 수 없다」를 **런타임이 아니라
   * 여기서** 지킨다. 종전 범위는 Q1·ko·빈 상태뿐이라 그 밖에서 이름이 들어와도 몰랐다.
   *
   * ## 🔴 판정은 `isNameBearingText` 로 하지 않는다 — 그 함수가 이 사고의 원인이다
   *
   * 그것은 `문장.includes(이름)` 이다. 이름이 **보통 낱말 안에 우연히** 들어 있기만 해도
   * 참이 되고, 바로 그래서 라이브에서 낭독이 죽었다(「하늘」이라는 아이에게 「**하늘**에서
   * 길을 알려 줬어」가 이름 문장으로 판정돼 씨딩분 6,084개를 못 쓰고 11.4초 콜드 → 무음).
   *
   * 이 가드를 그 함수로 짜 봤더니 **그 자리에서 거짓 양성 13건**이 났다 — 검사용 이름
   * 「체가」가 이런 문장들 안에 있었다(2026-10-07 실측):
   *
   *     "팀 **전체가** 소리쳤어!"              "숲 **전체가** 시무룩해졌어!"
   *     "꽃밭 **전체가** 작은 별들로 …"         "작은 생명**체가** 움직이고 있어!"
   *
   * 그래서 **정확한 불변식 하나**만 쓴다: **이름을 바꾸면 문장이 달라지는가.**
   * 글자가 어떻게 생겼든 이름에 «종속»되면 잡고, 우연히 같은 글자는 안 잡는다.
   * 이것은 씨더(`seed_turn_tts.ts`)가 「전역에 올릴 것」을 고르는 바로 그 방법이라,
   * 새로운 신뢰 가정을 들여오지 않는다 — 이미 쓰고 있던 자[尺]를 가드로 세운 것이다.
   */
  const PAIR_A = { childName: "체가", heroName: "체나" };
  const PAIR_B = { childName: "첵강", heroName: "첵낭" };
  /** 유일한 판정 — 루프와 decoy가 **같은 이 줄**을 탄다. */
  const differs = (a: readonly string[], b: readonly string[]) => a.join("\n") !== b.join("\n");
  const bound: string[] = [];
  let turnsChecked = 0;
  for (const language of ["ko", "en"]) {
    for (const theme of ["adventure", "magic", "friendship", "family", "growth", "nature"]) {
      for (const seed of [0, 1, 2, 3]) {
        // 선택지마다 frontier를 넓힌다 — 안 넓히면 빈 답변 하나만 보고 이후 턴을 통째로 놓친다
        // (씨더가 2026-08-27에 실제로 그렇게 짜서 코퍼스를 과소 집계했다).
        let frontier: Array<Array<{ question: string; answer: string; optionId: string }>> = [[]];
        for (let q = 1; q <= 10; q++) {
          const next: typeof frontier = [];
          const seen = new Set<string>();
          for (const answers of frontier) {
            const state = deriveGameStateV2(answers, theme, seed);
            const sk = JSON.stringify(state);
            if (seen.has(sk)) continue;
            seen.add(sk);
            const render = (p: typeof PAIR_A) => {
              const t = renderAuthoredTurn({ q, theme, seed, ...p, state, language });
              return [...t.say, t.questionBubble].map((b: string) => b.trim()).filter(Boolean);
            };
            const a = render(PAIR_A);
            const b = render(PAIR_B);
            turnsChecked++;
            if (a.join("\n") !== b.join("\n")) {
              bound.push(`${language}/${theme}/${seed}/Q${q}`);
            }
            const t = renderAuthoredTurn({ q, theme, seed, ...PAIR_A, state, language });
            for (const c of t.choices) {
              next.push([...answers, { question: t.questionBubble, answer: c.value, optionId: c.id }]);
            }
          }
          frontier = next;
        }
      }
    }
  }
  // 범위가 조용히 쪼그라드는 것을 막는다 — 실측 3,216턴(ko·en 각 1,608).
  assert.ok(
    turnsChecked >= 3200,
    `검사한 턴이 ${turnsChecked}건뿐이다 — 범위가 줄었다(실측 3,228 = 턴 3,216 + 마무리멘트 12). BFS가 선택지로 안 넓어지면 ` +
      "이 가드는 첫 턴만 보고 초록이 된다(2026-08-27 씨더 과소집계와 같은 함정).",
  );
  /**
   * 🔴 **이 검사가 실제로 빨개지는지 스스로 증명한다** — 루프와 **같은 판정 함수**로.
   *
   * 검수가 두 번 잡은 병이다: decoy를 루프와 다른 코드로 짜 두면 그건 «그 비교의 성질»만
   * 증명하고 루프가 그 비교를 쓰는지는 아무것도 안 지킨다(2026-09-05 FAIL). 그래서
   * 판정을 `differs` 한 줄로 묶고 루프·decoy가 둘 다 그것을 부른다 — 약화시키면 여기가 먼저 깨진다.
   */
  const decoyA = ["안녕! 나는 밀리야.", "체가야, 오늘도 신나는 하루야!"];
  const decoyB = ["안녕! 나는 밀리야.", "첵강아, 오늘도 신나는 하루야!"];
  assert.equal(
    differs(decoyA, decoyB),
    true,
    "이름이 들어간 턴을 못 잡는다 — 판정이 무력화됐다. 이 줄은 위 루프와 **같은 함수**를 부른다.",
  );
  // 거짓 양성 쪽도 못박는다 — 「전체가」에 「체가」가 들어 있어도 **종속이 아니다**(그게 이 사고다).
  const coincidence = ["팀 전체가 소리쳤어!", "작은 생명체가 움직이고 있어!"];
  assert.equal(
    differs(coincidence, coincidence),
    false,
    "우연히 같은 글자를 이름 종속으로 본다 — `isNameBearingText` 로 되돌아간 것이다(그게 라이브 무음의 원인).",
  );

  /**
   * 🔴 **범위 밖에서 불변식이 깨졌다 — 그래서 범위를 넓힌다** (2026-10-07 오후 사고).
   *
   * 위 루프는 `renderAuthoredTurn`(Q1~Q10)만 돈다. 그런데 **챗이 말하는 줄은 그것만이
   * 아니었다** — 피날레 마무리 멘트(`companionWrapUp.ts`)가 아이 실명을 호명하고 있었고,
   * 그 줄은 버블 경로로 승격돼 **같은 턴 TTS 를 탄다.** 「전 턴 이름 종속 0」이라는 측정이
   * 참이면서도 공개 버킷에 이름이 들어간 이유가 그것이다.
   *
   * 교훈: **«전수»의 범위를 말하지 않으면 그 주장은 범위 밖에서 깨진다.**
   * 그래서 여기서 턴 TTS 를 타는 **다른 문구들까지** 같은 자로 잰다.
   */
  const { companionWrapUpText, WRAP_UP_THEMES } = await import("./companionWrapUp.ts");
  for (const language of ["ko", "en"]) {
    for (const theme of WRAP_UP_THEMES as string[]) {
      turnsChecked++;
      const a = [companionWrapUpText(theme, PAIR_A.childName, language)];
      const b = [companionWrapUpText(theme, PAIR_B.childName, language)];
      if (differs(a, b)) bound.push(`마무리멘트/${language}/${theme}`);
    }
  }

  assert.deepEqual(
    bound,
    [],
    "🔴 **챗 턴에 이름이 들어왔다.** 그 턴은 전역 씨딩이 불가해져 매 세션 콜드로 구워지고, " +
      "대기 상한 8초를 넘기면 **무음**이 된다(ADR-0046이 인사 분할까지 해가며 막던 그 결함). " +
      "게다가 2026-10-07부터 `generate-tts` 턴 분기가 `childName` 을 **안 받으므로**, 이름에서 " +
      "유도된 문장이 **공개 전역 버킷에 그대로 올라가** q9 membership oracle 이 되살아난다. " +
      "되살리려면 ADR-0041 개정 절과 ADR-0046을 먼저 읽고 런타임·씨더·이 가드 **셋을 함께** " +
      "되살릴 것: " + [...new Set(bound)].slice(0, 12).join(", ") + (bound.length > 12 ? ` …외 ${bound.length - 12}건` : ""),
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

/**
 * 🔴 [늦은 합류 2026-10-07] **상한을 넘겨도 소리를 버리지 않는다** — 그런데 그 배선이
 *    «판정만 있고 안 쓰는» 모양이 되면 아무것도 안 지킨다(오늘 `length` 가드에서 겪은 함정).
 *
 * 그래서 소스로 네 가지를 못박는다:
 *   ① 상한 초과 갈래가 `fetched` 를 **다시 기다린다**(안 그러면 늦은 소리가 아무 데도 안 간다)
 *   ② 그 안에서 `shouldLateJoin` 으로 **판정**한다(조건을 여기서 손으로 다시 쓰면 갈라진다)
 *   ③ 합류는 **`startAudio` 같은 함수**를 탄다(두 벌로 베끼면 한쪽만 고쳐진다 — 이 파일의 사고 이력)
 *   ④ 실측 오프셋 **개수가 버블 수와 같을 때만** 참으로 넘긴다(한 칸 밀린 오프셋은 없느니만 못하다)
 */
test("⑪ 늦은 합류 — 상한 초과 뒤에도 소리를 기다리고, 판정은 shouldLateJoin 한 줄이다", () => {
  const turn = hook.slice(hook.indexOf("const runTurn"), hook.indexOf("const playBubbles"));
  assert.ok(turn.length > 0, "runTurn 블록을 찾지 못했다");

  assert.match(turn, /runTextOnly\(s\.from\);[\s\S]{0,400}?fetched\.then\(/,
    "① 상한 초과 뒤 `fetched` 를 다시 기다리지 않는다 — 늦게 온 소리가 버려진다(그게 Q8·Q2 무음이었다)");
  assert.match(turn, /shouldLateJoin\(\{/,
    "② 합류 판정이 `shouldLateJoin` 이 아니다 — 조건을 손으로 다시 쓰면 순수 테스트와 갈라진다");
  assert.match(turn, /startAudio\(late,/,
    "③ 늦은 합류가 `startAudio` 를 안 탄다 — 오디오 시작부가 두 벌이 되면 한쪽만 고쳐진다");
  assert.match(turn, /hasRealOffsets:\s*Array\.isArray\(late\.offsets\)\s*&&\s*late\.offsets\.length === seg\.length/,
    "④ 오프셋 **개수**를 안 센다 — 한 칸 밀린 오프셋으로 되감으면 글과 소리가 어긋난다");

  // 평소 경로가 바뀌지 않았는지 — 상한 안에 도착하면 구간 **처음**부터다.
  assert.match(turn, /startAudio\(audio,\s*s\.from\)/,
    "평소 경로가 구간 처음에서 시작하지 않는다 — 늦은 합류가 정상 경로를 덮었다");
});

/**
 * 🔴 [게임 뒤 깜빡임 2026-10-07] 게임이 걷히는 **그 프레임**에 이미 「…」가 서 있어야 한다.
 *
 * 편집장: 「게임 끝나고 나면 이전 버블 **게임하기가 있다가 다시 사라졌다가** … 나왔다가
 * 버블이 나온다.」 원인은 순서였다 — 게임을 닫고 **그다음에** 질문을 가져오니, 그 사이
 * 한 커밋 동안 아이가 **방금 누른 버튼**을 다시 본다.
 *
 * 지키는 것: `setIsLoading(true)` 가 `setGameSlot(null)` **앞**에 있을 것. 순서가 뒤집히면
 * 그 창이 그대로 돌아오고, 눈으로는 한 프레임이라 거의 안 잡힌다(그래서 소스로 센다).
 */
test("⑫ 게임 종료 — 「…」를 세운 뒤에 게임을 닫는다(옛 제안 버블이 혼자 보이는 창 금지)", () => {
  const block = studio.slice(studio.indexOf("const finishGame"), studio.indexOf("const finishGame") + 900);
  assert.ok(block.length > 0, "finishGame 블록을 찾지 못했다");
  const loading = block.indexOf("setIsLoading(true)");
  const close = block.indexOf("setGameSlot(null)");
  const deliver = block.indexOf("deliverHeldQuestionRef.current?.()");
  assert.ok(loading > 0, "게임 종료가 기다림을 선언하지 않는다 — 옛 「게임하기」 버블이 한 프레임 보인다");
  assert.ok(close > 0 && deliver > 0, "게임 닫기·질문 배달이 둘 다 있어야 한다");
  assert.ok(loading < close, "「…」가 게임 닫기보다 **뒤**다 — 깜빡임이 돌아온다");
  assert.ok(close < deliver, "질문 배달이 게임 닫기보다 앞이면 낭독이 게임 소리 위에 겹친다");
});

/**
 * 🔴 [검수 적발 2026-10-07] 위 ⑪은 «부르는가»만 본다 — **인자 값**은 안 봤고, 거기 버그가 있었다.
 *
 * `boundaryStartOffset(offsets, want, from)` 의 `want` 는 **1-based** 다
 * (`local = want - from - 1` · `bubbleScheduler.test.ts` 가 그 산술을 고정한다).
 * `joinFrom` 은 0-based 「아직 안 열린 첫 줄」이므로 **반드시 +1** 해야 그 줄의 시작이 나온다.
 *
 * 안 더하면: 한 칸 **이른** 경계(= 이미 열린 줄)로 되감고, 가장 흔한 `joinFrom = s.from + 1`
 * 에서는 `at === 0` 이 되어 `at > 0` 가드에 걸려 **되감기가 통째로 스킵**된다 —
 * 소리가 세그먼트 처음부터 다시 울린다. 주석이 약속한 것과 정반대다.
 */
test("⑬ 늦은 합류 되감기 — `want` 에 1-based 를 준다(joinFrom + 1)", () => {
  const turn = hook.slice(hook.indexOf("const runTurn"), hook.indexOf("const playBubbles"));
  assert.match(
    turn,
    /boundaryStartOffset\(audio\.offsets,\s*joinFrom \+ 1,\s*s\.from\)/,
    "되감기 인자가 1-based 가 아니다 — 한 칸 이른 줄로 되감거나(또는 0이 되어) 되감기가 스킵된다",
  );
});

/**
 * 🔴 [검수 적발 2026-10-07] **늦은 합류가 글 체인을 멈춰 세우는가.**
 *
 * 멈추지 않으면 글 타이머가 소리보다 먼저 끝에 닿아 **`finish()` 가 울리는 소리를 끊고 카드를
 * 조기에 띄운다.** 그리고 `shouldLateJoin` 이 참인 조건 자체가 「아직 안 열린 줄이 남았다」라,
 * 두 체인이 겹치는 창은 **드문 경우가 아니라 이 기능이 겨냥하는 바로 그 흔한 경우**다.
 */
test("⑭ 늦은 합류 — 글 전용 체인을 «세대»로 무효화한다", () => {
  const turn = hook.slice(hook.indexOf("const runTurn"), hook.indexOf("const playBubbles"));
  assert.match(turn, /let textChain = 0;/, "글 체인 세대가 없다 — 늦은 합류 뒤에도 타이머가 계속 돈다");
  assert.match(turn, /const gen = \+\+textChain;/, "runTextOnly 가 세대를 안 잡는다");
  assert.match(turn, /if \(gen !== textChain \|\| seqRef\.current !== seq \|\| finished\) return;/,
    "글 체인의 step 이 세대를 안 본다 — 무효화해도 계속 돈다");
  assert.match(turn, /audioStarted = true;[\s\S]{0,200}?textChain\+\+;/,
    "소리가 시작될 때 글 체인을 무효로 만들지 않는다");
  // ④ 구간 지역 플래그 — 앞 구간의 끝난 엘리먼트를 보면 Q1 분할 턴에서 합류가 막힌다.
  assert.match(turn, /audioAlreadyPlaying:\s*audioStarted,/,
    "합류 판정이 구간 지역 플래그가 아니다 — 앞 구간의 stale 엘리먼트로 거짓 양성이 난다");
});
