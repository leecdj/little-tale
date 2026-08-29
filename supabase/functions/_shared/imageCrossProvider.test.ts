/**
 * imageCrossProvider.test.ts — 3단(교차 제공자) 폴백.
 *
 * ## 왜 이 테스트가 있어야 하나
 * 폴백은 **정의상 평소에 안 도는 코드**다. 그래서 틀려도 아무도 모르다가 장애 한가운데서
 * 드러난다 — 이 저장소는 그걸 이미 겪었다(2026-08-30 이전 `imageModels.ts`의 PRIMARY와
 * FALLBACK이 **같은 값**이라 폴백 배관의 실효가 0이었다. 배포도, 로그도, 리뷰도 못 잡았다).
 * 그 재발을 막는 유일한 방법은 **평소에 태워 보는 것**이다.
 *
 * 그래서 `imageCrossProvider.ts`는 `fetch`를 주입받는다. 전역 `fetch`에 하드바인딩된
 * `fetchWithTimeout.ts`를 안 쓴 이유가 이것이다.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CROSS_PROVIDER_IMAGE_MODEL,
  crossProviderAvailable,
  crossProviderSizeFor,
  generateImageCrossProvider,
} from "./imageCrossProvider.ts";
import { isSafetyBlockedError } from "./geminiSafety.ts";

const OK_BODY = { data: [{ b64_json: "aGVsbG8=" }] };

function stubFetch(
  status: number,
  body: unknown,
  seen: { url?: string; init?: RequestInit } = {},
): typeof fetch {
  return (async (url: RequestInfo | URL, init?: RequestInit) => {
    seen.url = String(url);
    seen.init = init;
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
}

test("[교차폴백] 참조 없으면 generations로, data URL을 돌려준다", async () => {
  const seen: { url?: string; init?: RequestInit } = {};
  const out = await generateImageCrossProvider({
    prompt: "a red dot",
    size: "1024x1536",
    apiKey: "sk-test",
    fetchImpl: stubFetch(200, OK_BODY, seen),
  });
  assert.equal(out, "data:image/png;base64,aGVsbG8=");
  assert.equal(seen.url, "https://api.openai.com/v1/images/generations");
  const body = JSON.parse(String(seen.init?.body));
  assert.equal(body.model, CROSS_PROVIDER_IMAGE_MODEL);
  assert.equal(body.size, "1024x1536");
});

test("[교차폴백] 참조가 있으면 edits로 가고 참조 순서가 보존된다", async () => {
  // 순서가 계약이다 — `generate-images`의 baseParts는 [주인공, helper?, helpee?]로 고정돼 있고
  // 그 순서가 곧 `image[]` 순서다. 뒤집히면 조연이 주인공 자리에 앉는다.
  const seen: { url?: string; init?: RequestInit } = {};
  await generateImageCrossProvider({
    prompt: "scene",
    size: "1024x1024",
    apiKey: "sk-test",
    references: [
      { mimeType: "image/png", data: "aGVybw==" },
      { mimeType: "image/webp", data: "aGVscA==" },
    ],
    fetchImpl: stubFetch(200, OK_BODY, seen),
  });
  assert.equal(seen.url, "https://api.openai.com/v1/images/edits");
  const fd = seen.init?.body as FormData;
  assert.ok(fd instanceof FormData, "멀티파트가 아니다");
  const files = fd.getAll("image[]") as File[];
  assert.equal(files.length, 2);
  assert.equal(files[0].name, "ref0.png");
  assert.equal(files[1].name, "ref1.webp");
  assert.equal(await files[0].text(), "hero");
  assert.equal(fd.get("model"), CROSS_PROVIDER_IMAGE_MODEL);
});

test("[교차폴백] 모더레이션 거절은 장애가 아니라 **안전 차단**으로 태깅된다", async () => {
  // 태그가 없으면 위쪽 규율(재시도 금지 클래스)이 안 걸리고, 장애 로그에 섞여
  // 원인이 «제공사 장애»로 오독된다.
  await assert.rejects(
    () =>
      generateImageCrossProvider({
        prompt: "x",
        size: "1024x1024",
        apiKey: "sk-test",
        fetchImpl: stubFetch(400, {
          error: { code: "moderation_blocked", message: "blocked by our safety system" },
        }),
      }),
    (err: unknown) => {
      assert.ok(isSafetyBlockedError(err), "안전 차단으로 태깅되지 않았다");
      return true;
    },
  );
});

test("[교차폴백] 일반 실패(429·5xx)는 안전 차단으로 오분류되지 않는다", async () => {
  await assert.rejects(
    () =>
      generateImageCrossProvider({
        prompt: "x",
        size: "1024x1024",
        apiKey: "sk-test",
        fetchImpl: stubFetch(429, { error: { message: "rate limit" } }),
      }),
    (err: unknown) => {
      assert.ok(!isSafetyBlockedError(err), "429를 안전 차단으로 잘못 태깅했다");
      assert.match(String(err), /429/);
      return true;
    },
  );
});

test("[교차폴백] 200인데 이미지가 없으면 실패한다 (조용한 빈 그림 금지)", async () => {
  await assert.rejects(() =>
    generateImageCrossProvider({
      prompt: "x",
      size: "1024x1024",
      apiKey: "sk-test",
      fetchImpl: stubFetch(200, { data: [{}] }),
    }),
  );
});

test("[교차폴백] 키가 없으면 3단을 끄고 2단까지만 돈다", () => {
  assert.equal(crossProviderAvailable(undefined), false);
  assert.equal(crossProviderAvailable(""), false);
  assert.equal(crossProviderAvailable("   "), false);
  assert.equal(crossProviderAvailable("sk-live"), true);
});

test("[교차폴백] 화면비 매핑 — 3:4는 이 API에 없어 세로 규격으로 내린다", () => {
  assert.equal(crossProviderSizeFor("1:1"), "1024x1024");
  assert.equal(crossProviderSizeFor("3:4"), "1024x1536");
});

/**
 * ── 배선 가드 ────────────────────────────────────────────────────────────────
 * 위 단위 테스트는 어댑터가 맞게 동작함만 보인다. **호출부가 실제로 이 단을 태우는지**,
 * 그리고 **안전 차단에는 안 태우는지**는 별개 사실이고, 그게 틀리면 어댑터가 아무리
 * 옳아도 폴백은 다시 «배관만 있고 실효 0»이 된다.
 * Edge 함수는 Deno 임포트라 node에서 실행할 수 없어 소스로 확인한다(저장소 관례 —
 * `safetyBlockNoRetry.test.ts`와 같은 방식).
 */
// ⚠️ **정의 위치가 아니라 호출 위치**를 본다. `generate-images`는 3단을 클로저로 뽑아
//    catch 블록보다 위에 정의하므로, `generateImageCrossProvider(`의 첫 등장으로 재면
//    "가드보다 앞선다"는 거짓 실패가 난다(초안이 실제로 그렇게 틀렸다).
const INVOKE = /await (callCrossProviderImageAPI\(\)|generateImageCrossProvider\(\{)/;

for (const fn of ["generate-images", "generate-character-images"]) {
  test(`[배선] ${fn}이 3단을 태우고, 안전 차단에는 안 태운다`, () => {
    const src = readFileSync(new URL(`../${fn}/index.ts`, import.meta.url), "utf8");
    assert.ok(
      src.includes("generateImageCrossProvider("),
      `${fn}이 교차 제공자를 호출하지 않는다 — 3단이 배선되지 않았다`,
    );
    const catchStart = src.indexOf("catch (fallbackError)");
    const guard = src.indexOf(
      "isSafetyBlockedError(fallbackError) || !crossProviderAvailable(",
      catchStart,
    );
    assert.ok(catchStart > 0, `${fn}에 2단 실패 catch가 없다`);
    assert.ok(guard > 0, `${fn}에 «안전 차단·키 없음이면 3단 금지» 가드가 없다`);
    // 가드 이전(2단 실패 직후)에는 3단 호출이 없어야 한다.
    assert.ok(
      !INVOKE.test(src.slice(catchStart, guard)),
      `${fn}에서 가드보다 먼저 3단을 부른다 — 안전 차단이 다른 제공사로 새어 나간다`,
    );
    // 가드 이후에는 실제로 있어야 한다(가드만 있고 3단이 없으면 배선이 죽은 것).
    assert.ok(
      INVOKE.test(src.slice(guard)),
      `${fn}에서 가드는 있는데 3단 호출이 없다 — 폴백이 배관만 남았다`,
    );
    assert.ok(
      src.includes('Deno.env.get("OPENAI_API_KEY")'),
      `${fn}이 다른 지갑의 키를 읽지 않는다 — 같은 지갑이면 3단의 존재 이유가 없다`,
    );
  });
}
