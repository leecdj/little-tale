import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

/**
 * 미리보기 "반딧불 봉투" 배선 가드 (편집장 결정 1-E · 2-B · 3-A · 4-B · 5-A, 2026-08-04)
 *
 * ## 왜 소스 검사인가
 * 지키려는 계약이 전부 **호출 위치**와 **인자**다 — "합성을 어디서 착수했는가", "무엇을 넘기지
 * 않았는가", "두 목록이 한 쌍인가". 렌더 테스트로는 위치를 볼 수 없고, 위치가 틀리면 화면은
 * 멀쩡한데 목적만 조용히 사라진다(낭독이 5초 늦게 붙어도 소리는 나므로 아무도 모른다).
 * `previewImagePersistWiring.test.ts`·`audioStartGateWiring.test.ts`와 같은 방침.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (p: string) => readFileSync(join(root, p), "utf8");

const studio = read("src/pages/StoryStudio.tsx");
const narration = read("src/lib/teaserNarration.ts");
const parcel = read("src/components/PreviewOfferParcel.tsx");
const chatLog = read("src/components/studio/StudioChatLog.tsx");
const gate = read("src/lib/ttsFallbackGate.ts");
const clientStages = read("src/lib/funnelClient.ts");
const serverStages = read("supabase/functions/_shared/clientFunnelStages.ts");

// ── 2-B 낭독: "그림과 동시에"는 합성 시점이 만든다 ─────────────────────────────

test("[2-B] 티저 낭독 합성은 산문이 확정되는 지점(이미지 호출 전)에서 착수한다", () => {
  const prefetchAt = studio.indexOf("prefetchTeaserNarration(");
  const imageCallAt = studio.indexOf("PREVIEW_STAGE.IMAGE");
  assert.ok(prefetchAt > 0, "prefetchTeaserNarration 호출이 없다 — 낭독이 항상 늦게 붙는다");
  assert.ok(imageCallAt > 0, "PREVIEW_STAGE.IMAGE 기준점이 사라졌다 — 이 테스트를 먼저 고칠 것");
  assert.ok(
    prefetchAt < imageCallAt,
    "합성 착수가 이미지 생성보다 뒤다 — 이미지 대기(수십 초)가 합성을 덮어주지 못해 " +
      "낭독이 그림보다 5초 늦게 붙는다(이 기능의 목적이 통째로 사라진다)",
  );
});

test("[2-B] 재생은 프리페치된 텍스트만 — 여기서 합성을 새로 시작하지 않는다", () => {
  const playBody = narration.slice(
    narration.indexOf("export async function playTeaserNarration"),
    narration.indexOf("export function stopTeaserNarration"),
  );
  assert.ok(playBody.length > 0, "playTeaserNarration이 사라졌다");
  assert.ok(
    !playBody.includes("synthesize("),
    "재생 경로가 합성을 착수한다 — 낭독이 늦게 붙고, 산문이 빈 경우 폴백(rawScene = 영어 " +
      "프롬프트 문자열)을 아이에게 읽어주게 된다",
  );
  assert.match(
    playBody,
    /pending\.text !== t/,
    "프리페치 슬롯과 텍스트가 일치할 때만 재생하는 가드가 없다",
  );
});

test("[2026-08-07] 오퍼 카피를 낭독한다 — 단, 다른 block은 여전히 무음이다", () => {
  // 편집장 재확정(2026-08-07): 연출을 6.5초로 늘리며 오퍼 낭독을 재개했다(이력은 게이트
  // 머리 주석). 이 가드가 지키는 것은 두 가지 — ① 오퍼 발화 분기가 살아 있고, ② 그
  // 분기가 다른 block(재시도 안내·초상 리빌)까지 열어버리지 않았다.
  assert.match(
    gate,
    /if \(lastMessage\?\.block === "preview-offer"\) return text;/,
    "오퍼 발화 분기가 사라졌다 — 도착 문구가 다시 무음이 된다(2026-08-07 재확정이 되돌려진 것)",
  );
  assert.match(
    gate,
    /if \(lastMessage\?\.block\) return null;/,
    "그 외 block을 무음으로 두는 가드가 사라졌다 — 재시도 안내·초상 리빌까지 낭독된다",
  );
});

test("[2026-08-07] 그림 공개는 낭독 끝을 기다린다 — 공개 지점 2곳(빠른/느린) 전부", () => {
  // 편집장 확정: 공개 = max(편지 연출, 낭독 종료). 한 경로만 대기를 빼먹으면 그 경로에서만
  // 카피가 문장 중간에 잘린다 — 화면은 멀쩡해서 소리를 들어야만 아는 조용한 결함이다.
  const gen = studio.slice(
    studio.indexOf("const handlePreviewOfferGenerate"),
    studio.indexOf("const openDevPreviewOffer"),
  );
  assert.ok(gen.length > 0, "handlePreviewOfferGenerate를 찾지 못했다 — 이 테스트를 먼저 고칠 것");
  const finishCalls = (gen.match(/finishPreviewCard\(/g) ?? []).length;
  assert.equal(finishCalls, 2, `공개 지점이 ${finishCalls}곳 — 이 테스트의 전제(2곳)를 먼저 고칠 것`);
  const guarded = (gen.match(
    /await questionAudio\.waitForIdle\(OFFER_NARRATION_EXTRA_CAP_MS\);[^\n]*\n\s*finishPreviewCard\(/g,
  ) ?? []).length;
  assert.equal(guarded, 2, "낭독 대기를 안 거치는 공개 지점이 있다 — 그 경로만 문장이 잘린다");
  assert.ok(!/waitForIdle\(\d/.test(gen), "상한 숫자를 직접 적는다 — previewLetterTiming 단일 소스가 깨졌다");
});

test("[2026-08-07] 그림 공개 순간 오퍼 낭독 꼬리를 자른다 — 티저 산문과 두 목소리 금지", () => {
  // 오퍼 카피는 연장된 연출(6.5초) 안에 대개 끝나지만, 합성 지연 등으로 꼬리가 남으면
  // 티저 산문 낭독과 겹친다 — 2026-08-04 철회 사유가 그대로 돌아오는 경로라 여기서 막는다.
  const finish = studio.slice(
    studio.indexOf("const finishPreviewCard"),
    studio.indexOf("const armPreviewAdvance"),
  );
  assert.ok(finish.length > 0, "finishPreviewCard를 찾지 못했다 — 이 테스트를 먼저 고칠 것");
  assert.match(
    finish,
    /questionAudio\.stop\(\)/,
    "그림 공개 전에 오퍼 낭독을 안 끊는다 — 카피 꼬리와 티저 산문이 두 목소리로 겹친다",
  );
});

test("[2-B] 다음 턴·이탈 시 낭독을 끊는다 — 두 목소리 금지", () => {
  assert.ok(
    studio.includes("stopTeaserNarration"),
    "stopTeaserNarration 호출이 하나도 없다 — 티저 낭독이 다음 질문 버블 음성과 겹친다",
  );
  assert.match(
    studio,
    /useEffect\(\(\) => stopTeaserNarration, \[\]\)/,
    "언마운트 정리가 없다 — 화면을 떠나도 낭독이 따라온다(유령 낭독)",
  );
});

test("[2-B · 검수 FAIL 재현] '읽어주기 끄기'가 티저 낭독도 멈춘다", () => {
  // 이 버튼은 bubbleSequencer.stop()·questionAudio.stop()을 부르지만 티저 낭독은 **다른
  // 엘리먼트**(teaserNarration 모듈 전역)라 그 둘로는 멈추지 않는다. 셋이 한 블록에 있어야
  // "즉시 중단"이라는 버튼의 약속이 참이 된다.
  const offBranch = studio.slice(
    studio.indexOf("bubbleSequencer.stop();"),
    studio.indexOf("aria-pressed={readAloud}"),
  );
  assert.ok(offBranch.length > 0, "읽어주기 토글 OFF 분기를 찾지 못했다 — 이 테스트를 먼저 고칠 것");
  assert.ok(
    offBranch.includes("stopTeaserNarration()"),
    "읽어주기를 꺼도 티저 낭독이 끝까지 흘러나온다 — 소리를 끈 아이에게 소리가 계속 난다",
  );
});

// ── 1-E 봉투: 챗 크롬을 넘기지 않는다 ────────────────────────────────────────

test("[1-E] 봉투는 아바타·이름표를 받지 않는다 — 말풍선 크롬 제거가 '다르다'의 실체", () => {
  const call = chatLog.slice(
    chatLog.indexOf("<PreviewOfferParcel"),
    chatLog.indexOf("/>", chatLog.indexOf("<PreviewOfferParcel")),
  );
  assert.ok(call.length > 0, "PreviewOfferParcel 렌더가 없다");
  assert.ok(!call.includes("aiName"), "aiName을 넘기고 있다 — 이름표가 붙으면 다시 말풍선이 된다");
  assert.ok(!call.includes("aiImageUrl"), "aiImageUrl을 넘기고 있다 — 아바타가 붙으면 다시 말풍선이 된다");
  assert.ok(
    !parcel.includes("AvatarPortrait"),
    "봉투 컴포넌트가 아바타를 그린다 — 챗 크롬을 지우는 것이 이 변경의 목적이다",
  );
});

// ── 1-C 편지는 부르지 않아도 온다 (2026-08-05, 4-B를 대체) ───────────────────

test("[1-C] 선택 단계가 없다 — 탭해야 그림을 보는 경로는 사라졌다", () => {
  // 4-B("나중에 볼래" 약한 링크)를 편집장이 뒤집은 결정이다. 그림은 어차피 Q3부터 구워지고
  // (표지로 쓰인다) 탭이 아끼는 원가는 0인데, 탭하지 않은 아이는 이 제품이 파는 것을
  // 한 번도 못 보고 결제 화면까지 간다.
  // 폐지 사유는 파일 머리 주석이 들고 있다(왜 뒤집혔는지가 사라지면 다음 사람이 되돌린다) —
  // 검사 대상은 **렌더되는 본문**뿐이다.
  const body = parcel.slice(parcel.indexOf("export const PreviewOfferParcel"));
  assert.ok(body.length > 0, "PreviewOfferParcel 정의를 찾지 못했다");
  assert.ok(!body.includes("onSkip"), "스킵 경로가 되살아났다");
  assert.ok(!body.includes("onGenerate"), "탭-생성 경로가 되살아났다");
  assert.ok(!/나중에 볼래|눌러서 열어봐/.test(body), "선택 단계 문구가 남아 있다");
  assert.ok(!/"choice"|'choice'/.test(body), "choice 단계가 남아 있다");
});

test("[1-C] 카드가 뜨는 즉시 생성이 착수된다 — 아이의 탭을 기다리지 않는다", () => {
  const offerBlock = studio.slice(
    studio.indexOf('previewPhase: "generating",\n          },\n        ]);'),
    studio.indexOf("// Call AI to generate next question"),
  );
  assert.ok(offerBlock.length > 0, "티저 오퍼 삽입 지점을 찾지 못했다 — 이 테스트를 먼저 고칠 것");
  assert.match(
    offerBlock,
    /handlePreviewOfferGenerate\(previewOfferId\)/,
    "카드만 띄우고 착수하지 않는다 — 편지가 영원히 안 열린다",
  );
});

test("[1-C] 실패는 아이에게 에러가 아니라 침묵이다 + 자동 재시도 1회", () => {
  const gen = studio.slice(
    studio.indexOf("const handlePreviewOfferGenerate"),
    studio.indexOf("const openDevPreviewOffer"),
  );
  assert.ok(gen.length > 0, "handlePreviewOfferGenerate를 찾지 못했다");
  assert.ok(
    !/variant: "destructive"/.test(gen),
    "실패 토스트가 되살아났다 — 그림이 없어도 이야기는 계속돼야 하고, 아이에게 에러를 읽히지 않는다",
  );
  assert.match(gen, /attempt === 1/, "자동 재시도 분기가 없다");
  assert.match(gen, /abandonPreviewCard\(messageId\)/, "끝내 실패했을 때 카드를 접는 경로가 없다");
});

test("[1-C] 복원된 미완성 카드를 다시 몬다 — 막다른 카드 금지", () => {
  // 스킵 링크가 유일한 탈출구였다. 그 링크를 없앤 만큼 되살리는 경로가 반드시 있어야 한다.
  assert.match(
    studio,
    /drivenPreviewCardsRef/,
    "복원 감시의 중복 착수 가드가 없다",
  );
  assert.match(
    studio,
    /msg\.previewPhase !== "done"/,
    "미완성 카드를 찾아 되살리는 감시가 없다 — 새로고침하면 편지가 영원히 안 열린다",
  );
});

// ── 1-A 말이 먼저, 편지가 나중 (2026-08-05 편집장 실사용 지적) ───────────────

test("[1-A] 편지는 문구보다 늦게 붙는다 — 동시에 뜨면 '튀어나온다'로 읽힌다", () => {
  assert.match(
    parcel,
    /phase === "generating" && letterVisible/,
    "대기 분기가 letterVisible 게이트를 안 통과한다 — 문구와 봉투가 다시 동시에 뜬다",
  );
  assert.match(parcel, /setLetterVisible\(true\), ANNOUNCE_MS/, "문구 다음 박자를 만드는 타이머가 없다");
});

test("[1-A 2차] 문구도 한 박자 뒤에 붙는다 — 답하자마자 들이대지 않는다", () => {
  const offerBlock = studio.slice(
    studio.indexOf("const previewOfferId = `preview-offer-"),
    studio.indexOf('trackFunnel("teaser_offered")'),
  );
  assert.ok(offerBlock.length > 0, "티저 오퍼 삽입 지점을 찾지 못했다 — 이 테스트를 먼저 고칠 것");
  assert.match(
    offerBlock,
    /setTimeout\(res, TEXT_DELAY_MS\)/,
    "카드가 답변 직후 즉시 붙는다 — 아이가 방금 고른 것을 볼 새가 없다",
  );
});

test("[1-A 2차] 그림이 이미 준비돼 있어도 편지는 빛난다 — 어둡게 스쳐 지나가지 않는다", () => {
  // 라이브 지적의 실체: 프리페치가 끝나 있으면 진행률을 한 번도 패치하지 않아 편지가
  // 바닥값(lit 0.2)으로 떠 있다가 그냥 열렸다. 빠른 경로에도 빛의 상승이 있어야 한다.
  const gen = studio.slice(
    studio.indexOf("const handlePreviewOfferGenerate"),
    studio.indexOf("const openDevPreviewOffer"),
  );
  assert.match(gen, /if \(ready\) \{\s*await glowToFull\(/, "빠른 경로가 빛을 올리지 않고 곧장 연다");
  const helper = studio.slice(studio.indexOf("const glowToFull"), studio.indexOf("const handlePreviewOfferGenerate"));
  assert.ok(helper.length > 0, "glowToFull 정의를 찾지 못했다");
  assert.match(helper, /letterGlowProgress\(now, shownAt\)/, "빛이 곡선 함수로 올라가지 않는다");
  assert.match(helper, /letterGlowStart\(shownAt\)/, "편지가 앉는 시각을 계약에서 읽지 않는다");
});

test("[1-A] 시간 계약은 한 곳 — 화면과 파이프라인이 같은 파일을 읽는다", () => {
  // 양쪽에 숫자를 따로 적으면 한쪽만 고칠 때 편지가 뜨자마자 열리거나(문구만 보고 지나감)
  // 다 열린 뒤에도 화면이 멈춰 있다. 어긋나도 타입·테스트가 안 잡는 조용한 실패다.
  assert.match(parcel, /from "@\/lib\/previewLetterTiming"/, "봉투가 타이밍 단일 소스를 안 읽는다");
  assert.match(studio, /from "@\/lib\/previewLetterTiming"/, "핸들러가 타이밍 단일 소스를 안 읽는다");
  assert.ok(
    !/const (ANNOUNCE_MS|LETTER_MIN_MS|LETTER_SEQUENCE_MS)\s*=/.test(studio),
    "핸들러가 타이밍 상수를 따로 선언한다 — 단일 소스가 깨졌다",
  );
});

// ── 2-B 글자는 판 없이 (2026-08-05) ─────────────────────────────────────────

test("[2-B] 티저 산문에 판을 깔지 않는다 — 글자 자체로 도드라진다", () => {
  const done = parcel.slice(parcel.indexOf('{phase === "done"'));
  const at = done.indexOf("previewStoryText ?");
  assert.ok(at > 0, "티저 산문 렌더를 찾지 못했다");
  const line = done.slice(at, done.indexOf(") : null}", at));
  assert.ok(!/bg-paper|bg-card|rounded-xl border/.test(line), "산문 뒤에 판이 다시 깔렸다");
  assert.match(line, /ww-teaser-line/, "글자 강조 규칙이 빠졌다 — 판도 없고 강조도 없으면 그냥 묻힌다");
});

// ── ADR-0037 버튼이 사라지고 카드가 스스로 끝난다 (2026-08-05) ───────────────

test("[0037] done 카드에 '계속 이야기하기' 버튼이 없다", () => {
  // [1-C]와 같은 방침 — 폐지 사유는 파일 머리 주석이 들고 있고, 검사 대상은 **렌더되는 본문**뿐이다.
  const body = parcel.slice(parcel.indexOf("export const PreviewOfferParcel"));
  assert.ok(!/계속 이야기하기/.test(body), "버튼 문구가 되살아났다 — ADR-0037을 supersede할 것");
  assert.ok(!/<Button/.test(body), "진행 버튼이 되살아났다");
  assert.ok(!/onContinue/.test(body), "onContinue 배선이 되살아났다");
  const call = chatLog.slice(
    chatLog.indexOf("<PreviewOfferParcel"),
    chatLog.indexOf("/>", chatLog.indexOf("<PreviewOfferParcel")),
  );
  assert.ok(!call.includes("onContinue"), "챗 로그가 아직 onContinue를 넘긴다");
});

test("[0037] 낭독의 끝이 다음 질문을 연다 — 그것이 버튼을 대신한다", () => {
  // 판정 자체(세 신호·멱등·해제)는 `previewAdvance.test.ts`가 **실행해서** 지킨다.
  // 여기서 지키는 것은 그 판정에 **무엇을 물렸는가** — 배선이 틀리면 로직이 맞아도 화면은 멈춘다.
  const arm = studio.slice(
    studio.indexOf("const armPreviewAdvance"),
    studio.indexOf("const clearPreviewAdvance"),
  );
  assert.ok(arm.length > 0, "armPreviewAdvance를 찾지 못했다 — 이 테스트를 먼저 고칠 것");
  assert.match(arm, /startPreviewAdvance\(\{/, "진행 게이트를 안 쓴다");
  assert.match(arm, /playNarration:.*playTeaserNarration\(storyText, readAloud, onEnded\)/s,
    "낭독을 게이트에 물리지 않는다 — 끝나도 다음 질문이 안 온다");
  assert.match(arm, /flushPendingQuestionAfterPreview/, "게이트가 다음 질문을 배달하지 않는다");
  assert.match(arm, /stopTeaserNarration\(\)/, "배달 전에 낭독을 안 끊는다 — 다음 질문 버블과 두 목소리");
});

test("[0037] 소리가 없는 아이도 반드시 다음으로 간다 — 막다른 카드 금지", () => {
  // 이 배선이 이 변경의 최대 위험이다. 읽어주기 OFF·TTS 실패·오디오 잠김에서는 `ended`가
  // 영영 오지 않는데, 버튼도 없으므로 폴백이 없으면 그 아이의 이야기는 거기서 끝난다.
  const arm = studio.slice(
    studio.indexOf("const armPreviewAdvance"),
    studio.indexOf("const clearPreviewAdvance"),
  );
  assert.match(arm, /readMs: teaserReadMs\(storyText\)/, "소리 없는 경로의 읽기 시간을 안 넘긴다");
  assert.match(arm, /stallCapMs: TEASER_STALL_CAP_MS/, "낭독이 끝을 못 알릴 때의 상한을 안 넘긴다");
  // 상수를 여기 직접 적으면 시간 계약 단일 소스가 깨진다(ADR-0036 1-A와 같은 이유).
  assert.ok(
    !/readMs: \d|stallCapMs: \d/.test(arm),
    "핸들러가 시간 숫자를 직접 적는다 — previewLetterTiming 단일 소스가 깨졌다",
  );
});

test("[0037] 게이트가 재생 시작 여부로 폴백을 고른다 — 낭독을 문장 중간에 끊지 않는다", () => {
  const adv = read("src/lib/previewAdvance.ts");
  assert.match(adv, /createBubbleGate/, "멱등 게이트를 안 쓴다 — 신호가 겹치면 질문이 두 번 배달된다");
  assert.match(adv, /if \(!started\) armReading\(\)/,
    "재생 시작 여부를 안 보고 폴백을 건다 — 낭독 중에 다음 질문이 밀고 들어온다(두 목소리)");
  assert.match(adv, /\.catch\(\(\) => armReading\(\)\)/,
    "재생 경로가 던지면 아이가 카드 앞에 갇힌다");
});

test("[0037] 재생 시작 여부를 낭독 모듈이 돌려준다 — 폴백 판단의 유일한 근거", () => {
  assert.match(
    narration,
    /export async function playTeaserNarration\([\s\S]*?\): Promise<boolean>/,
    "playTeaserNarration이 재생 시작 여부를 안 돌려준다 — 호출부가 폴백을 고를 수 없다",
  );
  assert.match(narration, /el\.onended = \(\) => \{/, "낭독 종료 콜백 배선이 없다");
  assert.match(
    narration,
    /if \(seq === playSeq\) onEnded\?\.\(\)/,
    "지나간 낭독의 끝이 다음 질문을 연다 — stop() 뒤 늦게 온 ended를 걸러야 한다",
  );
});

test("[0037] 읽어주기를 끄면 읽기 시간으로 갈아탄다 — 상한(30s)에 갇히지 않는다", () => {
  const offBranch = studio.slice(
    studio.indexOf("bubbleSequencer.stop();"),
    studio.indexOf("aria-pressed={readAloud}"),
  );
  assert.ok(offBranch.length > 0, "읽어주기 토글 OFF 분기를 찾지 못했다 — 이 테스트를 먼저 고칠 것");
  assert.match(
    offBranch,
    /previewAdvanceRef\.current\?\.armReading\(\)/,
    "낭독만 끊고 재무장을 안 한다 — 소리를 끈 아이가 버튼 없는 카드 앞에 30초 갇힌다",
  );
});

test("[0037] 이미 열린 카드로 복원돼도 되살아난다 — 새 막다른 지점 방어", () => {
  // 버튼이 있던 시절엔 done 카드가 복원돼도 탭이 탈출구였다. 그림을 보다 새로고침하면
  // 정확히 이 상태가 저장되는데, 게이트는 메모리에만 있었으므로 탭과 함께 죽는다.
  assert.match(
    studio,
    /msg\.previewPhase === "done" &&/,
    "done 카드를 되살리는 복원 감시가 없다",
  );
  assert.match(
    studio,
    /hasUnconsumedPreviewOffer\(messages\)/,
    "'소비됨' 판정을 메시지 배열에서 안 한다 — 저장 플래그는 자동저장이 안 돌면 어긋난다",
  );
});

test("[0037] 배달이 끝내 실패해도 탈출구가 있다 — 버튼이 하던 두 번째 일", () => {
  // 옛 `onContinue`는 flush 실패 시 `previewContinued`를 안 세워 **버튼이 남았다** — 그게
  // 유일한 수동 재시도였다. 버튼을 없앤 지금 이 갈래가 없으면 429·402·네트워크 실패에서
  // 아이는 그림 앞에 갇히고 복구가 부모의 새로고침뿐이 된다(검수 FAIL로 실제 잡힌 결함).
  const deliver = studio.slice(
    studio.indexOf("const deliverNextQuestionAfterPreview"),
    studio.indexOf("const retryPreviewAdvance"),
  );
  assert.ok(deliver.length > 0, "배달 헬퍼를 찾지 못했다 — 이 테스트를 먼저 고칠 것");
  assert.match(
    deliver,
    /shouldAutoRetryFirstQuestion\(result\.error, attempt\)/,
    "오류 유형을 안 보고 자동 재시도한다 — 혼잡(429)에 재시도를 얹어 부하를 더한다(T5가 금지한 것)",
  );
  assert.match(
    deliver,
    /result\.ok \|\| result\.busy/,
    "`busy`(다른 호출 처리 중)를 실패로 센다 — 더블탭에서 선행 호출이 성공하는 동안 안내가 뜬다",
  );
  assert.match(deliver, /retryAction: "preview-advance"/, "끝내 실패했을 때의 재시도 버블이 없다");
  // 버튼이 실제로 그려지는지 — 배선이 빠지면 버블만 뜨고 탈출구가 없다.
  assert.match(chatLog, /msg\.retryAction === "preview-advance"/, "챗 로그가 이 재시도를 안 그린다");
  assert.match(studio, /onRetryPreviewAdvance=\{retryPreviewAdvance\}/, "재시도 핸들러를 안 넘긴다");
  // 안내가 쌓이면 아이 화면이 같은 말로 도배된다.
  assert.match(deliver, /filter\(\(m\) => m\.retryAction !== "preview-advance"\)/, "안내 중복 제거가 없다");
});

test("[0037] 게이트 타이머는 언마운트에서 걷힌다 — 유령 질문 금지", () => {
  assert.match(
    studio,
    /useEffect\(\(\) => clearPreviewAdvance, \[\]\)/,
    "언마운트 정리가 없다 — 화면을 떠난 뒤 상한 타이머가 터져 질문이 배달된다",
  );
  const clear = studio.slice(studio.indexOf("const clearPreviewAdvance"));
  assert.match(clear.slice(0, 400), /cancel\(\)/, "타이머를 실제로 걷지 않는다");
});

// ── 3-A 편지 크기 (2026-08-05) ──────────────────────────────────────────────

test("[3-A] 편지는 그림보다 작다 — 열릴 때 커져야 '사건'이 된다", () => {
  const w = /const LETTER_W = "([^"]+)"/.exec(parcel);
  assert.ok(w, "편지 폭 상수가 없다 — 대기와 개봉이 다른 크기면 봉투가 제자리에서 안 부푼다");
  const desktop = /sm:max-w-\[([\d.]+)rem\]/.exec(w![1]);
  assert.ok(desktop, "데스크톱 상한이 없다");
  assert.ok(
    Number(desktop![1]) < 24,
    `편지 상한(${desktop![1]}rem)이 그림(24rem) 이상이다 — 열려도 크기가 안 변한다`,
  );
  // 두 자리(대기·개봉)가 같은 상수를 쓰는지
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
  assert.match(generating, /previewProgressLabel/, "텍스트 라벨이 없다 — 저시력 사용자에게 색만 남는다");
  assert.match(parcel, /--parcel-lit/, "빛의 세기를 진행률로 넘기는 배선이 없다(3-A의 실체)");
});

// ── 5-A 계측: 클라와 서버 화이트리스트는 한 쌍이다 ───────────────────────────

test("[5-A] 티저 계측 3종이 클라·서버 양쪽 목록에 있고 실제로 발사된다", () => {
  // skipped는 1-C로 발사가 멎었지만 **목록에는 남는다**(캐시된 옛 번들 400 방지) — 그래서
  // 여기서 검사하는 셋은 "지금 쏘는 것"이다. 목록 잔존은 아래 별도 테스트가 지킨다.
  for (const stage of ["teaser_offered", "teaser_opened", "teaser_failed"]) {
    assert.ok(
      clientStages.includes(`'${stage}'`),
      `클라 ClientFunnelStage에 ${stage}가 없다`,
    );
    assert.ok(
      serverStages.includes(`"${stage}"`),
      `서버 화이트리스트에 ${stage}가 없다 — 한쪽만 고치면 전부 400 "unknown stage"로 거부되고 ` +
        `trackFunnel이 실패를 삼켜 "계측이 있는 줄 알고 0건"이 쌓인다(2026-08-01 실사고)`,
    );
    assert.ok(studio.includes(`trackFunnel("${stage}")`), `StoryStudio에서 ${stage}를 쏘지 않는다`);
  }
});

test("[5-A] 발사가 멎은 teaser_skipped도 화이트리스트에는 남아 있다", () => {
  // 캐시된 옛 번들이 아직 쏜다. 서버에서 빼는 순간 그 요청이 400 "unknown stage"가 되고,
  // trackFunnel이 실패를 삼켜 조용히 사라진다(2026-08-01 실사고와 같은 모양).
  assert.ok(serverStages.includes('"teaser_skipped"'), "서버 화이트리스트에서 teaser_skipped를 뺐다");
  assert.ok(clientStages.includes("'teaser_skipped'"), "클라 타입에서 teaser_skipped를 뺐다");
});
