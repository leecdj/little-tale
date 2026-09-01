import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * 주인공 리빌 "반딧불 봉투" 배선 가드 (ADR-0045 — 옛 이름 previewParcelWiring)
 *
 * ## 왜 소스 검사인가
 * 지키려는 계약이 전부 **호출 위치**와 **인자**다 — "어디서 착수했는가", "무엇을 넘기지
 * 않았는가", "두 목록이 한 쌍인가". 렌더 테스트로는 위치를 볼 수 없고, 위치가 틀리면 화면은
 * 멀쩡한데 목적만 조용히 사라진다.
 * `previewImagePersistWiring.test.ts`·`audioStartGateWiring.test.ts`와 같은 방침.
 *
 * ## 이 파일이 물려받은 것 / 버린 것 (ADR-0045)
 * 편지의 문법(1-C·1-E·3-A·3-B·ADR-0037)은 그대로 살아 있어 가드도 그대로 남는다.
 * 버린 것은 **티저 산문 낭독**(teaserNarration) 관련 7종 — 리빌에는 읽어줄 산문이 없다.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (p: string) => readFileSync(join(root, p), "utf8");

const studio = read("src/pages/StoryStudio.tsx");
const parcel = read("src/components/CharacterRevealParcel.tsx");
const chatLog = read("src/components/studio/StudioChatLog.tsx");
const gate = read("src/lib/ttsFallbackGate.ts");
const copy = read("src/lib/characterRevealCopy.ts");
const clientStages = read("src/lib/funnelClient.ts");
const serverStages = read("supabase/functions/_shared/clientFunnelStages.ts");

// ── 자리: Q1, 늦어도 Q2 (ADR-0045 결정 3) ────────────────────────────────────

test("[0045] 리빌은 Q1에 답한 직후 — 단, 초상이 **이미** 준비됐을 때만 그 자리다", () => {
  const fn = studio.slice(studio.indexOf("const handleSendMessage = async"));
  const due = /const revealDue =[\s\S]{0,400}?;/.exec(fn)?.[0] ?? "";
  assert.ok(due.length > 0, "리빌 due 판정을 찾지 못했다");
  assert.match(due, /CHARACTER_REVEAL_AFTER_QUESTION/, "첫 자리(Q1) 상수를 안 쓴다");
  assert.match(due, /CHARACTER_REVEAL_DEADLINE_QUESTION/, "마감 자리(Q2) 상수를 안 쓴다");
  assert.match(
    due,
    /portraitUrlRef\.current !== null/,
    "준비 판정을 ref로 안 한다 — state를 읽으면 답을 고르는 사이 도착한 초상을 못 본다(리빌이 늘 Q2로 밀린다)",
  );
});

test("[0045] 마감 자리에서는 준비 여부를 묻지 않는다 — 조건 없이 열린다", () => {
  const fn = studio.slice(studio.indexOf("const handleSendMessage = async"));
  const due = /const revealDue =[\s\S]{0,400}?;/.exec(fn)?.[0] ?? "";
  // 마감 비교는 준비 판정과 **OR**로 묶여야 한다. AND면 초상이 늦은 아이는 리빌을 영영 못 본다.
  assert.match(
    due,
    /answeredForReveal === CHARACTER_REVEAL_DEADLINE_QUESTION\s*\|\|/,
    "마감 자리가 준비 판정과 AND로 묶였다 — 느린 기기의 아이는 주인공을 못 본다",
  );
});

test("[0045] 리빌은 세션당 한 번 — Q1에서 열렸으면 Q2에선 안 뜬다", () => {
  const fn = studio.slice(studio.indexOf("const handleSendMessage = async"));
  const hook = fn.slice(fn.indexOf("!hasShownCharacterReveal && revealDue"));
  assert.ok(hook.length > 0, "1회성 가드가 없다");
  assert.match(
    hook.slice(0, 200),
    /!hasUnconsumedCharacterReveal\(messages\)/,
    "카드 잔존 가드가 없다 — 복원 직후 같은 턴에 편지가 두 장 뜰 수 있다",
  );
});

test("[0045] 보류 번호를 **카드가 들고 간다** — 자리가 고정이 아니므로 상수로 되찾을 수 없다", () => {
  const fn = studio.slice(studio.indexOf("const handleSendMessage = async"));
  const hook = fn.slice(fn.indexOf("!hasShownCharacterReveal && revealDue"));
  assert.match(hook, /heldQuestionRef\.current = \{ question: nextQuestion/, "보류 ref를 안 세운다");
  assert.match(
    hook,
    /characterReveal: \{ heldQuestion: nextQuestion \}/,
    "카드에 보류 번호를 안 싣는다 — 새로고침 뒤 Q2가 두 번 배달되거나 이야기가 멈춘다",
  );
});

// ── 1-C: 탭이 없다. 편지는 스스로 오고 스스로 열린다 ─────────────────────────

test("[1-C] 선택 단계가 없다 — 탭해야 보는 경로는 사라졌다", () => {
  assert.equal(parcel.includes('"choice"'), false, "봉투에 choice 단계가 되살아났다");
  assert.equal(/onClick/.test(parcel), false, "봉투에 탭 핸들러가 있다 — 부르지 않아도 온다는 계약 위반");
});

test("[1-C] 카드가 뜨는 즉시 착수한다 — 아이의 탭을 기다리지 않는다", () => {
  const fn = studio.slice(studio.indexOf("const handleSendMessage = async"));
  const hook = fn.slice(fn.indexOf("!hasShownCharacterReveal && revealDue"));
  const insertAt = hook.indexOf('block: "character-reveal"');
  const openAt = hook.indexOf("void handleCharacterRevealOpen(revealId)");
  assert.ok(insertAt > 0 && openAt > insertAt, "카드 삽입 직후 착수하지 않는다");
  assert.match(hook.slice(openAt), /return;/, "착수 뒤 return이 없다 — 다음 질문 fetch가 이어진다");
});

test("[1-C] 실패는 아이에게 에러가 아니라 침묵이다 + 자동 재시도 1회", () => {
  const fn = studio.slice(studio.indexOf("const handleCharacterRevealOpen = async"));
  assert.match(fn, /if \(attempt === 1\)[\s\S]{0,400}handleCharacterRevealOpen\(messageId, 2/, "자동 재시도 1회가 없다");
  const abandon = studio.slice(studio.indexOf("const abandonRevealCard"));
  assert.match(abandon.slice(0, 600), /setMessages\(\(prev\) => prev\.filter/, "실패 시 카드를 거두지 않는다");
  assert.match(abandon.slice(0, 600), /flushHeldQuestion/, "실패해도 이야기를 이어야 한다");
  assert.equal(
    /toast\(/.test(abandon.slice(0, 600)),
    false,
    "실패를 토스트로 아이에게 읽힌다 — 이 자리에서 가장 나쁜 결과",
  );
});

test("[1-C] 복원된 미완성 카드를 다시 몬다 — 막다른 카드 금지", () => {
  assert.match(
    studio,
    /msg\.block === "character-reveal" &&\s*\n?\s*msg\.revealPhase !== "done"/,
    "미완성 카드 복원 감시가 없다",
  );
  assert.match(studio, /drivenRevealCardsRef/, "중복 착수 가드가 없다");
});

// ── 1-A: 말이 먼저, 편지가 나중, 그 다음 얼굴 ────────────────────────────────

test("[1-A] 편지는 문구보다 늦게 붙는다 — 동시에 뜨면 '튀어나온다'로 읽힌다", () => {
  assert.match(parcel, /setLetterVisible\(true\), ANNOUNCE_MS/, "편지 등장 지연이 없다");
});

test("[1-A 2차] 문구도 한 박자 뒤에 붙는다 — 답하자마자 들이대지 않는다", () => {
  const fn = studio.slice(studio.indexOf("const handleSendMessage = async"));
  const hook = fn.slice(fn.indexOf("!hasShownCharacterReveal && revealDue"));
  const delayAt = hook.indexOf("TEXT_DELAY_MS");
  const insertAt = hook.indexOf('block: "character-reveal"');
  assert.ok(delayAt > 0 && delayAt < insertAt, "문구 지연이 카드 삽입 앞에 없다");
});

test("[1-A 2차] 초상이 이미 준비돼 있어도 편지는 빛난다 — 어둡게 스쳐 지나가지 않는다", () => {
  const fn = studio.slice(studio.indexOf("const handleCharacterRevealOpen = async"));
  const fast = fn.slice(fn.indexOf("if (ready) {"), fn.indexOf("// 진행 중"));
  assert.match(fast, /glowToFull\(messageId, shownAt\)/, "빠른 경로가 빛을 안 올린다(2026-08-05 결함 재현)");
});

test("[1-A] 시간 계약은 한 곳 — 화면과 파이프라인이 같은 파일을 읽는다", () => {
  assert.match(parcel, /from "@\/lib\/revealLetterTiming"/, "컴포넌트가 시간 상수를 직접 들고 있다");
  assert.match(studio, /from "@\/lib\/revealLetterTiming"/, "핸들러가 시간 상수를 직접 들고 있다");
});

// ── 낭독: 문구가 아이를 부른다(그것이 초대다) ───────────────────────────────

test("[0045] 편지 문구를 낭독한다 — 이 낭독이 없으면 자동으로 열리는 편지가 '뜬금없는 등장'이 된다", () => {
  assert.match(gate, /block === "character-reveal"\) return text/, "리빌 블록이 폴백 발화 대상이 아니다");
  assert.match(
    gate,
    /m\.block === "character-reveal"/,
    "리빌이 lastSpeechCandidate 종료점이 아니다 — 2026-07-12 '이전 질문 재낭독' 경로가 열린다",
  );
});

test("[0045] 공개는 낭독 끝을 기다린다 — 공개 지점 2곳(빠른/느린) 전부", () => {
  const fn = studio.slice(studio.indexOf("const handleCharacterRevealOpen = async"));
  const waits = fn.match(/waitForIdle\(REVEAL_NARRATION_EXTRA_CAP_MS\)/g) ?? [];
  assert.equal(waits.length, 2, `공개 전 낭독 대기가 ${waits.length}곳 — 빠른/느린 경로 둘 다여야 한다`);
});

test("[0045] 공개 순간 낭독 꼬리를 자른다 — 다음 질문 버블과 두 목소리 금지", () => {
  const fn = studio.slice(studio.indexOf("const finishRevealCard ="));
  assert.match(fn.slice(0, 1800), /questionAudio\.stop\(\)/, "stall 꼬리를 안 자른다");
});

test("[0045] 문구는 고정 한 줄 — 개인화도, 아이 이름도 없다(ADR-0043)", () => {
  assert.match(copy, /export const CHARACTER_REVEAL_TEXT = "[^"]+"/, "문구가 상수가 아니다");
  const text = /CHARACTER_REVEAL_TEXT = "([^"]+)"/.exec(copy)?.[1] ?? "";
  assert.ok(text.length > 0, "문구가 비었다");
  assert.equal(text.includes("?"), false, "물음표가 있다 — 편지는 아이의 대답을 기다리지 않고 스스로 열린다");
  assert.equal(/\$\{/.test(copy), false, "문구에 보간이 있다 — 고정 한 줄이어야 TTS 캐시가 전역 1건이다");
});

/**
 * 편집장 지적 2026-09-01 — 영어 챗인데 이 편지만 한국어로 떴다.
 * 문구가 상수 하나라 언어를 탈 자리가 없었던 것이 원인이다.
 */
test("[0045] 편지 문구가 두 언어를 덮는다 — 영어 챗에서 여기만 한국어로 남았다", async () => {
  const { characterRevealText, CHARACTER_REVEAL_TEXT, CHARACTER_REVEAL_TEXT_EN } =
    await import("./characterRevealCopy.ts");
  assert.equal(characterRevealText("en"), CHARACTER_REVEAL_TEXT_EN);
  assert.equal(characterRevealText("ko"), CHARACTER_REVEAL_TEXT);
  // 모르는 언어·없음은 한국어 — 빈 화면보다 낫다(게임 표와 같은 규율).
  assert.equal(characterRevealText(undefined), CHARACTER_REVEAL_TEXT);
  assert.equal(characterRevealText("ja"), CHARACTER_REVEAL_TEXT);

  assert.ok(!/[가-힣]/.test(CHARACTER_REVEAL_TEXT_EN), "영어판에 한글이 남았다");
  // 한국어판과 같은 규율: 물음표 금지 · 보간 금지(고정 한 줄이라야 TTS 캐시가 전역 1건이다).
  assert.equal(CHARACTER_REVEAL_TEXT_EN.includes("?"), false, "영어판에 물음표가 있다");
  // 「작가님」이 하던 일(=이 얼굴이 누구의 것인가)을 영어에서는 `your`가 맡는다.
  assert.match(CHARACTER_REVEAL_TEXT_EN, /\byour\b/i, "소유를 말하는 낱말이 없다 — 호칭의 기능이 사라졌다");
});

test("[0045] 편지 문구에 **서버가 정한 언어**를 넘긴다 — 아이가 고른 값이 아니다", () => {
  // `EN_CHAT` 플래그를 프런트가 모르므로 `storyLanguage`로 갈리면 플래그 OFF일 때
  // 챗은 한국어인데 편지만 영어가 된다(게임 문구가 같은 함정을 이미 겪었다).
  assert.match(
    studio,
    /characterRevealText\(chatLanguageRef\.current\)/,
    "StoryStudio가 편지 문구에 서버 판정 언어를 안 넘긴다",
  );
  assert.equal(
    /characterRevealText\(storyLanguage/.test(studio),
    false,
    "아이가 고른 언어로 갈리고 있다 — 플래그 OFF에서 편지만 영어가 된다",
  );
});

// ── 1-E: 봉투는 말풍선이 아니다 ─────────────────────────────────────────────

test("[1-E] 봉투는 아바타·이름표를 받지 않는다 — 말풍선 크롬 제거가 '다르다'의 실체", () => {
  const block = chatLog.slice(chatLog.indexOf('if (msg.block === "character-reveal")'));
  const render = block.slice(0, block.indexOf("}"));
  assert.equal(/character=\{/.test(render), false, "봉투에 아바타를 넘긴다");
  assert.match(render, /<CharacterRevealParcel/, "봉투 컴포넌트를 안 쓴다");
});

// ── ADR-0037: 버튼이 없다. 끝을 카드가 스스로 안다 ──────────────────────────

test("[0037] done 카드에 '계속 이야기하기' 버튼이 없다", () => {
  // 주석에는 남아 있다(왜 없앴는지가 그 자리의 기록이다) — 코드만 본다.
  const code = parcel.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
  assert.equal(code.includes("계속 이야기하기"), false, "진행 버튼이 되살아났다");
  assert.equal(/<button|<Button/.test(code), false, "done 카드에 버튼이 있다 — 닫으라고 시키지 않는다");
});

test("[0037] 보는 시간이 끝나면 다음 질문이 온다 — 그것이 버튼을 대신한다", () => {
  const arm = studio.slice(studio.indexOf("const armRevealAdvance ="));
  assert.match(arm.slice(0, 900), /startRevealAdvance\(\{/, "진행 게이트를 안 무장한다");
  assert.match(arm.slice(0, 900), /lookMs: REVEAL_LOOK_MS/, "보는 시간을 시간 계약에서 안 읽는다");
  assert.match(arm.slice(0, 900), /deliverHeldQuestion\(\)/, "게이트가 다음 질문을 안 배달한다");
});

test("[0037] 이미 열린 카드로 복원돼도 되살아난다 — 새 막다른 지점 방어", () => {
  assert.match(
    studio,
    /msg\.revealPhase === "done" &&[\s\S]{0,200}drivenRevealCardsRef/,
    "열린 카드 복원 감시가 없다",
  );
  assert.match(studio, /hasUnconsumedCharacterReveal\(messages\)\) return;/, "소비 판정을 메시지 배열로 안 한다");
});

test("[0037] 배달이 끝내 실패해도 탈출구가 있다 — 버튼이 하던 두 번째 일", () => {
  const fn = studio.slice(studio.indexOf("const deliverHeldQuestion = async"));
  assert.match(fn.slice(0, 1600), /shouldAutoRetryFirstQuestion/, "재시도 판정을 T5와 공유하지 않는다");
  assert.match(fn.slice(0, 1600), /retryAction: "held-question"/, "마지막 탈출구(재시도 버튼)가 없다");
});

test("[0037] 게이트 타이머는 언마운트에서 걷힌다 — 유령 질문 금지", () => {
  assert.match(studio, /useEffect\(\(\) => clearRevealAdvance, \[\]\)/, "언마운트 정리가 없다");
});

// ── 3-A 편지 크기 ───────────────────────────────────────────────────────────

test("[3-A] 편지는 초상보다 작다 — 열릴 때 커져야 '사건'이 된다", () => {
  const w = /const LETTER_W = "([^"]+)"/.exec(parcel);
  assert.ok(w, "편지 폭 상수가 없다 — 대기와 개봉이 다른 크기면 봉투가 제자리에서 안 부푼다");
  const desktop = /sm:max-w-\[([\d.]+)rem\]/.exec(w![1]);
  assert.ok(desktop, "데스크톱 상한이 없다");
  // ⚠️ 앵커는 초상 컨테이너의 폭 상한이다. 2026-08-30에 이름표가 액자 **안으로** 들어가며
  //    바깥 flex 래퍼가 사라졌다(`flex-col`이 없어졌다) — 불변식은 그대로고 찾는 자리만 옮겼다.
  const portrait = /w-\[76%\] max-w-\[(\d+)rem\]/.exec(parcel);
  assert.ok(portrait, "초상 폭 상한을 찾지 못했다");
  assert.ok(
    Number(desktop![1]) < Number(portrait![1]),
    `편지 상한(${desktop![1]}rem)이 초상(${portrait![1]}rem) 이상이다 — 열려도 크기가 안 변한다`,
  );
  assert.equal((parcel.match(/\$\{LETTER_W\}/g) ?? []).length, 2, "폭 상수를 쓰는 자리가 2곳이 아니다");
});

// ── 3-A 빛: 진행률을 빛으로만 말하지 않는다 ──────────────────────────────────

test("[3-A] 대기 단계는 빛과 함께 progressbar·텍스트 라벨을 든다", () => {
  // ⚠️ JSX 분기 마커로 자른다 — `phase === "done"`은 훅(useState 초기값)에도 나오므로
  //    단순 indexOf로 자르면 범위가 뒤집힌다(2026-08-05 실제로 깨졌다).
  const generating = parcel.slice(
    parcel.indexOf('{phase === "generating"'),
    parcel.indexOf('{phase === "done"'),
  );
  assert.ok(generating.length > 0, "generating 분기가 없다");
  assert.match(generating, /role="progressbar"/, "진행률이 빛으로만 표현된다 — 스크린리더에 정보 0");
  assert.match(generating, /aria-valuenow=/, "aria-valuenow가 없어 진행률을 읽을 수 없다");
  assert.match(generating, /revealProgressLabel/, "텍스트 라벨이 없다 — 저시력 사용자에게 색만 남는다");
  assert.match(parcel, /--parcel-lit/, "빛의 세기를 진행률로 넘기는 배선이 없다(3-A의 실체)");
});

test("[0045] 초상은 그려지듯 나타난다 — 이미 완성된 그림이 붙는 것과 다르다", () => {
  const done = parcel.slice(parcel.indexOf('{phase === "done"'));
  assert.match(done, /ww-portrait-draw/, "그려지는 연출이 없다");
  assert.match(done, /aspect-\[3\/4\]/, "초상 비율(3:4)이 생성 비율과 다르다 — 얼굴이 잘린다");
});

// ── 5-A 계측: 클라와 서버 화이트리스트는 한 쌍이다 ───────────────────────────

test("[5-A] 리빌 계측 3종이 클라·서버 양쪽 목록에 있고 실제로 발사된다", () => {
  for (const stage of ["reveal_offered", "reveal_opened", "reveal_failed"]) {
    assert.ok(clientStages.includes(`'${stage}'`), `클라 ClientFunnelStage에 ${stage}가 없다`);
    assert.ok(
      serverStages.includes(`"${stage}"`),
      `서버 화이트리스트에 ${stage}가 없다 — 한쪽만 고치면 전부 400 "unknown stage"로 거부되고 ` +
        `trackFunnel이 실패를 삼켜 "계측이 있는 줄 알고 0건"이 쌓인다(2026-08-01 실사고)`,
    );
    assert.ok(studio.includes(`trackFunnel("${stage}")`), `StoryStudio에서 ${stage}를 쏘지 않는다`);
  }
});

test("[0045] 은퇴한 teaser_* 4종은 화이트리스트에 남아 있다 — 빼면 옛 번들이 400을 맞는다", () => {
  // 캐시된 옛 번들이 아직 쏜다. 서버에서 빼는 순간 그 요청이 400 "unknown stage"가 되고,
  // trackFunnel이 실패를 삼켜 조용히 사라진다(2026-08-01 실사고와 같은 모양).
  for (const stage of ["teaser_offered", "teaser_opened", "teaser_failed", "teaser_skipped"]) {
    assert.ok(serverStages.includes(`"${stage}"`), `서버 화이트리스트에서 ${stage}를 뺐다`);
    assert.ok(clientStages.includes(`'${stage}'`), `클라 타입에서 ${stage}를 뺐다`);
  }
  // 그리고 **새로 쏘지는 않는다** — 두 이름이 같은 시계열에 섞이면 계기판이 거짓이 된다.
  for (const stage of ["teaser_offered", "teaser_opened", "teaser_failed"]) {
    assert.equal(studio.includes(`trackFunnel("${stage}")`), false, `${stage}를 아직 쏜다`);
  }
});

// ── 재생 판정이 기대는 남의 불변식 (검수 지적 2026-08-29) ───────────────────

test("🔴 [0045] 저장은 `isLoading` 동안 멈춘다 — `resolveReplayPlan`의 카드 존재 판정이 여기에 기댄다", () => {
  /**
   * 왜 이 파일이 이걸 지키나: `resolveReplayPlan`은 옛 번호 경계 가드를 버리고 **카드 존재**
   * 하나로 판정한다(사유 = storyResume.ts). 그 판정이 안전한 이유는 "답변은 커밋됐는데 카드는
   * 아직 없는" 중간 상태가 **저장되지 않기** 때문이고, 그 보장은 storyResume이 아니라 여기
   * StoryStudio의 저장 게이트다. 게이트를 옮기면 판정이 조용히 새는데 걸릴 테스트가 0건이라
   * — 그래서 소스로 못박는다.
   */
  const autosave = studio.match(/\/\/ Auto-save every answer\n\s*useEffect\(\(\) => \{[\s\S]{0,400}?\n\s*\}, \[/)?.[0] ?? "";
  assert.ok(autosave.length > 0, "자동저장 effect를 찾지 못했다");
  assert.match(
    autosave,
    /messages\.length > 1 && !isLoading/,
    "자동저장이 !isLoading 게이트를 잃었다 — 카드 없는 중간 상태가 저장되고, 이어하기가 리빌을 건너뛴다",
  );

  const flush = studio.match(/flushRef\.current = \(\) => \{[\s\S]{0,200}?\};/)?.[0] ?? "";
  assert.ok(flush.length > 0, "이탈 flush를 찾지 못했다");
  assert.match(
    flush,
    /!isLoading/,
    "이탈 flush가 !isLoading 게이트를 잃었다 — 탭을 닫는 순간 그 중간 상태가 박제된다",
  );
});

// ── ADR-0045: 챗은 표지를 굽지 않는다 ───────────────────────────────────────

test("[0045] 티저 파이프라인이 되살아나지 않았다 — 챗의 이미지 생성 0회", () => {
  for (const gone of [
    "generate-preview-pages",
    "uploadPreviewCover",
    "previewCoverImageUrl",
    "teaserNarration",
  ]) {
    assert.equal(studio.includes(gone), false, `${gone} 가 되살아났다 — 챗이 다시 그림을 굽는다`);
  }
});

/**
 * [2026-08-31 검수 FAIL → 가드] 복원 경로가 «편지를 이미 받았다»를 되살리는가.
 *
 * `hasShownCharacterReveal`은 `useState(false)`로 시작해 편지가 열리거나 포기될 때만 true가
 * 된다. 그 사실을 복원이 안 이어받으면, 이 플래그로 열리는 마스코트 리액션이 **새로고침
 * 한 번에 세션 내내 죽는다** — 에러도 계측도 없다. 위치가 계약이라 소스로 잠근다.
 */
test('restoreFromSavedStory가 리빌 배달 사실을 복원한다', () => {
  const at = studio.indexOf('const restoreFromSavedStory');
  assert.ok(at > 0, 'restoreFromSavedStory를 못 찾았다 — 이름이 바뀌었으면 이 가드도 고칠 것');
  const body = studio.slice(at, at + 3000);
  assert.match(
    body,
    /hasDeliveredCharacterReveal\(resume\.messages\)[\s\S]{0,80}setHasShownCharacterReveal\(true\)/,
    '복원 시 hasShownCharacterReveal을 메시지에서 되살려야 한다',
  );
});
