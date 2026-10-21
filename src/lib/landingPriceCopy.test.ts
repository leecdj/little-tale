import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  PRICE_ARM, finalCtaLead, midCtaCaption,
  FINAL_CTA_LEAD_CONTROL, FINAL_CTA_LEAD_PRICE, MID_CTA_CAPTION_PRICE,
} from "./landingPriceCopy.ts";
import { DIGITAL_PRICE_LABEL } from "./checkoutProduct.ts";
import { EXPERIMENTS, LANDING_PRICE_EXPERIMENT_ID } from "./experiments.ts";
import { QUEST_COPY, QUEST_COPY_KO_ENGLISH } from "./questCopy.ts";
import { findSequenceClaim } from "./sequenceClaimGuard.ts";

/**
 * 랜딩 가격 실험 문구(편집장 결정 1-A, 2026-09-17) 잠금.
 * 실험이 «가격 유/무»를 재려면 control엔 가격이 **없고** price엔 **있어야** 한다 — 둘 중 하나가
 * 무너지면 실험이 아무것도 재지 않는다. 가격은 `DIGITAL_PRICE_LABEL` 하나에서만 온다.
 */

test("control(=활성 실험 없음 'none' 포함)은 현행 문구 그대로 · 가격 0 · 캡션 없음", () => {
  for (const arm of ["none", "control", "", "anything"]) {
    assert.equal(finalCtaLead(arm), FINAL_CTA_LEAD_CONTROL, `arm=${arm}`);
    /* ⚠️ 이 모듈은 **죽어 있다**(소비처 0 — 그 파일 주석). 이 단언은 「휴면 중인 실험의 두 군이
       서로 섞이지 않는다」만 지킨다. **라이브 랜딩 문구의 가드는 아래 `HomePage.tsx` 자[尺]다.** */
    assert.equal(finalCtaLead(arm), "무료로 시작해보세요.", "휴면 중인 control 군 문구가 바뀌었다");
    assert.ok(!finalCtaLead(arm).includes("₩"), `control에 가격이 섰다(arm=${arm})`);
    assert.equal(midCtaCaption(arm), null, `control에 캡션이 생겼다(arm=${arm})`);
  }
});

test("price 군은 두 자리에 가격이 서고, 그 가격은 DIGITAL_PRICE_LABEL 하나에서 온다", () => {
  assert.equal(finalCtaLead(PRICE_ARM), FINAL_CTA_LEAD_PRICE);
  assert.equal(midCtaCaption(PRICE_ARM), MID_CTA_CAPTION_PRICE);
  for (const s of [FINAL_CTA_LEAD_PRICE, MID_CTA_CAPTION_PRICE]) {
    assert.ok(s.includes(DIGITAL_PRICE_LABEL), `가격 라벨이 상수에서 오지 않았다: "${s}"`);
    assert.ok(s.includes("무료"), `무료 프레임이 가격보다 먼저여야 한다(카운슬 F6): "${s}"`);
    assert.ok(s.indexOf("무료") < s.indexOf(DIGITAL_PRICE_LABEL), `«무료»가 가격 앞에 와야 한다: "${s}"`);
    // 결제 시점 접미는 결제 시트의 몫 — 랜딩 문구엔 없다
    for (const suffix of ["전체 공개", "남은 이야기", "이야기를 마치면"]) {
      assert.ok(!s.includes(suffix), `결제 시점 접미 "${suffix}"는 랜딩에 뜻이 없다: "${s}"`);
    }
  }
});

test("price 군 키가 레지스트리의 arm key와 같다 — 어긋나면 price 문구를 아무도 못 본다", () => {
  const exp = EXPERIMENTS.find((e) => e.id === LANDING_PRICE_EXPERIMENT_ID);
  assert.ok(exp);
  assert.ok(exp!.arms.some((a) => a.key === PRICE_ARM), `레지스트리에 '${PRICE_ARM}' 군이 없다`);
});

/**
 * 🔴 **라이브 랜딩이 「첫 권은 공짜」를 말한다** (ADR-0068 · 2026-10-14).
 *
 * ## 이 자[尺]가 두 번 엉뚱한 것을 쟀다 — 근본 원인은 하나다
 *
 * ⑴ 처음엔 `FINAL_CTA_LEAD_CONTROL` 에 걸었다. 그 상수는 **소비처 0건**이라 화면이 안 읽는다.
 * ⑵ 다음엔 `HomePage.tsx` 에 걸었다. 그 파일은 **`/classic`**(비교·복구용)이고
 *    본 주소 `/` 는 **`QuestHome`** 이다(`App.tsx` · 2026-10-11 편집장).
 *
 * 둘 다 **「어느 파일이 라이브인지 확인하지 않은 것」**이 원인이다. 그래서 이 자[尺]는
 * **파일 이름을 손으로 적지 않고 `App.tsx` 의 `path="/"` 에서 찾는다** — 다음에 또 랜딩이
 * 바뀌어도 가드가 같은 곳을 본다.
 */
const liveLandingComponent = (): string => {
  const app = readFileSync(new URL("../App.tsx", import.meta.url), "utf8");
  // [2026-10-21] `/`·`/en`이 같은 컴포넌트를 key·initialLang 으로 나눠 쓴다 — 속성이 붙어도 이름만 읽는다.
  const m = /<Route\s+path="\/"\s+element=\{<(\w+)[^>]*\/>\}/.exec(app);
  assert.ok(m, "App.tsx 에서 path=\"/\" 의 컴포넌트를 못 찾았다 — 라우트 모양이 바뀌면 이 자[尺]도 고친다");
  return m[1];
};

test("🔴 [근본] 라이브 랜딩이 무엇인지 자[尺]가 스스로 안다 — 손으로 적은 파일 이름을 믿지 않는다", () => {
  assert.equal(
    liveLandingComponent(),
    "QuestHome",
    "본 주소(/)의 컴포넌트가 바뀌었다 — 아래 LANDING_FILES 를 그 화면의 파일로 함께 고쳐야 한다. " +
      "이 단정이 빨간 채로 문구만 고치면, 또 라이브가 아닌 파일을 재게 된다(2026-10-14 에 두 번 그랬다)",
  );
});

/**
 * 라이브 랜딩의 문구가 사는 파일들. `QuestHome` 은 문구를 `questCopy.ts` 에 두고,
 * 영어 랜딩은 자기 파일에 둔다. `HomePage`(= `/classic`)도 넣는다 — 복구용이라도
 * 거짓을 남겨 두면 그 주소를 여는 사람에게 거짓이다.
 */
const LANDING_FILES = ["lib/questCopy.ts", "pages/QuestHome.tsx", "pages/EnglishLanding.tsx", "pages/HomePage.tsx"];

const codeOf = (rel: string) =>
  readFileSync(new URL(`../${rel}`, import.meta.url), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");

test("🔴 라이브 랜딩에 「이 책의 값」 주장이 없다 — 첫 권은 끝까지 무료다", () => {
  /* 지금까지 실제로 서 있던 **거짓의 모양**들이다. 하나하나가 라이브에서 발견된 문장이다. */
  const banned = [
    "끝까지 보려면",            // questCopy 가격 절 (본 주소)
    "에 끝까지 열려요",          // QuestHome·EnglishLanding FAQ
    "마음에 들면 그때 결제",      // EnglishLanding 가격 절 제목
    "To read it to the end",    // questCopy 영어
    "open every page for",      // QuestHome 영어 FAQ
    "전체 동화책은",             // HomePage 최종 CTA
    "전체 9,900",               // HomePage 시작 폼 밑
    "full book \u20a9",          // HomePage 영어
  ];
  for (const rel of LANDING_FILES) {
    const code = codeOf(rel);
    for (const b of banned) {
      assert.ok(
        !code.includes(b),
        `${rel} 에 "${b}" 가 있다 — 공짜로 줄 책의 값을 낯선 부모에게 먼저 말한다(ADR-0068 이 고치려던 바로 그것)`,
      );
    }
    assert.ok(
      !/9,900/.test(code),
      `${rel} 에 금액이 리터럴로 박혀 있다 — \`DIGITAL_PRICE_LABEL\` 에서 꽂아야 한다`,
    );
  }
});

test("🔴 라이브 랜딩이 무료의 **범위**와 값의 **시점**을 함께 말한다", () => {
  /* 「무료」만 남으면 10-10 편집장 지적(「실제로 무료가 아닌데 «무료»만 있다」)의 **반대
     방향**으로 다시 깨진다 — 한 권인지 전부인지, 값이 언제부터인지를 함께 말해야 한다. */
  for (const rel of LANDING_FILES) {
    const code = codeOf(rel);
    /* ⚠️ **범위의 말이 둘이다** — 「한 권은 끝까지」(종전) 와 「첫 권은/첫 권」(2026-10-15
       편집장). 지키는 것은 **범위를 말한다**이지 특정 낱말이 아니다. 둘 중 하나면 통과하되,
       **「무료」만 있고 범위가 없는** 상태는 계속 빨갛다. */
    assert.match(
      code,
      /한 권은 끝까지|첫 권|One book is free|[Ff]irst book/,
      `${rel} 이 무료의 범위를 말하지 않는다 — 「무료」만 있으면 또 거짓이 된다`,
    );
    assert.match(
      code,
      /다음 책부터|from the next/,
      `${rel} 이 다음 권의 값을 말하지 않는다`,
    );
  }
});

/**
 * 🔴 **두 말을 **값으로** 따로 쥔다** (검수 [경고] 반영).
 *
 * 위 두 테스트는 파일 **전체**에서 「다음 책부터」/`from the next` 를 찾는다. 그래서 한국어가
 * 맞으면 **영어만 퇴행해도 통과한다** — 같은 파일 다른 자리의 올바른 문구가 가려 준다.
 * `questCopy.ts` 는 순수 TS 라 값을 직접 import 할 수 있으므로, 가격 절만큼은 말별로 단언한다.
 */
test("🔴 본 주소 가격 절이 두 말에서 각각 「다음 권부터 값」을 말한다", () => {
  const ko = QUEST_COPY.ko.priceBody("₩9,900");
  const en = QUEST_COPY.en.priceBody("₩9,900");
  assert.match(ko, /다음 책부터/, "한국어 가격 절이 「다음 책부터」를 말하지 않는다");
  assert.ok(!ko.includes("끝까지 보려면"), "한국어 가격 절이 이 책의 값을 말한다 — 첫 권은 공짜다");
  assert.match(en, /[Ff]rom the next/, "영어 가격 절이 「from the next」를 말하지 않는다");
  assert.ok(!/to the end, it/i.test(en), "영어 가격 절이 이 책의 값을 말한다 — 첫 권은 공짜다");
  /* 제목도 말별로 — 「무료」의 **범위**가 두 말 모두에 있어야 한다. */
  assert.match(QUEST_COPY.ko.priceTitle.join(" "), /한 권은 끝까지|첫 권은/, "한국어 제목이 범위를 안 말한다");
  assert.match(QUEST_COPY.en.priceTitle.join(" "), /One book is free|[Ff]irst book/, "영어 제목이 범위를 안 말한다");
  /* 🔴 **「끝까지」를 잃지 않는다** — 순번만 말하면(「첫 권 무료」) 「앞부분만 무료」로 읽힌다.
     그 오독이 판정 ⑷-A 가 FAQ 순서를 바꾼 이유다. 제목은 **범위의 끝**을 말해야 한다. */
  assert.match(QUEST_COPY.ko.priceTitle.join(" "), /끝까지/, "한국어 제목이 「끝까지」를 안 말한다 — 「앞부분만 무료」로 읽힌다");
  assert.match(QUEST_COPY.en.priceTitle.join(" "), /to the end/, "영어 제목이 「to the end」를 안 말한다");
  /* 🔴 **본 주소의 기본 랜딩 제목도 값으로 본다**(미끼 AL). 파일 전체를 보면 같은 파일의
     올바른 캡션(「첫 권 무료 …」)이 가려 줘서, 제목만 퇴행해도 초록이 된다 — C30 의 그 구멍. */
  const l10 = /priceTitle:\s*\[([^\]]*)\]/.exec(codeOf("pages/EnglishLanding.tsx"));
  assert.ok(l10, "기본 랜딩의 priceTitle 을 못 찾았다");
  assert.match(l10![1], /첫 권|한 권은 끝까지/, "기본 랜딩 제목이 무료의 범위를 안 말한다");
  assert.match(l10![1], /끝까지/, "기본 랜딩 제목이 「끝까지」를 안 말한다 — 「앞부분만 무료」로 읽힌다");
});

/* ══════════════════════════════════════════════════════════════════════════
   2026-10-15 편집장 판정 ⑴-B · ⑷-A — 캡션과 FAQ
   ══════════════════════════════════════════════════════════════════════════ */

test("🔴 [⑴-B] CTA 캡션이 **무료의 범위**를 말한다 — 두 랜딩 모두", () => {
  /* 고치는 자리는 **라이브**여야 한다. `midCtaCaption`(landingPriceCopy.ts)은 소비처 0건이고
     `HomePage` 는 `/classic` 이다 — 거기만 고치면 아무도 못 본다(2026-10-14 에 두 번 그랬다). */
  const quest = codeOf("lib/questCopy.ts");
  const eng = codeOf("pages/EnglishLanding.tsx");
  for (const [name, src] of [["questCopy", quest], ["EnglishLanding", eng]] as const) {
    /* 🔴 **말마다 본다**(검수 [경고]). 종전은 `exec` 로 **첫 매치(한국어)만** 읽어서
       영어 캡션은 어떤 자[尺]도 안 봤다 — 미끼 `'Free · No card needed'` 가 초록이었다.
       `questCopy` 는 ko·en 둘, `EnglishLanding` 은 하나다. */
    const caps = [...src.matchAll(/ctaSub:\s*'([^']+)'/g)].map((x) => x[1]);
    const want = name === "questCopy" ? 2 : 1;
    assert.equal(caps.length, want, `${name} 의 ctaSub 가 ${caps.length}개다(${want}개여야 한다)`);
    /* 🔴 **축이 바뀌었다**(2026-10-15 편집장 3차). 라벨이 무료를 말하게 되면서 캡션은
       **범위**만 맡는다 — 한 버튼에서 「무료」를 두 번 말하지 않는다. 그래서 캡션 하나만
       보면 안 되고, **라벨+캡션을 합쳐서** 둘 다 말하는지 본다.
       ⚠️ 이 둘은 **같은 버튼 안에 함께** 뜬다(렌더 자리 단정이 그걸 잠근다). */
    /* ⚠️ 정규식으로 세지 않는다 — `questCopy.ts` 의 `cta:` 는 **셋**이다(ko·en·덮어쓰기 묶음)
       인데 `ctaSub:` 는 둘이라 **짝이 어긋난다**. 값으로 짝지어 본다. */
    const pairs: string[] = name === "questCopy"
      ? [
          `${QUEST_COPY.ko.cta} / ${QUEST_COPY.ko.ctaSub}`,
          `${QUEST_COPY.en.cta} / ${QUEST_COPY.en.ctaSub}`,
          /* 본 주소 기본 랜딩 = ko 위에 덮어쓴 묶음. 라벨은 묶음 것, 캡션은 ko 것이 쓰인다. */
          `${QUEST_COPY_KO_ENGLISH.cta} / ${QUEST_COPY.ko.ctaSub}`,
        ]
      : caps.map((cap) => `${/\n *cta:\s*'([^']+)'/.exec(src)?.[1] ?? ""} / ${cap}`);
    for (const pair of pairs) {
      assert.match(pair, /무료|free/i,
        `${name} 의 버튼(라벨+캡션)이 무료를 말하지 않는다 — 가장 큰 제안이 사라진다: ${pair}`);
      assert.match(pair, /끝까지|to the end|[Ee]very page/,
        `${name} 의 버튼(라벨+캡션)이 **범위**를 말하지 않는다 — 「미리보기만 무료」로 읽힌다: ${pair}`);
    }
  }
});

test("🔴 [⑴-B 의 그림자] 돌아온 부모에게는 그 캡션을 보이지 않는다 — 새 거짓을 만들지 않는다", () => {
  /* 🔴 ⑴-B 는 **처음 온 부모**에게 참이다. 무료를 이미 썼거나 돈을 낸 부모에게 그대로 보이면
     판정 ⑹ 이 고친 바로 그 거짓이 캡션 자리에 다시 생긴다. 그래서 캡션도 `priceFace` 를 탄다. */
  for (const rel of ["lib/questCopy.ts"]) {
    const m = /ctaSubUsed:\s*'([^']+)'/.exec(codeOf(rel));
    assert.ok(m, `${rel} 에 돌아온 부모용 캡션이 없다`);
    assert.ok(!/끝까지 무료|free to the end/.test(m![1]),
      `${rel} 의 돌아온 부모용 캡션이 여전히 무료를 말한다 — 이미 쓴 사람에게 거짓이다`);
  }
  /* 🔴 **한 자리만 보지 않는다.** 초판은 분기가 «한 번이라도» 있으면 초록이었고, 미끼로
     세 자리 중 하나만 맨몸으로 돌려놨더니 **통과했다**(2026-10-15 미끼 ③④). 캡션을 쓰는
     자리는 QuestHome 셋 · EnglishLanding 둘이고, **하나라도** 맨몸이면 그 화면에서 거짓이 난다. */
  for (const rel of ["pages/QuestHome.tsx", "pages/EnglishLanding.tsx"]) {
    const src = codeOf(rel);
    /* [2026-10-16] 얼굴 판정이 `landingCtaFace` 로 모였다(깜빡임 수정 — `priceFace` 는 값이 넷인데
       호출부가 두 갈래 삼항이라 `pending` 이 조용히 중립으로 떨어졌다). 지키는 것은 같다:
       **캡션이 얼굴을 탄다.** 옛 표현은 일부러 안 받는다 — 받으면 되돌아가도 초록이 된다. */
    const branched = (src.match(/ctaFace === 'free' \? (?:c|C)\.ctaSub : (?:c|C)\.ctaSubUsed/g) ?? []).length;
    assert.ok(branched > 0, `${rel} 의 CTA 캡션이 얼굴을 안 탄다 — 돌아온 부모가 「끝까지 무료」를 다시 본다`);
    const bare = src.match(/\{(?:c|C)\.ctaSub\}/g) ?? [];
    assert.equal(bare.length, 0,
      `${rel} 에 얼굴을 안 타는 캡션이 ${bare.length}곳 남았다 — 그 자리에서만 돌아온 부모에게 거짓이 난다`);
    /* 🔴 **자리 수까지 센다**(검수 미끼 D). 「맨몸 0」만 보면 한 자리를 `ctaSubUsed` 로
       **항상 고정**해도 초록이다 — 그러면 처음 온 부모가 그 자리에서만 제안을 못 본다. */
    const expected = rel.includes("QuestHome") ? 3 : 2;
    assert.equal(branched, expected,
      `${rel} 의 얼굴 타는 캡션이 ${branched}곳이다(${expected}곳이어야 한다) — 한 자리가 한쪽 얼굴로 굳었다`);
    const pinned = (src.match(/\{(?:c|C)\.ctaSubUsed\}/g) ?? []).length;
    assert.equal(pinned, 0, `${rel} 에 돌아온 부모용 캡션이 **고정**된 자리가 ${pinned}곳 있다`);

    /* 🔴 [2026-10-15 편집장] **라벨도 무료를 말하므로 라벨도 얼굴을 탄다.** 안 타면 돌아온
       부모의 버튼이 「첫 권 무료로 만들기」라고 말한다 — 캡션에서 이미 밟은 함정이다.
       ⚠️ `aria-label` 하나는 중립 라벨(`ctaUsed`)로 **고정**이라 센 수에서 빼야 한다. */
    /* [2026-10-16] 캡션과 같은 이유로 `landingCtaFace` 로 모였다. 옛 표현은 일부러 안 받는다. */
    const labels = (src.match(/>\{ctaFace === 'free' \? (?:c|C)\.cta : (?:c|C)\.ctaUsed\}/g) ?? []).length;
    assert.equal(labels, expected, `${rel} 의 얼굴 타는 **라벨**이 ${labels}곳이다(${expected}곳이어야 한다)`);
    const bareLabel = (src.match(/>\{(?:c|C)\.cta\}/g) ?? []).length;
    assert.equal(bareLabel, 0, `${rel} 에 얼굴을 안 타는 버튼 라벨이 ${bareLabel}곳 남았다 — 돌아온 부모에게 거짓이다`);
  }

  /* 🔴 **덮어쓰기 묶음은 쌍으로 덮는다**(2026-10-15 브라우저 실측으로 잡음).
     `QUEST_COPY_KO_ENGLISH` 는 `QUEST_COPY.ko` 위에 덮인다. `cta` 만 덮고 `ctaUsed` 를
     빠뜨렸더니 **폰 하단 고정 버튼**(모바일에서 유일하게 보이는 버튼)이 「영어」를 잃었다.
     자[尺]가 「라벨이 얼굴을 탄다」만 보고 **덮어쓰기 구멍**은 못 봤다. */
  /* ⚠️ **정규식이 아니라 객체 키로 본다**(2026-10-15 검수 [경고]). 초판은 `/\n  cta:/` 로
     **줄 시작 2칸 들여쓰기**에만 반응했다 — 같은 묶음에 이미 한 줄에 여러 키를 적은 자리가
     있어서, `brandZ: 1, cta: '…'` 처럼 줄 중간으로 옮기고 `ctaUsed` 를 지우면 **통과**했다
     (검수 미끼). 서식에 기대는 단정은 서식이 바뀌면 조용히 죽는다. */
  const keys = Object.keys(QUEST_COPY_KO_ENGLISH);
  for (const [a, b] of [["cta", "ctaUsed"], ["ctaSub", "ctaSubUsed"]] as const) {
    assert.equal(keys.includes(a), keys.includes(b),
      `QUEST_COPY_KO_ENGLISH 가 ${a}/${b} 중 하나만 덮는다(${a}:${keys.includes(a)} ${b}:${keys.includes(b)}) — ` +
      `그 화면에서만 문구가 뒤섞인다(폰 고정 버튼이 그렇게 「영어」를 잃었다)`);
  }

  /* 🔴 [경고2] **같은 영어 랜딩인데 문구가 두 곳에 있다** — 폰은 `QUEST_COPY_KO_ENGLISH`(sticky),
     데스크탑은 `L10_COPY`(인라인)를 읽는다. 한쪽만 고치면 **폰과 PC 가 다른 말을 한다.** */
  const l10src = codeOf("pages/EnglishLanding.tsx");
  for (const key of ["cta", "ctaUsed"] as const) {
    const m = new RegExp(`(?:^|[\\s,{])${key}:\\s*'([^']+)'`, "m").exec(l10src);
    assert.ok(m, `EnglishLanding 에 ${key} 가 없다`);
    assert.equal(m![1], QUEST_COPY_KO_ENGLISH[key],
      `영어 랜딩의 ${key} 가 폰(QUEST_COPY_KO_ENGLISH)과 PC(L10_COPY)에서 다르다 — 같은 페이지가 기기마다 다른 말을 한다`);
  }
});

test("🔴 [⑷-A] FAQ 는 **큰 약속을 먼저** 말한다 — 「N장만 무료」로 읽히지 않게", () => {
  /* 사실관계는 종전에도 맞았다. 고친 것은 **읽히는 순서**다(검수 지적 · 편집장 판정 A). */
  const home = codeOf("pages/QuestHome.tsx");
  const faq = home.slice(home.indexOf("const FAQ_KO"), home.indexOf("const FAQ_KO_ENGLISH"));
  /* 🔴 **답이 두 벌이다**(챗 결제벽 ON/OFF). `indexOf` 하나로 보면 **앞선 한 벌만** 재고
     나머지가 옛 순서로 남아도 초록이다 — 미끼 ⑤ 가 정확히 그렇게 통과했다. 줄마다 본다. */
  /* ⚠️ 「앞부분」만 보고 거르지 않는다 — 다른 질문(완성까지 걸리는 시간)도 그 말을 쓴다. */
  /* 🔴 **어휘까지 고정한다**(2026-10-15 검수 [경고]). 느슨하게 두면 FAQ 한 벌이 「한 권은」
     으로 되돌아가도 초록인데, **어휘 통일이 이번 변경의 동기**였다. 순서 검사는 인덱스
     비교라 영향이 없다. */
  const koAnswers = faq.split("\n").filter((l) => l.includes("첫 권은 끝까지 무료로 열려요"));
  assert.equal(koAnswers.length, 2, `무료 범위를 말하는 FAQ 답이 ${koAnswers.length}벌이다 — 두 벌(챗 결제벽 ON/OFF)이어야 한다`);
  for (const line of koAnswers) {
    const iWhole = line.indexOf("첫 권은 끝까지 무료로 열려요");
    const iPart = line.indexOf("앞부분");
    assert.ok(iPart >= 0, `FAQ 한 벌이 미리보기 범위를 안 말한다: ${line.trim().slice(0, 40)}…`);
    assert.ok(iWhole < iPart,
      "FAQ 한 벌이 「앞부분 N장」을 먼저 말한다 — 부모가 「N장만 무료」로 읽고 제안의 크기를 모른 채 떠난다");
  }

  /* 🔴 영어도 **같은 순서**다 — 한쪽만 고치면 두 벌로 갈린다(T5 가 그렇게 갈렸다). */
  const en = home.slice(home.indexOf("const FAQ_EN"));
  /* 🔴 **영어도 어휘를 고정한다** — 「opens to the end」만 보면 「One book …」으로 되돌아가도
     초록이다(미끼 AU). 같은 페이지의 캡션·제목이 「first book」이라 FAQ 만 갈리면 안 된다. */
  const jWhole = en.indexOf("Your first book opens to the end at no cost");
  const jPart = en.indexOf("you see the first");
  assert.ok(jWhole > 0 && jPart > 0, "영어 FAQ 의 두 범위 중 하나를 못 찾았다");
  assert.ok(jWhole < jPart, "영어 FAQ 만 옛 순서다 — 한국어와 두 벌로 갈렸다");
});

/**
 * 🔴 **[검수 2026-10-15 · 경고] 돌아온 부모용 문구에 「무료」가 들어가도 아무도 안 잡았다.**
 *
 * 분기가 **있는지**만 재고 그 분기가 **무엇을 말하는지**는 0건이었다. 검수가 영어 `ctaSubUsed`
 * 에 「free to the end」를, `priceTitlePaid` 에 「받으셨어요」를 넣는 미끼를 심었고 **전부
 * 통과했다** — 배선은 맞는데 문구가 거짓인 상태다. 그 상태가 정확히 판정 ⑹ 이 고치려던 것이다.
 */
test("🔴 [내용] 돌아온 부모용 문구는 무료를 말하지 않는다 — 분기만 맞고 문구가 거짓이면 같은 거짓이다", () => {
  /* 🔴 **금칙 목록이 아니라 허용 목록이다**(2026-10-15 검수 2라운드 [경고]).
     초판은 「알려진 약속 문구」를 나열해 막았고, 검수가 어순만 바꾼 미끼 다섯
     (`['한 권 무료로','드려요']` · `Your free book is waiting` · `First book on us` · …)을
     **전부 통과**시켰다. 낱말 금칙은 같은 거짓이 다른 어순으로 계속 샌다.
     그래서 뒤집는다 — **무료 계열 낱말을 전면 금지**하고, 참인 문자열만 **정확 일치**로 연다. */
  /* ⚠️ 「무료」라는 낱말만 막으면 안 된다 — 캡션이 「끝까지 다 열려요」로 바뀌면서
     **무료라는 말 없이 같은 약속**을 하는 길이 생겼다(미끼 ②가 그렇게 통과했다).
     돌아온 부모에게는 그 책이 끝까지 안 열린다. 범위 약속도 함께 막는다. */
  const FREE = /무료|공짜|\bfree\b|\bon us\b|끝까지|다 열려|[Ee]very page|opens to the end/i;
  /** 예외 — 돌아온 부모에게도 **참**인 문자열들. 정확 일치만 열어 준다(부분 일치 금지). */
  const ALLOWED = new Set([
    "'미리보기 무료 · 카드 등록 없이'",       // 누구에게나 참(미리보기는 늘 무료다)
    "'Free preview · No card needed'",
    "['You’ve had', 'your free book']",        // **과거** 시제라 참 — 약속이 아니다
  ]);
  const quest = codeOf("lib/questCopy.ts");
  const eng = codeOf("pages/EnglishLanding.tsx");

  /** 상수 이름 → 그 줄의 문자열(배열·템플릿 모두). 못 찾으면 **빨강**이다(조용한 0건 금지). */
  const valuesOf = (src: string, key: string): string[] => {
    const hits = [...src.matchAll(new RegExp(`${key}:\\s*(\\[[^\\]]*\\]|\\(p: string\\) => \`[^\`]*\`|'[^']*')`, "g"))];
    assert.ok(hits.length > 0, `${key} 를 못 찾았다 — 이 단정이 조용히 0건이 됐다`);
    return hits.map((m) => m[1]);
  };

  for (const [name, src, keys] of [
    ["questCopy", quest, ["ctaUsed", "ctaSubUsed", "priceTitleUsed", "priceBodyUsed", "priceTitlePaid", "priceBodyPaid"]],
    ["EnglishLanding", eng, ["ctaUsed", "ctaSubUsed", "priceTitleUsed", "priceTitlePaid", "priceLineUsed"]],
  ] as const) {
    for (const key of keys) {
      for (const v of valuesOf(src, key)) {
        if (ALLOWED.has(v.trim())) continue;
        assert.ok(!FREE.test(v), `${name}.${key} 가 무료를 말한다 — 돌아온 부모에게 거짓이다: ${v.slice(0, 60)}`);
      }
    }
    /* 🔴 **돌아온 부모에게 순번은 거짓**이다 — 그 사람의 첫 권은 이미 지났다.
       편집장이 2026-10-15 에 순번을 **처음 온 부모에게만** 허용했다(`questCopy.ts` 주석). */
    for (const key of keys) {
      for (const v of valuesOf(src, key)) {
        /* 🔴 **결제 쪽과 같은 목록**을 쓴다(`sequenceClaimGuard.ts`). 종전 정규식은 좁아서
           `첫번째`·`처음 한 권`·`첫 책` 이 돌아온 부모 문구에서 통과했다(검수 [경고]). */
        const hit = findSequenceClaim(v);
        assert.equal(hit, null,
          `${name}.${key} 가 순번("${hit}")을 주장한다 — 돌아온 부모의 첫 권은 이미 지났다: ${v.slice(0, 60)}`);
      }
    }
    /* 🔴 **돈을 낸 부모에게 「받으셨어요」는 거짓**이다 — 받은 적이 없다, 샀다. */
    for (const v of valuesOf(src, "priceTitlePaid")) {
      assert.ok(!/받으셨|you.?ve had/i.test(v), `${name}.priceTitlePaid 가 「받으셨어요」라고 말한다 — 산 사람에게 거짓이다`);
    }
    /* 🔴 [2026-10-15 편집장 판정 1-ㄱ·2-ㄱ] **랜딩에는 「이 책」이 없다** — 아직 아무것도 안
       만들었으므로 화면에 없는 것을 가리키는 지시어다. 두 자리에서 금지한다:
         · `priceTitlePaid`  — 돈 낸 부모 제목 (판정 1-ㄱ)
         · `priceLineUsed`   — used·paid **공용** 값 줄 (판정 2-ㄱ)
       🔴 **`priceTitleUsed`·`priceBodyUsed` 는 일부러 뺐다.** 편집장이 판정 3-ㄱ로 ② 얼굴의
          「이 책부터 결제」를 **유지**했다 — 무료 한 권을 이미 쓴 부모에게는 지금 만들 그 책부터
          값이 붙으니 **참**이다. 전부 금지하면 그 판정을 자[尺]가 조용히 뒤집는다.
       ⚠️ 두 랜딩 다 본다 — `questCopy`(QuestHome) 와 `EnglishLanding`. 한쪽만 재면 다른 쪽이
          옛말로 남는다(C33 · 이 리포가 세 번 물린 축). */
    /* ⚠️ 🔴 **두 소스의 키가 다르다** — `questCopy` 에는 `priceLineUsed` 가 없다(그쪽 공용 본문은
       `priceBodyUsed` 이고 거기서는 「이 책부터」가 **참**이라 금지 대상이 아니다). 초판이 두
       소스에 같은 목록을 돌려 `valuesOf` 의 **「0건이 됐다」 가드에 걸렸다** — 그 가드가 아니었으면
       questCopy 쪽 단정이 조용히 사라진 채 초록이었다. 위 `keys` 와 교집합만 잰다. */
    const noThisBook = ["priceTitlePaid", "priceLineUsed"].filter((k) => (keys as readonly string[]).includes(k));
    assert.ok(noThisBook.length > 0, `${name}: 「이 책부터」 금칙이 잴 키가 하나도 없다 — 키 이름이 바뀌었다`);
    for (const key of noThisBook) {
      for (const v of valuesOf(src, key)) {
        assert.ok(!/이 책부터|from this one/i.test(v),
          `${name}.${key} 가 「이 책부터」라고 말한다 — 랜딩에는 「이 책」이 없다(판정 1-ㄱ·2-ㄱ). ` +
          `「이 책부터」가 허용되는 자리는 priceTitleUsed·priceBodyUsed 뿐이다: ${v.slice(0, 60)}`);
      }
    }
  }
});

test("🔴 [⑹] 가격 **본문**도 얼굴을 탄다 — 제목만 갈리면 본문이 거짓으로 남는다", () => {
  /* 검수 미끼 A: `QuestHome` 의 body 분기를 지워도 초록이었다(자[尺]가 title 만 봤다). */
  for (const rel of ["pages/QuestHome.tsx", "pages/EnglishLanding.tsx"]) {
    const src = codeOf(rel);
    const bodyKey = rel.includes("QuestHome") ? "priceBodyPaid" : "priceLineUsed";
    assert.match(src, new RegExp(`priceFace === '(paid|default)'[^\\n]*${bodyKey}`),
      `${rel} 의 가격 **본문**이 얼굴을 안 탄다 — 제목만 바뀌고 본문이 옛말로 남는다`);
  }
});

test("🔴 [⑷-A] 본 주소의 **기본** 랜딩 FAQ 도 큰 약속을 먼저 말한다", () => {
  /* 🔴 검수 [심각]: `EnglishLanding` 은 `QuestHome` 의 FAQ 를 쓰지 않고 자기 `L10_FAQ` 를
     그린다(`EnglishLanding.tsx` 의 `L10_FAQ.map`). 초판 자[尺]가 `QuestHome.tsx` 만 잘라서
     **기본 랜딩이 옛 순서로 남은 채 초록**이었다. 두 랜딩 다 재야 한다. */
  const eng = codeOf("pages/EnglishLanding.tsx");
  const faq = eng.slice(eng.indexOf("export const L10_FAQ"));
  const lines = faq.split("\n").filter((l) => l.includes("첫 권은 끝까지 무료로 열려요"));
  assert.equal(lines.length, 1, `기본 랜딩 FAQ 에서 무료 범위를 말하는 답이 ${lines.length}개다 — 1개여야 한다`);
  const iWhole = lines[0].indexOf("첫 권은 끝까지 무료로 열려요");
  const iPart = lines[0].search(/앞 ?\$\{FREE_PREVIEW_PAGES\}|앞부분/);
  assert.ok(iPart >= 0, "기본 랜딩 FAQ 가 미리보기 범위를 안 말한다");
  assert.ok(iWhole < iPart, "기본 랜딩 FAQ 가 「앞 N장」을 먼저 말한다 — 「N장만 무료」로 읽힌다");
});
