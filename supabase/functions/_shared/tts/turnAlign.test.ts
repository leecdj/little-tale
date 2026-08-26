import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeForAlign, offsetsFromWords, parseSilences, snapToSilence } from "./turnAlign.ts";

/**
 * 픽스처는 **실측**이다 — 2026-08-27에 실제 Gemini(Leda) 원테이크를 Whisper로 받아적은
 * 낱말 타임스탬프와, 같은 파일에서 ffmpeg silencedetect(-35dB/0.28s)로 잡은 무음이다.
 * 합성 픽스처로는 «무음이 버블 수보다 많다»는 이 문제의 본질이 재현되지 않는다.
 */
const BUBBLES = [
  "좋아, 보물 찾으러 출발! 토끼네 집도 보이면 알려 주자.",
  "바로 그때, 강아지와 파랑새가 다가왔어! 둘 다 우리랑 같이 가고 싶대!",
  "누구랑 같이 갈까?",
];
const WORDS = [
  { word: "좋아", start: 0 }, { word: "보물", start: 0.98 }, { word: "찾으러", start: 1.2 },
  { word: "출발", start: 1.64 }, { word: "토끼네", start: 2.76 }, { word: "집도", start: 3.0 },
  { word: "보이면", start: 3.36 }, { word: "알려주자", start: 3.68 }, { word: "바로", start: 5.06 },
  { word: "그때", start: 5.14 }, { word: "강아지와", start: 5.56 }, { word: "파랑새가", start: 6.54 },
  { word: "다가왔어", start: 7.16 }, { word: "둘", start: 8.46 }, { word: "다", start: 8.48 },
  { word: "우리랑", start: 8.84 }, { word: "같이", start: 9.26 }, { word: "가고", start: 9.64 },
  { word: "싶대", start: 9.9 }, { word: "누구랑", start: 10.96 }, { word: "같이", start: 11.18 },
  { word: "갈까", start: 11.48 },
];
/** 같은 파일의 무음 4개 — 이 중 **2개만** 버블 경계다(나머지는 버블 안쪽 문장 쉼). */
const SILENCES = [
  { start: 2.07, end: 2.64 }, { start: 4.29, end: 4.88 },
  { start: 7.81, end: 8.23 }, { start: 10.22, end: 10.8 },
];

test("정규화: 부호·공백을 지운다 — STT는 부호를 제멋대로 찍는다", () => {
  // 실제로 대본 "알려 주자."를 Whisper는 "알려주자"로 받아적었다.
  assert.equal(normalizeForAlign("알려 주자."), normalizeForAlign("알려주자"));
  assert.equal(normalizeForAlign("좋아, 보물 찾으러 출발!"), "좋아보물찾으러출발");
});

test("[실측] 낱말 타임스탬프에서 버블 시작을 찾는다", () => {
  assert.deepEqual(offsetsFromWords(BUBBLES, WORDS), [0, 5.06, 10.96]);
});

test("[실측] 무음 스냅이 버블 **안쪽** 쉼 2개를 걸러낸다", () => {
  const snapped = snapToSilence([0, 5.06, 10.96], SILENCES);
  assert.deepEqual(snapped, [0, 4.88, 10.8]);
  // 2.64·8.23은 버블 안쪽 문장 쉼이라 경계가 되면 안 된다 — 실제로 안 뽑혔다.
  assert.ok(!snapped.includes(2.64) && !snapped.includes(8.23));
});

test("스냅은 뒤로 밀지 않는다 — 이르게 뜨면 «아직 안 한 말»이 화면에 먼저 나온다", () => {
  // 무음이 경계보다 **뒤**에만 있으면 원래 시각을 그대로 둔다.
  assert.deepEqual(snapToSilence([0, 5.0], [{ start: 5.5, end: 6.0 }]), [0, 5.0]);
  // 허용 범위(기본 0.5s) 밖이면 당기지 않는다.
  assert.deepEqual(snapToSilence([0, 5.0], [{ start: 3.0, end: 4.0 }]), [0, 5.0]);
});

test("스냅: 후보가 여럿이면 가장 가까운 무음 끝", () => {
  const out = snapToSilence([0, 5.0], [{ start: 4.0, end: 4.6 }, { start: 4.7, end: 4.9 }]);
  assert.deepEqual(out, [0, 4.9]);
});

test("확신이 없으면 통째로 버린다 — 부분적으로 맞는 오프셋은 부분적으로 어긋난 자막이다", () => {
  // STT가 두 번째 버블을 아예 다르게 받아적은 경우
  assert.equal(offsetsFromWords(BUBBLES, WORDS.slice(0, 8)), null);
  assert.equal(offsetsFromWords([], WORDS), null);
  assert.equal(offsetsFromWords(BUBBLES, []), null);
});

test("시각이 뒤로 가면 버린다 — 경계는 단조 증가해야 한다", () => {
  // 3번째 버블의 앵커가 2번째보다 **이른** 시각을 가리키는 경우(STT 타임스탬프 이상).
  const words = [
    { word: "가가가가가가", start: 0 },
    { word: "나나나나나나", start: 5.0 },
    { word: "다다다다다다", start: 3.0 },
  ];
  const bubbles = ["가가가가가가", "나나나나나나", "다다다다다다"];
  assert.equal(offsetsFromWords(bubbles, words), null);
  // 대조 — 시각이 정상이면 통과한다(가드가 멀쩡한 입력을 죽이지 않는다)
  const ok = [...words];
  ok[2] = { word: "다다다다다다", start: 7.0 };
  assert.deepEqual(offsetsFromWords(bubbles, ok), [0, 5.0, 7.0]);
});

test("단일 버블 턴은 항상 [0]", () => {
  assert.deepEqual(offsetsFromWords(["누구랑 같이 갈까?"], WORDS), [0]);
});

test("[실측] silencedetect stderr 파싱 — 이 파일에서 무음 4개가 나왔다", () => {
  // 실제 ffmpeg 출력 형태. ⚠️ `-v error`로 부르면 이 줄들이 통째로 사라져 «무음 0개»가 된다.
  const stderr = [
    "[Parsed_silencedetect_0 @ 0x1] silence_start: 2.07",
    "[Parsed_silencedetect_0 @ 0x1] silence_end: 2.64 | silence_duration: 0.57",
    "[Parsed_silencedetect_0 @ 0x1] silence_start: 4.29",
    "[Parsed_silencedetect_0 @ 0x1] silence_end: 4.88 | silence_duration: 0.59",
  ].join("\n");
  assert.deepEqual(parseSilences(stderr), [
    { start: 2.07, end: 2.64 },
    { start: 4.29, end: 4.88 },
  ]);
});

test("끝나지 않은 무음(파일 끝까지)은 버린다 — 경계로 쓸 수 없다", () => {
  assert.deepEqual(parseSilences("silence_start: 9.5"), []);
  assert.deepEqual(parseSilences(""), []);
});

/**
 * [회귀 · 실측 2026-08-27] STT가 의성어를 다르게 받아적어 첫머리 앵커가 통째로 깨진 케이스.
 * 대본은 「낑낑」인데 Whisper는 「끼잉끼잉」으로 적었다. 고정 앵커 시절엔 이 턴의 오프셋이
 * 전부 날아가 추정 폴백으로 빠졌다(같은 턴이 테이크에 따라 되기도 안 되기도 했다 —
 * Gemini는 호출마다 다른 테이크를 낸다).
 */
test("[회귀] 의성어 오인식이 있어도 안쪽 앵커로 경계를 찾는다", () => {
  const bubbles = [
    "우리의 모험이 두근두근 이어지고 있어!",
    "어? 낑낑… 풀숲에서 울음소리가 들려.",
    "풀숲을 어떻게 살펴볼까?",
  ];
  const words = [
    { word: "우리의", start: 0.0 }, { word: "모험이", start: 0.68 }, { word: "두근두근", start: 1.38 },
    { word: "이어지고", start: 1.96 }, { word: "있어", start: 2.58 }, { word: "어", start: 3.34 },
    { word: "끼잉끼잉", start: 4.22 }, { word: "풀숲에서", start: 4.84 }, { word: "울음소리가", start: 5.54 },
    { word: "들려", start: 6.18 }, { word: "풀숲을", start: 6.9 }, { word: "어떻게", start: 7.9 },
    { word: "살펴볼까", start: 8.26 },
  ];
  const out = offsetsFromWords(bubbles, words);
  assert.ok(out, "고정 앵커 시절엔 여기서 null이 나왔다");
  assert.equal(out!.length, 3);
  assert.equal(out![0], 0);
  // 2번 버블은 「어?」(3.34)에서 시작한다. 되짚기가 한 낱말 늦어도 4.22 이내여야 한다 —
  // 늦게 뜨는 건 무해하지만, 다음 버블(6.9) 뒤로 가면 경계가 뒤집힌다.
  assert.ok(out![1] >= 3.34 && out![1] <= 4.22, `2번 버블 경계 ${out![1]}`);
  assert.ok(out![2] >= 6.18 && out![2] <= 6.9, `3번 버블 경계 ${out![2]}`);
});
