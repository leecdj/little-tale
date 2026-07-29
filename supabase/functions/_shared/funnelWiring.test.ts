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

test("[F4] bumpFunnel은 stage 하나만 받는다 — PII 전달 경로 차단", () => {
  const code = codeOnly(read("_shared/funnelCounter.ts"));
  assert.ok(
    /export function bumpFunnel\(stage: string\): void/.test(code),
    "시그니처가 (stage: string) => void가 아니다 — 파라미터를 늘리면 PII 유입 경로가 열린다",
  );
  assert.ok(/\^\[a-z0-9_\]\{1,40\}\$/.test(code), "stage 키 상한 검증(^[a-z0-9_]{1,40}$)이 사라졌다");
});

test("[F4] 엣지 RPC 이름과 마이그레이션 정의가 일치한다", () => {
  const edge = codeOnly(read("_shared/funnelCounter.ts"));
  const mig = readFileSync(
    join(fnRoot, "..", "migrations", "20260730000000_create_funnel_events.sql"),
    "utf8",
  );
  assert.ok(/rpc\("increment_funnel_stage"/.test(edge), "엣지가 increment_funnel_stage를 호출하지 않는다");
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

test("[F4] 호출부는 개인 식별 인자를 넘기지 않는다 — 단계명 리터럴만 허용", () => {
  for (const rel of HOOKED) {
    const code = codeOnly(read(rel));
    for (const m of code.matchAll(/bumpFunnel\(([^)]*)\)/g)) {
      const arg = m[1].trim();
      assert.ok(
        /^["'`][a-z0-9_$@{}. ]+["'`]$/i.test(arg) || /^`chat_q\$\{currentQuestionNumber\}`$/.test(arg),
        `${rel}: bumpFunnel 인자가 리터럴이 아니다(${arg}) — 동적 식별자 유입 금지`,
      );
    }
  }
});
