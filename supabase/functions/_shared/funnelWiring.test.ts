/**
 * funnelWiring.test.ts — 서버측 익명 퍼널 카운터(F4) 배선 가드.
 *
 * 왜 소스 문자열 검사인가: Edge 함수 본체는 node 유닛테스트 그물 밖(Deno·esm.sh 임포트)이라
 * securitySurface.test.ts와 같은 방식으로 배선·계약을 지킨다.
 *
 * 지키는 계약 3개:
 * 1. PII 0 — bumpFunnel 시그니처는 stage 하나만 받는다(유저ID·IP·storyId 전달 경로 자체가 없어야 함).
 * 2. 훅 4곳 배선 — story-questions·generate-preview-pages·generate-images·confirm-payment.
 *    (한 곳이라도 빠지면 퍼널 분모/분자가 깨진 채 조용히 배포된다.)
 * 3. RPC 이름 일치 — 엣지 호출명과 마이그레이션 정의명이 어긋나면 카운터가 조용히 0이 된다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const fnRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel: string) => readFileSync(join(fnRoot, rel), "utf8");

function codeOnly(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");
}

const HOOKED = [
  "story-questions/index.ts",
  "generate-preview-pages/index.ts",
  "generate-images/index.ts",
  "confirm-payment/index.ts",
  /**
   * 🔴 [2026-10-06] **웹훅이 이 목록에 없어서 F4 PII 가드를 한 번도 받지 않았다**(검수 지적).
   * `toss-webhook`은 결제창 복귀가 끊긴 결제를 건져 오는 자리이고 `payment_confirmed`를
   * 직접 센다 — 가드 밖에 둘 이유가 없었다. 출처 축을 새로 싣는 파일이기도 하다.
   */
  "toss-webhook/index.ts",
];

test("[F4] 퍼널 훅 4곳이 전부 배선돼 있다 (import + 호출)", () => {
  for (const rel of HOOKED) {
    const code = codeOnly(read(rel));
    assert.ok(
      /import\s*\{\s*bumpFunnel\s*\}\s*from\s*"\.\.\/_shared\/funnelCounter\.ts"/.test(code),
      `${rel}: funnelCounter import가 없다`,
    );
    assert.ok(/bumpFunnel\(/.test(code), `${rel}: bumpFunnel 호출이 없다`);
  }
});

/**
 * [F4 개정 2026-08-04] 옛 계약은 "인자가 stage 하나뿐"이었다. 차원화로 두 번째 인자가
 * 생겼으므로 계약을 **인자 개수**가 아니라 **무엇이 들어갈 수 있는가**로 다시 쓴다.
 *
 * 원래 이 가드가 막으려던 것은 파라미터의 수가 아니라 **PII 유입 경로**다.
 * 그래서 두 번째 인자의 타입(`FunnelDims`)이 허용 키만 갖는지를 직접 본다 —
 * 여기에 `storyId`·`userId`가 추가되는 순간 처리방침의 존립 근거가 무너진다.
 */
test("[F4] bumpFunnel의 두 번째 인자는 집계 축뿐이다 — PII 전달 경로 차단", () => {
  const code = codeOnly(read("_shared/funnelCounter.ts"));
  assert.ok(
    /export function bumpFunnel\(stage: string, dims\?: FunnelDims\): void/.test(code),
    "시그니처가 (stage, dims?: FunnelDims) => void가 아니다 — 임의 객체를 받으면 PII 경로가 열린다",
  );

  // FunnelDims 인터페이스 본문의 키를 뽑아 허용 목록과 대조한다.
  const decl = code.slice(code.indexOf("export interface FunnelDims"));
  const body = decl.slice(decl.indexOf("{"), decl.indexOf("}"));
  const keys = [...body.matchAll(/^\s*(\w+)\?:/gm)].map((m) => m[1]).sort();
  assert.deepEqual(
    keys,
    ["bookLang", "hour", "market", "source", "variant"],
    "FunnelDims에 집계 축이 아닌 키가 생겼다 — 개인 식별자가 들어오면 PII 0 계약이 깨진다",
  );

  for (const banned of ["storyId", "userId", "email", "ip", "user_id", "story_id"]) {
    assert.ok(!body.includes(banned), `FunnelDims가 ${banned}를 받는다 — PII 0 위반`);
  }
  assert.ok(/\^\[a-z0-9_\]\{1,40\}\$/.test(code), "stage 키 상한 검증(^[a-z0-9_]{1,40}$)이 사라졌다");
});

test("[F4] 엣지 RPC 이름과 마이그레이션 정의가 일치한다", () => {
  const edge = codeOnly(read("_shared/funnelCounter.ts"));
  const mig = readFileSync(
    join(fnRoot, "..", "migrations", "20260730000000_create_funnel_events.sql"),
    "utf8",
  );
  // [차원화 2026-08-04] 엣지는 이제 5차원 RPC를 부른다. 이름이 어긋나면 계측이 조용히 죽으므로
  // **엣지가 부르는 이름**과 **그 이름을 정의한 마이그레이션**을 함께 잠근다.
  const dimMig = readFileSync(
    join(fnRoot, "..", "migrations", "20260804020000_funnel_dimensions.sql"),
    "utf8",
  );
  assert.ok(
    /rpc\("increment_funnel_stage_dim"/.test(edge),
    "엣지가 increment_funnel_stage_dim을 호출하지 않는다",
  );
  assert.ok(
    /CREATE OR REPLACE FUNCTION public\.increment_funnel_stage_dim/.test(dimMig),
    "차원 마이그레이션에 increment_funnel_stage_dim 정의가 없다",
  );
  // 구 1인자 버전은 **남아 있어야 한다** — 마이그레이션과 Edge 배포 사이 시차 동안
  // 라이브 Edge가 옛 시그니처로 부른다. 지우면 그 창 동안 계측이 통째로 죽는다.
  assert.ok(
    /CREATE OR REPLACE FUNCTION public\.increment_funnel_stage\(p_stage TEXT\)/.test(dimMig),
    "구 1인자 호환 버전이 사라졌다 — 배포 시차 동안 계측이 죽는다",
  );
  assert.ok(
    /CREATE OR REPLACE FUNCTION public\.increment_funnel_stage/.test(mig),
    "마이그레이션에 increment_funnel_stage 정의가 없다",
  );
  assert.ok(/ENABLE ROW LEVEL SECURITY/.test(mig), "funnel_events RLS가 꺼져 있다");
  assert.ok(
    /REVOKE ALL ON FUNCTION public\.increment_funnel_stage/.test(mig),
    "클라이언트 롤 실행권 회수가 없다",
  );
});

test("[F4] 호출부는 개인 식별 인자를 넘기지 않는다 — 단계명 리터럴 + 정규화된 집계 축만", () => {
  /**
   * [결제 귀속 2026-10-06] 계약을 **넓히면서 동시에 좁힌다.**
   *
   * 넓히는 쪽: `bumpFunnel("payment_confirmed", { source: paidSource })`처럼 **집계 축 하나**를
   * 식별자로 넘기는 것을 허용한다. 종전 패턴은 「인자 전체가 문자열 리터럴 하나」였고, 그래서
   * 결제 확정에 출처를 실을 길이 아예 없었다 — 그 결과 관리자 「유입경로」 표의 결제 열이
   * **구조적으로 전부 `direct`** 였다. 이 가드가 막으려던 것은 **PII 유입**이지 인자 개수가
   * 아니다(위 F4 개정 주석이 이미 그렇게 적어 뒀다).
   *
   * 좁히는 쪽 — 허용의 대가로 셋을 **강제**한다:
   *   ① 축 이름은 `FunnelDims`의 허용 키 하나뿐이고, 값은 **단순 식별자**여야 한다
   *      (`row.x`·`a ?? b`·함수호출·템플릿 전부 불허 — 그 자리에 무엇이든 끼울 수 있게 되면
   *       이 가드가 하는 일이 없어진다).
   *   ② 금지 식별자 목록(storyId·userId·email·childName…)은 그대로 적용한다.
   *   ③ 🔴 **축을 넘기는 파일은 `normalizeFunnelSource`를 거쳐야 한다.** 그 함수가 닫힌
   *      허용 목록(`CLIENT_FUNNEL_SOURCES`)으로 접기 때문에 실리는 값이 **채널 라벨일 수밖에
   *      없고**, 그것이 「PII가 들어갈 수 없다」의 실제 근거다. 느슨해진 패턴을 안전하게
   *      만드는 장치를 가드가 직접 확인한다 — 안 그러면 다음 사람이 정규화 없이 같은 모양을
   *      쓰고 이 가드는 통과시킨다.
   */
  const STAGE_ONLY = /^["'`][a-z0-9_$@{}. ]+["'`]$/i;
  const CHAT_Q = /^`chat_q\$\{currentQuestionNumber\}`$/;
  const STAGE_WITH_AXIS =
    /^["'`][a-z0-9_]+["'`],\s*\{\s*(hour|source|variant|market|bookLang):\s*([A-Za-z][A-Za-z0-9]*)\s*\}$/;
  const BANNED = ["storyid", "userid", "email", "user.id", "childname", "token", "paymentkey", "name"];
  const NORMALIZERS = "normalizeFunnelSource|normalizeFunnelMarket|normalizeFunnelVariant|normalizeFunnelHour";

  for (const rel of HOOKED) {
    const code = codeOnly(read(rel));
    for (const m of code.matchAll(/bumpFunnel\(([^)]*)\)/g)) {
      const arg = m[1].trim();
      const axis = STAGE_WITH_AXIS.exec(arg);
      assert.ok(
        STAGE_ONLY.test(arg) || CHAT_Q.test(arg) || axis,
        `${rel}: bumpFunnel 인자가 리터럴·정규화된 축이 아니다(${arg}) — 동적 식별자 유입 금지`,
      );
      // 🔴 소문자로 비교한다 — 검수 지적: 대소문자 구분 비교는 `userEmail`을 통과시킨다.
      const lower = arg.toLowerCase();
      for (const banned of BANNED) {
        assert.ok(!lower.includes(banned), `${rel}: bumpFunnel 인자에 ${banned}가 있다 — PII 0 위반(${arg})`);
      }
      /**
       * 🔴 **축 식별자가 정규화의 산출물임을 선언으로 확인한다**(검수 지적 2026-10-06).
       * 종전 초안은 「파일 어딘가에 정규화 함수 이름이 있는지」만 봤다 — `import` 한 줄만
       * 있어도 통과했고, `{ source: userEmail }`이 그대로 지나갔다. 그 가드는 하는 일이 없다.
       * 이제 그 **식별자 자체**가 `const <id> = normalizeFunnel…(`로 선언됐는지 본다.
       */
      if (axis) {
        const ident = axis[2];
        const declared = new RegExp(`const\\s+${ident}\\s*=\\s*(${NORMALIZERS})\\(`);
        assert.ok(
          declared.test(code),
          `${rel}: bumpFunnel 축 값 \`${ident}\`가 정규화 산출물이 아니다 — ` +
          `\`const ${ident} = normalizeFunnelSource(...)\` 형태로 선언해야 한다(허용 목록 밖 값·PII 차단)`,
        );
      }
    }
  }
});
