/**
 * funnelStagePairing.test.ts — 클라 단계 목록 ↔ 서버 화이트리스트가 **한 쌍**임을 고정한다.
 *
 * ## 왜 필요한가 (실제 사고)
 * `clientFunnelStages.ts`에 이렇게 적혀 있다:
 *
 *   > [동기화 2026-08-01] 아래는 클라(`src/lib/funnelClient.ts`)가 이미 쏘고 있었는데 이 목록에
 *   > 없어서 **전부 400 "unknown stage"로 거부**되던 단계들이다. `trackFunnel`이 실패를
 *   > 삼키므로 계측이 있는 줄 알고 0건이 쌓였다.
 *
 * 즉 **이미 한 번 난 사고**다. 그리고 지금까지 이걸 막는 것은 두 파일의 주석("한 쌍이다 —
 * 한쪽만 고치지 말 것")뿐이었다. 주석은 게이트가 아니다.
 *
 * 이 사고의 특징은 **조용하다**는 것이다:
 * - `trackFunnel`은 계약상 실패를 삼킨다(본 흐름 불가침) → 콘솔에도 안 뜬다
 * - typecheck는 못 잡는다 → 클라 union과 서버 배열은 서로 모르는 별개 리터럴이다
 * - 화면도 멀쩡하다 → 몇 주 뒤 계기판을 보고서야 "왜 0이지"가 된다
 *
 * 그래서 소스 대조로 고정한다.
 *
 * ## 이 가드가 잡지 못하는 것
 * 스테이지를 양쪽에 **똑같이 잘못** 적은 경우(오타를 두 곳에 복사). 그건 계기판 쿼리
 * (`docs/DASHBOARD.md`)와의 대조 몫이다. 여기선 **짝이 어긋나는 것**만 확정적으로 잡는다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

const clientSrc = readFileSync(join(repo, "src/lib/funnelClient.ts"), "utf8");
const serverSrc = readFileSync(join(repo, "supabase/functions/_shared/clientFunnelStages.ts"), "utf8");

/** 주석 먼저 제거 — 주석에 인용된 단계 이름이 "선언"으로 세어지면 가드가 조용히 무효가 된다 */
const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/[^\n]*/g, " ");

/** 클라: `export type ClientFunnelStage = | 'a' | 'b' …` 의 작은따옴표 리터럴 */
function clientStages(): string[] {
  const body = stripComments(clientSrc);
  const m = body.match(/export type ClientFunnelStage\s*=([\s\S]*?);/);
  assert.ok(m, "ClientFunnelStage 유니온을 못 찾았다 — 선언 형태가 바뀌었나?");
  return [...m[1].matchAll(/'([a-z0-9_]+)'/g)].map((x) => x[1]);
}

/** 서버: `export const CLIENT_FUNNEL_STAGES = [ "a", "b", … ]` 의 큰따옴표 리터럴 */
function serverStages(): string[] {
  const body = stripComments(serverSrc);
  const m = body.match(/export const CLIENT_FUNNEL_STAGES\s*=\s*\[([\s\S]*?)\]/);
  assert.ok(m, "CLIENT_FUNNEL_STAGES 배열을 못 찾았다 — 선언 형태가 바뀌었나?");
  return [...m[1].matchAll(/"([a-z0-9_]+)"/g)].map((x) => x[1]);
}

test("파싱이 실제로 단계를 읽어온다 — 정규식이 빗나가면 이 가드가 통째로 무력해진다", () => {
  assert.ok(clientStages().length >= 10, `클라에서 ${clientStages().length}개만 읽었다`);
  assert.ok(serverStages().length >= 10, `서버에서 ${serverStages().length}개만 읽었다`);
});

test("클라가 쏘는 모든 단계를 서버가 받는다 — 아니면 400으로 조용히 버려진다", () => {
  const server = new Set(serverStages());
  const orphan = clientStages().filter((s) => !server.has(s));
  assert.deepEqual(
    orphan,
    [],
    `클라만 아는 단계 ${orphan.join(", ")} — track-funnel이 400 "unknown stage"로 버린다.\n` +
      `  → supabase/functions/_shared/clientFunnelStages.ts에 추가하고 **track-funnel을 배포**한다.\n` +
      `  ⚠️ trackFunnel은 실패를 삼키므로 화면·콘솔 어디에도 안 보인다. 계기판에 0건만 쌓인다.`,
  );
});

test("서버가 여는 단계는 클라 타입에도 있다 — 은퇴 아닌 죽은 구멍을 남기지 않는다", () => {
  // ⚠️ 은퇴한 이벤트(예: PDF 제거)는 **클라에 남겨 두는 것이 계약**이다(과거 구간 조회).
  //    그래서 이 방향은 "서버에만 있는 것"을 잡는다 — 열어 놓고 아무도 안 쏘는 구멍.
  const client = new Set(clientStages());
  const unused = serverStages().filter((s) => !client.has(s));
  assert.deepEqual(
    unused,
    [],
    `서버만 아는 단계 ${unused.join(", ")} — 받을 준비만 하고 쏘는 쪽이 없다.\n` +
      `  → 클라에서 쏘거나(권장), 정말 안 쓸 거면 서버 목록에서 뺀다. 남겨 두면 다음 사람이 "이미 있는 줄" 안다.`,
  );
});
