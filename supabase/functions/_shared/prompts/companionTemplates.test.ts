import { test } from "node:test";
import assert from "node:assert/strict";

test("authored Q1 — greeting + 낭독형 질문 + play 카드", async () => {
  const { renderAuthoredTurn } = await import("./companionTemplates.ts");
  const base = { theme: "magic", seed: 0, childName: "민준", heroName: "별이" };
  const t = renderAuthoredTurn({ ...base, q: 1, state: {} });
  // [ADR-0048] 버블1 = 인사(통짜) · 버블2 = 초대. 인사 분할은 은퇴했다.
  //   계약의 핵심은 **인사에 변수가 0개**라는 것이다 — 아이 이름도 주인공 이름도 안 부른다.
  //   하나라도 새면 그 턴이 씨딩 불가가 되어 Q1이 다시 무음이 된다(ADR-0046).
  assert.match(t.say[0], /^안녕! 나는 밀리야\./);
  assert.ok(!t.say[0].includes("민준"), "인사에 아이 이름이 샜다 — 씨딩 불가가 된다");
  assert.ok(!t.say[0].includes("별이"), "인사에 주인공 이름이 샜다 — 스토리마다 달라져 캐시가 빗나간다");
  assert.match(t.say[0], /여긴|여기/, "인사에 장소가 함께 온다 — 분할이 은퇴했으므로 한 버블이다");
  assert.equal(t.say.length, 2, "Q1 = 인사 + 초대 두 버블 (질문 포함 3버블)");
  // ⚠️ 계약은 "초대가 있다"이지 특정 낱말이 아니다 — 저작이 같이↔함께로 바뀌어도 계약은 산다
  //   (2026-08-03 워크북 v7: "같이 가면"→"함께 가면"에 이 줄이 걸렸다. 문구를 못 박으면 저작이 게이트에 묶인다)
  assert.match(t.say[1], /같이|함께/);
  // 짧은 출발 질문(경량) — 어순은 저작 자유("어떻게 출발할까?" / "출발을 어떻게 할까?")
  assert.match(t.questionBubble, /(어떻게 (출발|시작)할까|(출발|시작)을 어떻게 할까)\?$/);
  assert.equal(t.choices.length, 2);
  assert.match(t.choices[0].id, /^magic\.play\./);
});

test("authored Q2 — 낌새 버블 + 접근 방식 선택 (정체 공개 없음)", async () => {
  const { renderAuthoredTurn } = await import("./companionTemplates.ts");
  const base = { theme: "magic", seed: 0, childName: "민준", heroName: "별이" };
  const t = renderAuthoredTurn({ ...base, q: 2, state: { lastOptionId: "magic.play.0", lastChoice: "셋 둘 하나 점프로 출발하기" } });
  assert.match(t.say[0], /폴짝/);                             // 직전 출발 result
  // 낌새는 **소리로만** 준다(우는/훌쩍이는/…) — 정체 공개 금지가 진짜 계약이고, 그건 아래 줄이 지킨다.
  // [버블 분할 2026-09-07 · ADR-0055] 낌새가 두 버블로 갈리면서 「소리」가 say[1]에서 say[2]로 옮겨갔다
  //   (「어? 갑자기 노래하던 나무들이 조용해졌어.」 / 「그런데 어디선가 훌쩍이는 소리가 들려!」).
  //   자를 say[1] 하나에 걸어 두면 «가르는 자리»에 따라 시험이 흔들린다 — 계약은 «낌새 안에 소리가
  //   있는가»지 «몇 번째 버블인가»가 아니므로 낌새 전체를 본다.
  const sense = t.say.slice(1).join(" ");
  assert.match(sense, /소리/);
  assert.ok(!t.say.join(" ").includes("요정"), "Q2에서 정체 공개 금지");
  assert.equal(t.questionBubble, "어떻게 살펴볼까?");
  assert.match(t.choices[0].id, /^magic\.explore\./);
});

test("authored Q3 — 접근 결과(발견) + 상황 공개 + 상황형 질문", async () => {
  const { renderAuthoredTurn } = await import("./companionTemplates.ts");
  const base = { theme: "magic", seed: 0, childName: "민준", heroName: "별이" };
  const t = renderAuthoredTurn({ ...base, q: 3, state: { lastOptionId: "magic.explore.0.a", lastChoice: "살금살금 다가가 보기" } });
  // 접근 result = 발견 순간 — Q2가 감춘 정체(요정)가 여기서 드러나고, 우는 상태가 이어진다
  assert.match(t.say[0], /요정/);
  assert.match(t.say[0], /울|훌쩍/);
  assert.match(t.say[1], /아기 별이 하늘에서 떨어졌/);          // 상황 = 두 목표를 잇는 사건
  // [T6 적용 2026-08-28] 호명은 Q1만 — Q3 질문에서 이름 제거("우리 ~")
  assert.match(t.questionBubble, /^우리 어떤 마법 모험을 떠날까?/);
  assert.ok(!t.questionBubble.includes("민준"), "Q3 질문 버블에 아이 이름 금지(T6)");
});

test("authored 에피소드 B분기 — goal 선택에 따라 Q4·Q9·Q10 문장이 갈린다", async () => {
  const { renderAuthoredTurn } = await import("./companionTemplates.ts");
  const base = { theme: "magic", seed: 0, childName: "민준", heroName: "별이" };
  const q4b = renderAuthoredTurn({ ...base, q: 4, state: { goalId: "magic.goal.1", lastOptionId: "magic.goal.1", lastChoice: "우는 꼬마 요정을 웃게 하기" } });
  assert.match(q4b.say[0], /요정을 웃게 해 주자/);              // ep.goalResults[1]
  const q9b = renderAuthoredTurn({ ...base, q: 9, state: { goalId: "magic.goal.1", lastOptionId: "magic.celebrate.0", lastChoice: "엉덩이 춤을 추기" } });
  assert.match(q9b.say[1], /아기 별도 하늘로/);                 // ep.echoes[1] — B경로도 별이 닫힘 (수렴)
});

test("authored Q5 — 걸림돌·놀이(v2): 도구 없는 놀이 버블 + 선택", async () => {
  const { renderAuthoredTurn } = await import("./companionTemplates.ts");
  const base = { theme: "magic", seed: 0, childName: "민준", heroName: "별이" };
  const t = renderAuthoredTurn({ ...base, q: 5, state: { goalId: "magic.goal.0", lastOptionId: "magic.helper.0", lastChoice: "반짝이는 아기 유니콘이랑 함께 가기" } });
  assert.ok(t.say.length >= 1);
  assert.match(t.say.join(" "), /점프 버섯|버섯/);
  // [Q5 재프레임 2026-07-13] 놀이는 '더 놀자' 샛길이 아니라 목표로 가는 길목 장애물 통과여야 한다(편집장 피드백).
  assert.equal(t.questionBubble, "버섯밭을 어떻게 지나갈까?");
  assert.match(t.choices[0].id, /^magic\.ep0\.obstacle\./);
});

test("authored Q7 — 단일 큰 위기(v2, 동료활약) + 위기 질문", async () => {
  const { renderAuthoredTurn } = await import("./companionTemplates.ts");
  const base = { theme: "magic", seed: 0, childName: "민준", heroName: "별이" };
  const t = renderAuthoredTurn({ ...base, q: 7, state: { goalId: "magic.goal.0", lastOptionId: "magic.ep0.mid0.a", lastChoice: "후다닥 서두르기" } });
  assert.match(t.say.join(" "), /하늘이 여전히 너무 높|날지 못해/);
  assert.equal(t.questionBubble, "어떻게 아기 별을 하늘로 보내지?");
  assert.match(t.choices[0].id, /^magic\.cs4\./);
});

test("authored 레거시(optionId 없음) — 비문 없는 -니까 변환", async () => {
  // [골든템플릿 v2 2026-07-14] 6테마 전 시드가 v2 이관 완료 — Q6은 이제 모든 테마에서 ep.obstaclePlay.echoes가
  //   say[0]을 오버라이드하므로 순수 resultBubble() 폴백 경로 검증에는 부적합. Q2는 say[0]을 건드리지 않는
  //   유일한 authored 분기라 -니까 변환 폴백을 그대로 노출한다.
  const { renderAuthoredTurn } = await import("./companionTemplates.ts");
  const base = { theme: "nature", seed: 3, childName: "민준", heroName: "별이" };
  const t = renderAuthoredTurn({ ...base, q: 2, state: { lastChoice: "친구랑 함께 가기" } });
  assert.match(t.say[0], /함께 가니까/);
  assert.doesNotMatch(t.say[0], /가기 하니까/);
});

test("authored Q8 — 감정 선언 + climaxByGoal 콜백", async () => {
  const { renderAuthoredTurn } = await import("./companionTemplates.ts");
  const base = { theme: "magic", seed: 0, childName: "민준", heroName: "별이" };
  const t = renderAuthoredTurn({ ...base, q: 8, state: { goalId: "magic.goal.0", lastOptionId: "magic.cs1.s0", lastChoice: "커다란 비눗방울을 타고 둥둥 건너가기" } });
  // [B-1 2026-07-15] celebrateLead 테마화 — magic 리드 = "진짜 마법처럼!" (후렴 C2 유지)
  // [T6 적용 2026-08-28] 호명은 Q1만 — 후렴에서 아이 이름 제거("네 덕분이야!"). 이름이 있으면 씨딩 불가(ADR-0043).
  assert.match(t.questionBubble, /^우리가 해냈어, 진짜 마법처럼! 네 덕분이야!/);
  assert.ok(!t.questionBubble.includes("민준"), "Q8 질문 버블에 아이 이름 금지(T6)");
  assert.match(t.say.join(" "), /아기 별/);                 // climaxByGoal[0] — Q2 단서 엔티티가 절정에서 닫힘 (판정#4: 명사 예산)
});

test("authored Q10 — farewellByGoal + 고정 열린 질문 + 결정론 + 토큰 치환", async () => {
  const { renderAuthoredTurn } = await import("./companionTemplates.ts");
  const base = { theme: "magic", seed: 0, childName: "민준", heroName: "별이" };
  const input = { ...base, q: 10, state: { goalId: "magic.goal.1", lastOptionId: "magic.rest.0", lastChoice: "별빛 아래 누워 쉬기" } };
  const t1 = renderAuthoredTurn(input), t2 = renderAuthoredTurn(input);
  assert.deepEqual(t1, t2);
  // [사용자 검수 2026-07-16] 되짚기·훅 버블(farewells) 챗 삭제 — Q10 = result → 작별 신호 → 질문.
  assert.ok(!t1.say.join(" ").includes("소원 꽃 비밀"), "훅 버블은 챗에서 미노출");
  assert.match(t1.say.join(" "), /달님|집에 갈 시간/);       // farewellSignal(세계의 저녁)은 유지
  assert.ok(!JSON.stringify(t1).includes("{이름}") && !JSON.stringify(t1).includes("{주인공}")); // 미해결 토큰 0 = 치환 안전
  // [에필로그 소유 2026-07-18] Q10 질문·카드는 ep.closing(시드·분기별) 소유로 이관 — 전 테마 고정 문구 폐기.
  //   계약: 이야기의 그 대상과 인사한다(J2 "작별 = 그 엔티티가 인사") + 의문 종결 불변식 유지.
  assert.match(t1.questionBubble, /\?$/, "Q10 질문은 의문 종결");
  assert.match(t1.questionBubble, /인사/, "Q10 = 작별 인사 화행 (L7: 질문 행위 = 카드 행위)");
  assert.notEqual(t1.questionBubble, "너무 아쉽다! 헤어지기 전에, 마지막으로 우리 뭘 할까?", "프레임 폴백이 아니라 에피소드 소유");
  assert.equal(t1.say.length, 2, "Q10 = result + 작별 신호 (되짚기·훅 버블 삭제)");
});

test("6테마 전부 Q1~Q10 렌더 가능 + ep.closing 미저작 시드는 frames 폴백", async () => {
  const { renderAuthoredTurn } = await import("./companionTemplates.ts");
  for (let q = 1; q <= 10; q++) {
    for (const theme of ["adventure", "magic", "family", "friendship", "growth", "nature"]) {
      const t = renderAuthoredTurn({ theme, seed: 2, childName: "지은", heroName: "루비", q, state: { goalId: `${theme}.goal.2`, lastOptionId: q > 1 ? `${theme}.goal.2` : undefined, lastChoice: "간식을 나눠 주기" } });
      assert.ok(t.questionBubble.length > 0 && t.choices[0].display !== t.choices[1].display, `${theme} q${q}`);
      assert.match(t.questionBubble, /\?$/, `${theme} q${q} 의문 종결`);
    }
  }
});

test("ep.closing 폴백 — frames 경로가 6테마 전부에서 유효한 질문을 만든다", async () => {
  // 6테마 전부 closing을 저작해 실렌더로는 폴백에 도달할 수 없다(주입 seam 없음).
  // 폴백은 미래에 추가될 테마·시드의 안전망이므로 로직을 순수 함수로 빼서 직접 검증한다.
  // (문자열 존재만 보는 프록시 테스트는 "동작한다"를 증명하지 못한다 — reviewer 지적 반영.)
  const { framesRestQuestion, framesFarewellQuestion } = await import("./companionTemplates.ts");
  for (const theme of ["adventure", "magic", "family", "friendship", "growth", "nature"]) {
    const rest = framesRestQuestion(theme), bye = framesFarewellQuestion(theme);
    assert.match(rest, /\?$/, `${theme} Q9 폴백 의문 종결`);
    assert.match(bye, /\?$/, `${theme} Q10 폴백 의문 종결`);
    assert.ok(rest.length > 8 && bye.length > 8, `${theme} 폴백 문구 비어있지 않음`);
  }
  // 미지 테마도 크래시 없이 중립 폴백 (신규 테마 추가 시 안전망)
  assert.match(framesRestQuestion("__unknown__"), /\?$/);
  assert.match(framesFarewellQuestion("__unknown__"), /\?$/);
});

// [동료 커플링 fix 2026-07-13] 회귀 게이트 — 근본: v2 위기세트가 동료A/동료B의 활약을 한 장씩 담아
//   Q4에서 안 고른 동료가 Q7 해결에 끼어들었다(엄마 골랐는데 "아빠 목말", 부엉이 골랐는데 "아기 용 입김").
//   체호프의 총 = 고른 총이 발사돼야 한다. 동료별 레이아웃(solutions 4개) 이관 시드는 이 게이트를 탄다.
test("[동료 커플링] v2 Q7 카드 = 고른 동료의 방법만 — 안 고른 동료는 등장 금지", async () => {
  const { renderAuthoredTurn } = await import("./companionTemplates.ts");
  const { deriveGameStateV2 } = await import("./companionGameState.ts");
  const { paletteV2For, episodeFor, helperPairForSeed, goalPairForSeed } = await import("./companionPalette.ts");
  const THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"];
  let covered = 0;
  for (const theme of THEMES) {
    for (let seed = 0; seed < 4; seed++) {
      const ep = episodeFor(theme, seed);
      if (!ep?.obstaclePlay || !ep.crisisSingle) continue;                  // v2 시드만
      const sets = paletteV2For(theme).challengeSets;
      if (sets[ep.crisisSingle[0]].solutions.length < 4) continue;          // 동료별 미이관 테마는 스킵
      const helpers = helperPairForSeed(theme, seed);
      const goals = goalPairForSeed(theme, seed);
      for (const bi of [0, 1] as const) for (const hi of [0, 1] as const) {
        const answers = [
          { question: "", answer: goals[bi].value, optionId: goals[bi].id },
          { question: "", answer: helpers[hi].value, optionId: helpers[hi].id },
        ];
        const state = deriveGameStateV2(answers, theme, seed);
        const t = renderAuthoredTurn({ q: 7, theme, seed, childName: "민준", heroName: "별이", state });
        const other = helpers[1 - hi].label;
        const mine = helpers[hi].id;
        for (const c of t.choices) {
          const tag = `${theme}/s${seed}/목표${bi}/동료=${helpers[hi].label}`;
          assert.ok(!c.display.includes(other), `${tag}: 안 고른 동료 "${other}"가 카드에 등장 — ${c.display}`);
          assert.ok(!c.value.includes(other), `${tag}: 안 고른 동료 "${other}"가 value에 등장 — ${c.value}`);
        }
        assert.notEqual(t.choices[0].id, t.choices[1].id, "두 카드가 같음");
        assert.ok(mine.length > 0);
        covered++;
      }
    }
  }
  assert.ok(covered > 0, "커버된 v2 시드 0 — 게이트가 헛돌고 있다");
});
