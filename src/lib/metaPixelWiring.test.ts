import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * 메타 픽셀 배선 자[尺].
 *
 * 🔴 이 파일이 지키는 것은 **「픽셀이 돈다」가 아니라 「돌면 안 되는 곳에서 안 돈다」**이다.
 *    픽셀이 안 도는 것은 광고 성과가 나빠지는 일이고, 돌면 안 되는 곳에서 도는 것은
 *    **개인정보 사고**다. 그래서 금칙 쪽을 더 촘촘히 쥔다.
 *
 * ⚠️ 소스를 읽는 자[尺]다 — Edge·브라우저 바깥이라 실행으로는 못 잰다. 대신 **미끼로 역검증**한다
 *    (각 단정 아래 주석의 「미끼」가 실제로 빨개지는 것을 확인했다).
 */

const read = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");
/** 주석을 걷어낸 본문 — 주석에 적은 설명이 단정에 걸리는 함정을 피한다(이 리포의 선례 다수). */
const codeOf = (rel: string) =>
  read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

test("🔴 [고지] 라이브 랜딩이 「광고 추적 도구는 쓰지 않아요」로 되돌아가지 않는다", () => {
  /* 🔴 파일 이름을 손으로 적지 않는다 — 2026-10-15 에 그래서 **두 번** 엉뚱한 파일을 쟀다
     (DEV-LESSONS C29). 본 주소의 컴포넌트를 `App.tsx` 의 라우트에서 **찾아서** 잰다. */
  const app = codeOf("App.tsx");
  const m = app.match(/path="\/"\s+element=\{<(\w+)/);
  assert.ok(m, 'App.tsx 에서 path="/" 의 컴포넌트를 못 찾았다 — 이 자[尺]가 조용히 0건이 됐다');
  const live = m![1];
  assert.equal(live, "QuestHome", `본 주소(/)의 컴포넌트가 ${live} 로 바뀌었다 — 아래 목록을 함께 고칠 것`);

  /* 🔴 옛 문구를 **지우는** 것이 답이 아니다(초판은 그랬다) — 픽셀이 꺼진 7일 동안은 그 문장이
     **참**이라 그대로 보여야 한다. 지켜야 할 것은 「그 문장이 스위치 **꺼짐 가지에만** 있다」이다.
     `/classic`(HomePage)도 본다 — 복구용이라도 거짓을 남기면 그 주소를 여는 사람에게 거짓이다. */
  for (const rel of ["pages/QuestHome.tsx", "pages/HomePage.tsx", "pages/PrivacyPolicy.tsx"]) {
    const src = codeOf(rel);
    for (const old of ["광고 추적 도구는 쓰지 않", "추적 도구를 사용하지 않습니다"]) {
      if (!src.includes(old)) continue;
      assert.match(
        src, /isMetaPixelEnabled\(\)/,
        `${rel} 가 「${old}…」를 **스위치 없이** 말한다 — 픽셀이 켜지는 순간 거짓이 된다`,
      );
      /* ⚠️ 「바로 앞 N자 안에 스위치가 있나」로 재면 안 된다 — 분기 시작이 수십 줄 위일 수
         있어 **참인 코드를 빨갛게** 만든다(초판이 그랬다). 대신 **첫 스위치보다 뒤**인지 본다:
         그 앞에 있으면 어떤 분기에도 못 들어가 있다는 뜻이다. */
      const iGate = src.indexOf("isMetaPixelEnabled()");
      assert.ok(
        src.indexOf(old) > iGate,
        `${rel} 의 「${old}…」가 스위치보다 **앞**에 있다 — 어떤 분기에도 안 들어가 있다`,
      );
    }
  }
  /* 미끼: QuestHome 의 FAQ 를 옛 문장으로 되돌리면 빨개진다(확인함). */
});

test("🔴 [고지] 픽셀을 쓴다면 처리방침이 **여섯 가지를 다** 말한다", () => {
  /* 🔴 `read` 가 아니라 `codeOf` 다 — 초판이 `read` 를 써서 **내가 바로 위에 쓴 주석**이
     「수집 항목 · 수집 방법 · … · 거부 방법」을 나열한 덕에 단정이 만족됐다. 화면에서 「거부
     방법」을 지우는 미끼가 **통과**했다(2026-10-16 역검증에서 잡힘). 주석은 화면이 아니다. */
  const src = codeOf("pages/PrivacyPolicy.tsx");
  /* 개인정보보호위원회 맞춤형 광고 안내 항목 — 하나라도 빠지면 고지가 아니다. */
  for (const [name, re] of [
    ["수집 항목", /수집 항목/],
    ["수집 방법", /수집 방법/],
    ["목적", /목적<\/strong>/],
    ["보유·이용 기간", /보유·이용 기간/],
    ["수집 업체", /Meta Platforms/],
    ["거부 방법", /거부 방법/],
  ] as const) {
    assert.match(src, re, `처리방침 행태정보 절에 「${name}」이 없다`);
  }
  /* 🔴 아이 정보를 안 보낸다는 약속은 **이 제품의 신뢰 문구와 같은 말**이라 반드시 남는다. */
  assert.match(src, /아이의 이름·사진·책 내용은 보내지 않습니다/, "처리방침이 「아이 정보는 안 보낸다」를 말하지 않는다");
  /* 자동 수집 장치 절(제11조)도 같이 고쳤는지 — 한쪽만 고치면 한 문서가 서로 다른 말을 한다. */
  assert.match(src, /제11조[\s\S]{0,900}메타 픽셀/, "제11조가 아직 픽셀을 말하지 않는다 — 제2조만 고쳤다");
});

test("🔴 [고지] Footer 에 페이지 고지 링크가 있고 처리방침에 그 앵커가 있다", () => {
  /* 메타 약관은 픽셀이 쓰이는 **각 페이지**에 고지를 두라고 한다. Footer 가 전역이라 여기 둔다. */
  const footer = codeOf("components/Footer.tsx");
  assert.match(footer, /to="\/privacy#ads"/, "Footer 에 「광고 측정 도구 안내」 링크가 없다 — 페이지 고지가 사라졌다");
  assert.match(footer, /광고 측정 도구 안내/, "Footer 링크의 라벨이 바뀌었다");
  assert.match(codeOf("pages/PrivacyPolicy.tsx"), /id="ads"/, "처리방침에 #ads 앵커가 없다 — 링크가 문서 맨 위로 떨어진다");
});

test("🔴 [누설] 발사는 **내부 계정 판정 뒤**다 — 앞이면 내부 계정이 메타로 샌다", () => {
  const src = codeOf("lib/funnelClient.ts");
  const iInternal = src.indexOf("await isInternalSession()");
  const iPixel = src.indexOf("trackMetaStage(");
  assert.ok(iInternal > 0, "funnelClient 에서 isInternalSession 호출을 못 찾았다 — 이 단정이 0건이 됐다");
  assert.ok(iPixel > 0, "funnelClient 가 픽셀을 안 부른다 — 배선이 끊겼다");
  assert.ok(
    iPixel > iInternal,
    "픽셀 발사가 `await isInternalSession()` **앞**에 있다 — 내부 계정의 행동이 메타로 샌다",
  );
  /* 같은 이유로 동기 가드 둘보다도 뒤여야 한다. */
  /* 🔴 [1차 검수] 초판은 `indexOf(guard) < iPixel` 뿐이라 **가드를 통째로 지우면** `-1 < n`
     으로 통과했다 — 막으려던 바로 그 경우가 초록이었다. 존재부터 단정한다. */
  for (const guard of ["isInternalDevice()", "isNonProductionHost()"]) {
    const i = src.indexOf(guard);
    assert.ok(i > 0, `funnelClient 에서 ${guard} 가 사라졌다 — 가드가 없는데 이 단정이 통과하고 있었다`);
    assert.ok(i < iPixel, `픽셀 발사가 ${guard} 보다 앞에 있다`);
  }
  /* 🔴 [1차 검수] 광고 신호가 정본 퍼널을 볼모로 잡지 않는다 — fbq 가 던져도 카운터는 간다. */
  assert.match(src, /try \{ trackMetaStage\(stage\); \} catch/, "trackMetaStage 가 try/catch 밖이다 — fbq 가 던지면 정본 퍼널 전송까지 막힌다");
  /* 미끼: `trackMetaStage(stage)` 를 `isInternalSession` 위로 옮기면 빨개진다(확인함). */
});

test("🔴 [누설] 어디서 쏴도 되는가 — **행동으로** 시험한다 (소스 문자열 아님)", async () => {
  /* 🔴 [1차 검수] 초판은 차단 목록 문자열이 파일에 있는지만 봤다. 그래서 `pixelPathAllowed`
     의 `!` 를 떼어 **판정을 통째로 뒤집어도 초록**이었다. 이제 import 없는 코어를 직접 부른다. */
  const { pixelPathAllowed, referrerAllowed, ALLOWED_PATHS } = await import("./metaPixelPaths.ts");

  /* 쏴도 되는 곳 — 책 식별자가 들어갈 자리가 없는 주소뿐이다. */
  for (const p of ["/", "/quest", "/classic", "/quick", "/payment/success", "/quick/"]) {
    assert.equal(pixelPathAllowed(p), true, `${p} 에서 못 쏘게 되어 있다 — 광고 신호가 통째로 죽는다`);
  }
  /* 🔴 쏘면 안 되는 곳 — 전부 주소에 **책·사람을 식별할 값**이 실릴 수 있다.
     `/login?returnTo=…` 는 1차 검수가 찾은 실제 구멍이다(차단 목록에 `/login` 이 없었다). */
  for (const p of [
    "/preview/abc", "/story-studio/abc", "/story-studio/preview", "/s/tok", "/admin",
    "/admin/planner", "/login", "/my-library", "/payment/fail", "/previewX", "/quickbook",
    "", null, undefined,
  ]) {
    assert.equal(pixelPathAllowed(p as string), false, `${JSON.stringify(p)} 에서 쏜다 — 주소가 메타로 간다`);
  }
  /* 허용 목록이 **늘어나면** 사람이 한 번 봐야 한다 — 모르는 사이에 자라는 것을 막는다. */
  /* 7 = 2026-10-18 리드 마그넷 `/parenting-test`·`/parentingtest` 둘을 더했다(검수 W2). 그 주소에는 식별자·토큰이 없고 쿼리는 `?src=` 꼬리표뿐이다 — 호출자는 pathname만 넘긴다. */
  assert.equal(ALLOWED_PATHS.length, 7, "허용 경로가 늘었다 — 그 주소에 식별자·토큰·쿼리가 실리는지 확인하고 이 숫자를 고칠 것");
  for (const p of ["/parenting-test", "/parentingtest", "/parenting-test/"]) assert.equal(pixelPathAllowed(p), true, `${p} 광고 착지에서 안 쏜다`);

  /* 🔴 리퍼러 — 책 화면에서 전체 이동으로 빠져나온 직후의 PageView 가 책 주소를 싣는다. */
  const O = "https://littletale.co.kr";
  assert.equal(referrerAllowed("", O), true, "리퍼러 없음(직접 방문)인데 막는다");
  assert.equal(referrerAllowed("https://www.instagram.com/x", O), true, "외부 유입을 막는다 — 재려던 바로 그 유입이다");
  assert.equal(referrerAllowed(`${O}/`, O), true, "우리 랜딩에서 온 것을 막는다");
  assert.equal(referrerAllowed(`${O}/preview/abc`, O), false, "책 주소가 리퍼러로 샌다");
  assert.equal(referrerAllowed(`${O}/s/tok`, O), false, "공유 토큰이 리퍼러로 샌다");
  assert.equal(referrerAllowed("not a url", O), false, "읽을 수 없는 리퍼러를 통과시킨다");
});

test("🔴 [누설] 발사 전에 **주소와 리퍼러를 둘 다** 본다", () => {
  const src = codeOf("lib/metaPixel.ts");
  assert.match(src, /function hereAllowed\(\)[\s\S]{0,260}pixelPathAllowed\(location\.pathname\)/, "주소를 안 본다");
  assert.match(src, /function hereAllowed\(\)[\s\S]{0,260}referrerAllowed\(/, "리퍼러를 안 본다");
  /* 발사 입구 셋이 전부 그 판정을 거치는지. */
  for (const fn of ["initMetaPixel", "trackMetaStage", "trackMetaPurchase"]) {
    const i = src.indexOf(`function ${fn}`);
    assert.ok(i > 0, `${fn} 가 없다`);
    assert.match(src.slice(i, i + 900), /hereAllowed\(\)/, `${fn} 가 경로·리퍼러를 안 본다`);
  }
});

test("🔴 [누설] SPA 이동에서 픽셀이 **혼자** PageView 를 보내지 않는다", () => {
  /* 🔴 [1차 검수] 픽셀은 제 스스로 history 를 후킹한다 — 앱이 안 불러도 경로가 바뀌면 보낸다.
     그러면 우리 경로 검사를 **통째로 우회**한다. `autoConfig=false` 는 이걸 덮지 않는다. */
  const src = codeOf("lib/metaPixel.ts");
  const iDisable = src.indexOf("disablePushState = true");
  const iScript = src.indexOf("fbevents.js");
  assert.ok(iDisable > 0, "disablePushState 를 안 건다 — 픽셀이 SPA 이동마다 혼자 PageView 를 보낸다");
  assert.ok(iScript > 0, "픽셀 스크립트를 안 받는다");
  assert.ok(iDisable < iScript, "disablePushState 가 스크립트 로드 **뒤**다 — 그때는 이미 후킹이 끝났다");
});

test("🔴 [결제] Purchase 가 화면 전환과 경쟁하지 않는다", () => {
  /* 🔴 [1차 검수] 초판은 경로 검사가 `await` **앞**에만 있었고 호출부가 `void` 로 버린 뒤
     곧바로 `/preview/:id` 로 navigate 했다 — 안 나가거나(사실상 0건) 책 주소를 달고 나갔다.
     그 결함이 **자[尺] 0건**이라 초록으로 통과했다. 그래서 이 테스트가 생겼다. */
  const px = codeOf("lib/metaPixel.ts");
  const i = px.indexOf("async function trackMetaPurchase");
  assert.ok(i > 0, "trackMetaPurchase 가 없다");
  const body = px.slice(i, px.length);
  const iAwait = body.indexOf("await isInternalSession()");
  assert.ok(iAwait > 0, "내부 계정 판정이 없다");
  assert.ok(
    body.indexOf("hereAllowed()", iAwait) > iAwait,
    "`await` **뒤에** 경로를 다시 재지 않는다 — 그 사이에 화면이 넘어가면 책 주소로 쏜다",
  );
  assert.match(body, /history\.replaceState/, "발사 전에 결제 쿼리를 안 걷는다 — paymentKey·orderId 가 주소째 실린다");
  assert.match(body, /if \(sent\)[\s\S]{0,120}setItem/, "중복 키를 **보내기 전**에 찍는다 — 못 보낸 경우 재시도가 막힌다");

  const ps = codeOf("pages/PaymentSuccess.tsx");
  assert.match(ps, /await Promise\.race\(\[\s*trackMetaPurchase/, "호출부가 발사를 안 기다린다 — navigate 와 경쟁한다");
  assert.match(ps, /setTimeout\(r, \d+\)/, "상한 시간이 없다 — 광고 신호가 결제 흐름을 볼모로 잡는다");
  /* ⚠️ `indexOf("trackMetaPurchase")` 는 **import 줄**을 먼저 집는다 — 호출부를 본다. */
  const iCall = ps.indexOf("trackMetaPurchase(amount");
  assert.ok(iCall > 0, "PaymentSuccess 가 Purchase 를 안 부른다");
  assert.ok(ps.indexOf("confirmed.ok") < iCall, "서버 승인 **전**에 Purchase 를 쏜다");
});

test("🔴 [결제] eventID 가 **결정론적**이다 — 난수면 서버 중복 제거가 불가능하다", () => {
  /* [1차 검수] 난수 id 는 전환 API 를 붙이는 날 같은 결제에 같은 id 를 낼 수 없다 —
     주석이 말하는 「나중에 중복 제거에 쓴다」와 정반대였다. */
  const src = codeOf("lib/metaPixel.ts");
  assert.match(src, /function eventIdFor\(seed/, "씨앗을 받지 않는다");
  assert.match(src, /send\('Purchase',[^\n]*orderId\)/, "Purchase 가 주문번호를 씨앗으로 안 넘긴다");
});

test("🔴 [누설] 자동 수집은 **init 앞에서** 꺼진다 (버튼 글자에 아이 이름이 들어갈 수 있다)", () => {
  const src = codeOf("lib/metaPixel.ts");
  const iOff = src.indexOf("'autoConfig', false");
  const iInit = src.indexOf("'init'");
  assert.ok(iOff > 0, "autoConfig 를 끄지 않는다 — 메타가 버튼 글자를 걷어 간다");
  assert.ok(iInit > 0, "init 호출이 없다");
  assert.ok(iOff < iInit, "autoConfig 끄기가 init **뒤**에 있다 — 한 번 돌고 나서 꺼진다(무의미)");
  /* 고급 매칭 금지 — init 에 두 번째 인자(사용자 정보)를 넘기지 않는다. */
  assert.ok(
    !/'init',\s*META_PIXEL_ID\s*,/.test(src),
    "init 에 인자를 더 넘긴다 — 고급 매칭(이메일·전화 해시)이 켜졌을 수 있다",
  );
});

test("🔴 [누설] 메타로 가는 인자에 식별자·아이 정보가 없다", () => {
  const src = codeOf("lib/metaPixel.ts");
  /* 보내는 자리는 `send()` 하나다 — 늘어나면 여기서 막는다. */
  const sends = src.match(/fbq\('track'/g) ?? [];
  assert.equal(sends.length, 1, `fbq('track') 호출이 ${sends.length}곳이다 — 보내는 자리는 하나여야 전수로 지킬 수 있다`);
  for (const banned of ["storyId", "childName", "email", "phone", "title", "stage,"]) {
    assert.ok(!new RegExp(`${banned}[^\\n]{0,40}(value|params|fbq)`).test(src), `메타 인자에 ${banned} 가 섞일 수 있다`);
  }
  /* Purchase 가 싣는 것은 금액과 통화뿐이다. */
  const purchase = src.slice(src.indexOf("trackMetaPurchase"));
  assert.match(purchase, /value: amountKrw, currency: 'KRW'/, "Purchase 가 금액·통화 외의 것을 싣거나 안 싣는다");
});

test("🔴 [스위치] 하나가 픽셀·문구·링크·시행일을 **함께** 가른다 — 기본은 꺼짐", () => {
  /* 🔴 [편집장 2026-10-16] 기본이 **꺼짐**이다. `childPhotoFlag`(기본 켜짐)와 반대인 이유:
     처리방침 제13조가 「변경 7일 전 공지」를 약속하므로, 머지 즉시 Vercel 자동 배포로
     **공지 없이 시행**되면 그 약속을 어긴다. 명시해야 켜진다. */
  const flag = codeOf("lib/metaPixelFlag.ts");
  assert.match(flag, /VITE_META_PIXEL/, "끄는 문이 없다");
  assert.match(flag, /=== "on"/, "기본이 켜짐이다 — 공지 없이 시행된다(기본은 꺼짐이어야 한다)");
  assert.match(flag, /META_PIXEL_EFFECTIVE_DATE = "\d{4}-\d{2}-\d{2}"/, "시행일이 없다 — 예고 문구가 쓸 값이 없다");

  /* 🔴 **넷이 같은 스위치여야 한다.** 하나라도 빠지면 「안 쓰는데 쓴다고 적힌」 창이나
     그 반대 창이 생긴다 — 그 창이 바로 이번에 고친 결함이다. */
  for (const [rel, what] of [
    ["lib/metaPixel.ts", "픽셀 발사"],
    ["pages/QuestHome.tsx", "라이브 랜딩 신뢰 문구"],
    ["pages/HomePage.tsx", "/classic 신뢰 문구"],
    ["components/Footer.tsx", "푸터 고지 링크"],
    ["pages/PrivacyPolicy.tsx", "처리방침 행태정보 절"],
  ] as const) {
    assert.match(codeOf(rel), /isMetaPixelEnabled\(\)/, `${what}(${rel})가 스위치를 안 본다`);
  }

  /* 꺼진 동안 보여야 할 것: 옛 문구(참이다) + 개정 예고. */
  const pp = codeOf("pages/PrivacyPolicy.tsx");
  assert.match(pp, /개정 예고/, "처리방침에 개정 예고가 없다 — 「7일 전 공지」 약속을 지킬 자리가 없다");
  assert.match(pp, /META_PIXEL_EFFECTIVE_DATE/, "예고가 시행일을 말하지 않는다");
});
