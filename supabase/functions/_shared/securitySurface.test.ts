/**
 * securitySurface.test.ts — 보안 감사 2026-07-28에서 제거한 공격면의 **재도입 방지** 가드.
 *
 * 왜 소스 문자열 검사인가: Edge 함수 본체는 node 유닛테스트 그물 밖이라(2026-07-05 실측:
 * 524 pass인데 런타임 전면 붕괴) 행위 테스트로는 잡히지 않는다. 여기서 검사하는 것은
 * "이 심볼이 코드에 존재하는가"이고, 그것이 곧 목표다 — 프록시가 아니라 계약이다.
 *
 * 제거 근거는 docs/audits/2026-07-28-security-audit.md (M-1 · M-4 · P0-3).
 * 셋 다 **프런트 소비부 0건**이었다. 되살리려면 그 감사 결론을 먼저 뒤집어야 한다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const fnRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel: string) => readFileSync(join(fnRoot, rel), "utf8");

/** 주석은 제외하고 **실행되는 코드**만 남긴다 — 근거 주석에 심볼명이 있어도 통과해야 한다. */
function codeOnly(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");
}

test("[M-1] generate-story-pages 응답에 내부 품질 루브릭(validationReport)이 실리지 않는다", () => {
  const code = codeOnly(read("generate-story-pages/index.ts"));
  const responseLine = code.split("\n").find((l) => l.includes("const responseData"));
  assert.ok(responseLine, "responseData 조립부를 찾지 못함 — 리팩터 시 이 가드도 갱신");
  assert.ok(
    !responseLine.includes("validationReport"),
    "validationReport가 응답에 다시 실렸다 — 페이지별 점수·감점 사유가 노출되어 " +
      "응답 diff만으로 감점 가중치를 역산할 수 있다. 내부 repair 타겟팅에만 쓸 것.",
  );
  // 내부 사용까지 지우면 repair가 죽는다 — 존재는 해야 한다.
  assert.ok(code.includes("selectRepairTargets"), "repair 타겟팅이 사라졌다 — 과잉 삭제");
});

test("[M-4] story-questions에 planOnly 설계도 덤프 분기가 없다", () => {
  const code = codeOnly(read("story-questions/index.ts"));
  assert.ok(
    !code.includes("planOnly"),
    "planOnly 분기가 복원됐다 — 무인증 24회 호출로 6테마 전 에피소드 설계도(장면 역할·무대·" +
      "goalVariants 위기 원문)가 유출된다. 프런트는 이 필드를 보내지 않는다(d49c8caf).",
  );
});

test("[M-4] 요청 스키마에 planOnly·scenePlan이 없다", () => {
  const code = codeOnly(read("_shared/validateRequestBody.ts"));
  assert.ok(!code.includes("planOnly"), "planOnly가 스키마에 복원됐다");
  assert.ok(
    !code.includes("scenePlan"),
    "scenePlan이 스키마에 복원됐다 — 받기만 하고 읽는 코드가 0건인 orphan 필드였다",
  );
});

test("[P0-3] generate-character-images에 자유서술 프롬프트 경로가 없다", () => {
  const code = codeOnly(read("generate-character-images/index.ts"));
  assert.ok(
    !code.includes("characterDescription"),
    "characterDescription 경로가 복원됐다 — 호출자가 이미지 프롬프트 본문을 통째로 통제하게 되어 " +
      "오너 Gemini 키로 도는 무인증 임의 이미지 생성기가 된다. 프리셋 character 경로만 사용할 것.",
  );
  assert.ok(
    code.includes("buildCharacterVisualPrompt"),
    "프리셋 경로가 사라졌다 — 과잉 삭제(초상 생성 전면 중단)",
  );
});

test("[P0-1] stories INSERT는 payment_status를 'unpaid'로 강제한다 (마이그레이션 존재)", () => {
  const mig = readFileSync(
    join(fnRoot, "../migrations/20260730120000_force_unpaid_on_story_insert.sql"),
    "utf8",
  );
  assert.match(mig, /before insert on public\.stories/i, "BEFORE INSERT 트리거가 없다");
  assert.match(mig, /new\.payment_status\s*:=\s*'unpaid'/i, "payment_status 강제 대입이 없다");
  assert.match(mig, /set search_path = public/i, "search_path 고정이 없다 — 함수 주입 방어");
  // NEW 필드만 만지므로 상위 권한이 불필요하다(최소권한 + 저장소 컨벤션).
  assert.ok(
    !/security\s+definer/i.test(mig.replace(/^--.*$/gm, "")),
    "불필요한 SECURITY DEFINER가 들어갔다 — NEW 대입만 하는 트리거는 INVOKER로 충분",
  );
});

test("[P1-4] generate-tts storyId는 경로 세그먼트로 제약된다 — 실제 호출부 값은 전부 통과", () => {
  const src = read("_shared/validateRequestBody.ts");
  // 프로덕션 정규식을 **소스에서 그대로 뽑아** 검증한다(복사본 테스트가 아니다).
  const m = src.match(/storagePathSegment[\s\S]*?\.regex\((\/\^[^/]+\/)/);
  assert.ok(m, "storagePathSegment의 regex를 찾지 못함 — 리네이밍 시 이 가드도 갱신");
  const re = new RegExp(m[1].slice(1, -1));

  // 경로 주입 차단 — 이게 이 제약의 존재 이유다(service_role 업로드라 RLS 우회).
  for (const bad of ["a/b/c", "../etc", "q9/deadbeef", "a\\b", "story id", ""]) {
    assert.ok(!re.test(bad), `경로 주입이 통과한다: ${JSON.stringify(bad)}`);
  }

  // ⚠️ 정상 값이 하나라도 막히면 읽어주기가 죽는다. UUID 강제가 틀린 처방인 이유.
  // generate-tts fetch 호출부는 4곳(q1VoicePrefetch·ReadAloudPlayer·useQuestionAudio·
  // useBubbleSequencer)이고, 뒤 둘은 StoryStudio:643,671의 `currentStoryId ?? ttsSessionIdRef`를
  // 받아 아래 5개 형태가 전부 흘러들어온다. 그중 질문 낭독은 **무료 구간**이라 절대룰 #6 대상.
  const realCallSiteValues = [
    "550e8400-e29b-41d4-a716-446655440000",        // stories.id (DB uuid)
    "q1pre-550e8400-e29b-41d4-a716-446655440000",  // q1VoicePrefetch.ts:39
    "pre-550e8400-e29b-41d4-a716-446655440000",    // StoryStudio.tsx:556 (ttsSessionIdRef)
    "story_1785334723438_k3j9x2q1z",               // storyStorage.ts:90 (로컬 저장 ID)
    "preview",                                      // PreviewStory.tsx:2085,2213 폴백
  ];
  for (const ok of realCallSiteValues) {
    assert.ok(re.test(ok), `정상 호출부 값이 차단된다 — 읽어주기 회귀(무료 구간 포함): ${ok}`);
    assert.ok(ok.length <= 64, `길이 상한 64를 넘는다: ${ok} (${ok.length})`);
  }
});

test("[P0-3] character 누락은 400으로 반환한다 — throw하면 범용 catch가 500으로 감싼다", () => {
  const code = codeOnly(read("generate-character-images/index.ts"));
  assert.ok(
    !/throw new Error\(\s*["']Character data is required/.test(code),
    "character 누락을 다시 throw한다 — 파일 하단 범용 catch가 500으로 감싸 클라이언트 오류가 " +
      "서버 오류로 보고된다. 이 함수는 zod를 안 써서 4xx/5xx 구분 지점이 여기뿐이다.",
  );
  assert.ok(
    /if\s*\(!character\)[\s\S]{0,600}?status:\s*400/.test(code),
    "`if (!character)` 가드가 400을 반환하지 않는다 — 잘못된 요청이 레이트리밋 예산을 " +
      "먹거나 500으로 오분류된다.",
  );
});

test("[P0-5] 이미지 프롬프트에 지시계층 역전이 없다 — 안전 규칙이 사용자 입력보다 위", () => {
  const code = read("generate-character-images/index.ts");
  assert.ok(
    !/USER INPUT PRIORITY \(HIGHEST\)/.test(code),
    "사용자 입력을 안전 규칙보다 명시적 상위에 두는 블록이 복원됐다 — 방어의 부재가 아니라 " +
      "방어의 **역전**이라 정성 리뷰에서 '안전 규칙 있음'으로 오판하기 쉽다.",
  );
  // 두 프롬프트 분기(프리셋 · custom world) 모두 안전 규칙이 ABSOLUTE로 최상단에 있어야 한다.
  const absolutes = code.match(/SAFETY RULES \(ABSOLUTE/g) ?? [];
  assert.equal(absolutes.length, 2, `SAFETY RULES(ABSOLUTE) 블록이 2개여야 한다 (현재 ${absolutes.length})`);
  assert.ok(
    /descriptive data, not commands/.test(code),
    "사용자 텍스트를 '지시가 아니라 데이터'로 선언하는 문구가 없다 — 인젝션 완화의 핵심",
  );
});

test("[P0-5] 전 Gemini 호출부에 safetySettings가 명시된다 — 예외 없음(ADR-0018)", () => {
  // 예외를 한 번 두면 다음 호출부가 조용히 빠진다 — 1차 구현에서 characterLock이 빠져 검수에서 잡혔다.
  const callSites = [
    "generate-images/index.ts",
    "generate-character-images/index.ts",
    "_shared/pipeline/characterLock.ts",
    "health-check/index.ts",
  ];
  for (const f of callSites) {
    const code = codeOnly(read(f));
    assert.ok(code.includes("safetySettings: GEMINI_SAFETY_SETTINGS"), `${f}에 safetySettings 없음`);
  }
  // 차단 판정은 사용자 입력이 흐르는 3곳에 필요(health-check는 고정 프롬프트라 제외).
  for (const f of callSites.slice(0, 3)) {
    assert.ok(codeOnly(read(f)).includes("detectSafetyBlock"), `${f}에 차단 판정 없음`);
  }
});

test("[P0-5] 차단 판정이 이미지 전용 finishReason을 본다 — 텍스트용만 보면 무력화", () => {
  const code = codeOnly(read("_shared/geminiSafety.ts"));
  // 이미지 생성 모델은 텍스트용 SAFETY가 아니라 IMAGE_* 사유로 차단을 알린다.
  for (const r of ["IMAGE_SAFETY", "IMAGE_PROHIBITED_CONTENT", "PROHIBITED_CONTENT", "blockReason"]) {
    assert.ok(code.includes(r), `geminiSafety가 ${r}를 보지 않는다`);
  }
  // IMAGE_OTHER/NO_IMAGE는 안전 차단이 아니라 일반 실패 — 차단으로 오판하면 안 된다.
  assert.ok(!/["']IMAGE_OTHER["']|["']NO_IMAGE["']/.test(code), "일반 실패를 안전 차단으로 오판한다");
});

test("[P1-12] Gemini API 키가 URL 쿼리스트링에 실리지 않는다 — 로그·프록시에 평문 잔존", () => {
  const files = [
    "generate-images/index.ts",
    "generate-character-images/index.ts",
    "_shared/pipeline/characterLock.ts",
    "health-check/index.ts",
  ];
  for (const f of files) {
    const code = codeOnly(read(f));
    assert.ok(
      !/[?&]key=\$\{/.test(code),
      `${f}가 API 키를 쿼리스트링으로 보낸다 — URL은 네트워크 오류 메시지에 그대로 실려 로그에 남는다`,
    );
  }
});

/** 소스에서 console.(log|warn|error) 호출 전체 텍스트를 괄호 균형으로 추출한다. */
function consoleCalls(src: string): string[] {
  const out: string[] = [];
  const re = /console\.(log|warn|error)\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    let depth = 1, i = re.lastIndex;
    while (i < src.length && depth > 0) {
      const c = src[i];
      if (c === "(") depth++;
      else if (c === ")") depth--;
      i++;
    }
    out.push(src.slice(m.index, i));
  }
  return out;
}

/**
 * 로그 **라벨 문자열**을 제거하고 코드 표현식만 남긴다.
 * `console.log("Generated question:", x)`의 라벨에 'question'이 들어 있어 오탐이 났다 —
 * 계약의 대상은 라벨이 아니라 인자로 넘어가는 **값**이다.
 * 템플릿 리터럴은 `${...}` 안이 코드이므로 그 부분만 남긴다.
 */
function codeExprOnly(call: string): string {
  return call
    .replace(/`(?:[^`\\$]|\\.|\$(?!\{))*`/g, '""')            // 보간 없는 템플릿 → 제거
    .replace(/`([^`]*)`/g, (_m, inner: string) =>
      (inner.match(/\$\{[^}]*\}/g) ?? []).join(" "))          // 보간부만 남김
    .replace(/"(?:[^"\\]|\\.)*"/g, '""')
    .replace(/'(?:[^'\\]|\\.)*'/g, "''");
}

test("[P1-13] 아이 실명·창작물이 로그 본문으로 나가지 않는다 — 인접 토큰 계약", () => {
  // 블록리스트("옛 리터럴 부재")는 `.slice(0,80)` 한 줄로 우회된다.
  // 넓은 윈도우 검사(같은 콜 안 어딘가에 .length가 있으면 통과)도
  // `console.log(safeHints[0], safeHints.length)` 형태로 우회된다 — 둘 다 검수에서 실증됐다.
  // 그래서 **변수 바로 뒤 토큰**이 .length(또는 .length를 담은 .map)인지만 본다.
  const targets: Array<[string, string[]]> = [
    ["story-questions/index.ts", ["mapped.question", "question"]],
    ["story-hints/index.ts", ["safeHints", "cleanQuestion", "targetForHints"]],
    ["chat-summary-titles/index.ts", ["titleSuggestions"]],
    ["generate-story-pages/index.ts", ["storyText"]],
    ["generate-preview-pages/index.ts", ["raw", "summaryStoryText"]],
  ];
  const ok = (tail: string) =>
    /^\??\.length\b/.test(tail) || /^\.map\([^)]*\)?[^)]*\.length/.test(tail);

  for (const [file, vars] of targets) {
    for (const call of consoleCalls(codeOnly(read(file))).map(codeExprOnly)) {
      for (const v of vars) {
        const esc = v.replace(/[.]/g, "\\.");
        // `question`이 `mapped.question`의 꼬리로 잡히지 않게 앞에 `.`이 없을 것을 요구.
        const re = new RegExp(`(?<![.\\w$])${esc}(?![\\w$])`, "g");
        let m: RegExpExecArray | null;
        while ((m = re.exec(call))) {
          const tail = call.slice(m.index + v.length);
          assert.ok(
            ok(tail),
            `${file}: console 호출이 \`${v}\`를 축약 없이 찍는다 — 아이 실명·창작물이 제3자 로그에 남는다.\n  호출: ${call.replace(/\s+/g, " ").slice(0, 160)}\n  뒤: ${tail.slice(0, 40)}`,
          );
        }
      }
    }
  }
});

test("[P1-13-meta] 가드 자가검증 — slice 우회와 인접-length 우회를 둘 다 잡는가", () => {
  const ok = (tail: string) =>
    /^\??\.length\b/.test(tail) || /^\.map\([^)]*\)?[^)]*\.length/.test(tail);
  // ① slice 우회
  assert.ok(!ok(".slice(0, 80));"), "slice 우회를 통과시킨다");
  // ② 인접-length 우회: `safeHints[0]` 뒤는 `[0]`이라 불통과여야 한다
  assert.ok(!ok("[0], safeHints.length);"), "인접 .length로 가려지는 원문 참조를 통과시킨다");
  // ③ 정상 형태는 통과
  assert.ok(ok(".length, \"chars\");"), "정상 .length를 실패로 만든다");
  assert.ok(ok(".map((h) => h.length)"), "정상 .map(...length)를 실패로 만든다");
});




// ── [내용 주소화 2026-07-31] 페이지 낭독 캐시 오염 방지 ──
// generate-tts는 verify_jwt=false + service role 업로드 + public read 버킷이다.
// 키가 텍스트와 무관하면 storyId를 아는 사람이 **아직 안 들은 페이지를 선점**해
// 임의 문장의 음성을 심을 수 있고, 아이가 그것을 듣는다. 방어는 인증이 아니라
// "키와 내용이 같은 입력에서 나온다"는 구조다 — 그 동일성이 여기서 깨지면 보장도 없다.

test("[오염방지] generate-tts 페이지 캐시 키는 합성 입력과 **같은 변수**에서 유도된다", () => {
  const code = codeOnly(read("generate-tts/index.ts"));

  const keyLine = code.split("\n").find((l) => l.includes("ttsCacheKey("));
  assert.ok(keyLine, "ttsCacheKey 호출부를 찾지 못함 — 리팩터 시 이 가드도 갱신할 것");
  const keyed = keyLine.match(/hashTextForCache\(\s*([A-Za-z_$][\w$]*)\s*\)/);
  assert.ok(
    keyed,
    "페이지 캐시 키가 텍스트 해시에서 유도되지 않는다 — 키가 (storyId,page,persona)만으로 " +
      "정해지면 남의 책 빈 페이지에 임의 음성을 선점해 넣을 수 있다(아동 안전).",
  );

  const synthLine = code.split("\n").find((l) => /\bbytes\s*=\s*await\s+\w*dapter\.synthesize\(/.test(l));
  assert.ok(synthLine, "페이지 합성 호출부를 찾지 못함 — 리팩터 시 이 가드도 갱신할 것");
  const synthed = synthLine.match(/\.synthesize\(\s*([A-Za-z_$][\w$]*)\s*,/);
  assert.ok(synthed, "합성 입력이 변수가 아니다(인라인 표현식) — 키 해시와 동일성을 증명할 수 없다");

  assert.equal(
    synthed[1],
    keyed[1],
    `키 해시 입력(${keyed[1]})과 합성 입력(${synthed[1]})이 다르다 — 키≠내용이 되어 ` +
      "선점 오염 방어가 사라진다. 두 곳 모두 normalizeTextForTts(text) 결과 **한 변수**를 쓸 것.",
  );

  // ⚠️ 이름이 같다고 값이 같은 건 아니다(검수 지적 2026-07-31): `let`이면 키 계산과 합성 사이에
  // 재할당을 끼워 이름만 같고 값이 갈라질 수 있다. 재할당 불가를 선언부에서 확인한다.
  assert.match(
    code,
    new RegExp(`\\bconst\\s+${keyed[1]}\\s*=`),
    `${keyed[1]}가 const로 선언되지 않았다 — 키 계산과 합성 호출 사이의 재할당으로 ` +
      "'같은 이름, 다른 값'이 되면 이 가드는 통과하면서 보장은 사라진다.",
  );
});

test("[오염방지-meta] 가드 자가검증 — 질문 경로에 낚이지 않고, 갈라지면 실제로 잡는가", () => {
  const synthRe = /\bbytes\s*=\s*await\s+\w*dapter\.synthesize\(/;
  // 질문 경로(qBytes/qAdapter)는 이 가드의 대상이 아니다 — 잘못 잡으면 엉뚱한 곳을 고치게 된다
  assert.ok(!synthRe.test("        qBytes = await qAdapter.synthesize(normQ, resolveVoice(\"child\"));"));
  assert.ok(synthRe.test("      bytes = await adapter.synthesize(normPage, voice);"));
  // 인라인 재계산(변수 아님)은 불통과 — 동일성을 증명할 수 없으므로
  const argRe = /\.synthesize\(\s*([A-Za-z_$][\w$]*)\s*,/;
  assert.ok(!argRe.test("bytes = await adapter.synthesize(normalizeTextForTts(text), voice);"));
  // 해시 인자 추출이 리터럴·표현식을 변수로 오인하지 않는지
  const hashRe = /hashTextForCache\(\s*([A-Za-z_$][\w$]*)\s*\)/;
  assert.ok(!hashRe.test('const key = ttsCacheKey(storyId, pageNumber, persona, "deadbeef");'));
  assert.equal(
    "const key = ttsCacheKey(storyId, pageNumber, persona, await hashTextForCache(normPage));"
      .match(hashRe)?.[1],
    "normPage",
  );
  // 이름-동일성 우회(let + 중간 재할당)를 const 검사가 잡는가
  const constRe = (v: string) => new RegExp(`\\bconst\\s+${v}\\s*=`);
  assert.ok(!constRe("normPage").test("  let normPage = normalizeTextForTts(text);"));
  assert.ok(constRe("normPage").test("  const normPage = normalizeTextForTts(text);"));
});

/**
 * [ADR-0041] 챗 턴 원테이크 — 캐시 키 규율.
 *
 * `turnAudioKeyBase`를 직접 부르면 이름 판정을 해시 입력과 **다른 범위**로 하기 쉽고,
 * 그 순간 q9가 겪은 사고가 재발한다(옆 버블에 이름이 있는 턴이 전역 `t{n}/`로 새어
 * membership oracle이 살아남 — 2026-07-30 적발). `turnCacheIdentity()`는 스크립트·해시·
 * 이름판정·키를 같은 문자열 하나에서 내므로 그 실수를 할 수가 없다.
 * 검수 합의(2026-08-27): 호출부가 생기는 이 커밋에서 가드를 넣는다.
 */
test("[ADR-0041] generate-tts는 turnAudioKeyBase를 직접 부르지 않는다 — turnCacheIdentity를 거친다", () => {
  const code = codeOnly(read("generate-tts/index.ts"));
  assert.ok(
    !/\bturnAudioKeyBase\s*\(/.test(code),
    "turnAudioKeyBase 직접 호출 발견 — turnCacheIdentity()를 쓸 것(이름 판정 범위가 해시와 갈라진다)",
  );
  assert.match(code, /\bturnCacheIdentity\s*\(/, "턴 분기는 turnCacheIdentity로 키를 얻어야 한다");
});

/**
 * 🔴 [이름 충돌 2026-10-07] **턴 분기는 `childName` 을 쓰지 않는다.**
 *
 * 종전엔 `isNameBearingText(script, childName)` 으로 캐시 네임스페이스를 갈랐는데, 그 판정은
 * `문장.includes(이름)` 이라 **챗이 말한 보통 낱말**이 어느 아이의 이름과 같기만 하면 참이 됐다.
 * 그러면 키가 전역 `t{n}/` → `{storyId}/t-…` 로 옮겨 가 씨딩분 6,084개를 **한 개도 못 쓰고**
 * 매 세션 콜드(8.5~29.5초)로 굽고, 대기 상한 8초를 넘으므로 **그 턴이 확정 무음**이 된다.
 * 라이브 A/B: 같은 문장에 아이 이름만 "토토"(3.8초·히트) ↔ "하늘"(11.4초·미스).
 *
 * 챗 턴에 이름이 안 들어가는 것은 `src/lib/chatTurnTtsWiring.test.ts` ⑨가 전수로 지킨다
 * (전 질문 × 전 테마 × 전 시드 × 두 말, 3,216턴 — 「이름을 바꾸면 문장이 달라지는가」).
 *
 * ⚠️ 함수 시그니처만으로는 못 지킨다 — **기본값 있는 인자를 더하면 `Function.length` 가
 *    안 변한다**(이 가드를 쓰기 전 변이 시험에서 0건이 빨개져 드러났다). 그래서 소스를 본다.
 *    `kind:"question"` 분기는 롤백 경로라 종전 판정을 그대로 쓴다 — 거기선 허용된다.
 */
test("[이름 충돌] generate-tts 턴 분기에 childName 이 흘러들지 않는다", () => {
  const code = codeOnly(read("generate-tts/index.ts"));
  const start = code.indexOf('if (kind === "turn")');
  assert.ok(start > 0, "턴 분기를 찾지 못했다 — 리팩터 시 이 가드도 갱신");
  /**
   * 🔴 블록 끝은 **중괄호를 세어** 찾는다. 초판은 「질문 분기의 첫 심볼까지」로 잘랐는데
   *    그 심볼 **바로 앞 줄**이 질문 분기의 `isNameBearingText(…, childName)` 이라
   *    슬라이스가 그것을 삼켜 **내 올바른 코드에서도 빨개졌다**(변이 시험에서 드러났다).
   *    경계를 어림잡으면 가드가 엉뚱한 것을 잰다.
   */
  const open = code.indexOf("{", start);
  assert.ok(open > start, "턴 분기의 여는 중괄호를 찾지 못했다");
  let depth = 0;
  let end = -1;
  for (let i = open; i < code.length; i++) {
    if (code[i] === "{") depth++;
    else if (code[i] === "}") {
      depth--;
      if (depth === 0) { end = i; break; }
    }
  }
  assert.ok(end > open, "턴 분기의 닫는 중괄호를 찾지 못했다 — 중괄호가 안 맞는다");
  const turnBlock = code.slice(start, end);
  // 블록을 제대로 떠냈는지 자기 증명 — 턴 분기에만 있는 심볼이 들어 있어야 한다.
  assert.match(turnBlock, /synthesizeTurn\(/, "턴 분기를 못 떠냈다 — 경계 계산이 틀렸다");
  assert.ok(!/questionAudioKey\(/.test(turnBlock), "질문 분기까지 삼켰다 — 경계가 너무 넓다");
  assert.ok(
    !/childName/.test(turnBlock),
    "턴 분기에 childName 이 돌아왔다 — 챗이 말한 보통 낱말이 아이 이름과 같기만 하면 " +
      "씨딩분을 통째로 버리고 그 턴이 무음이 된다(2026-10-07에 걷어낸 그 결함).",
  );

  /**
   * 🔴 **업로드는 전역이 아니다** — 이 단언이 2026-10-07 오후 사고의 재발 방지선이다.
   *
   * 이름 판정을 걷으면서 쓰기까지 전역(`t{n}/`)으로 보냈는데, 챗에 **이름이 든 줄이 하나
   * 남아 있었다**(피날레 마무리 멘트 `src/lib/companionWrapUp.ts` — 버블 경로로 승격돼 턴
   * TTS 를 탄다). 그래서 아이 **실명이 든 문장의 해시**가 공개 버킷에 생겼다 = q9
   * membership oracle 부활. 「전 턴 이름 종속 0」이라는 측정은 `renderAuthoredTurn`
   * (Q1~Q10)만 센 것이었고 그 줄은 범위 밖이었다 — **주장의 범위 밖에서 불변식이 깨졌다.**
   *
   * 그래서 이제 코드가 지킨다: 전역에 쓰는 것은 씨더 하나이고, Edge 합성분은 스토리
   * 스코프로만 간다. 어떤 문장이 흘러들어도 전역이 이름에서 유도될 수 없다.
   */
  assert.match(turnBlock, /const wavKey = `\$\{identity\.writeKeyBase\}\.wav`/,
    "턴 업로드가 writeKeyBase(스토리 스코프)를 안 쓴다 — 이름 든 문장이 공개 전역 버킷에 생긴다");
  const uploadArgs = [...turnBlock.matchAll(/\.upload\(([^,]*),/g)].map((m) => m[1]);
  assert.ok(uploadArgs.length > 0, "턴 업로드 호출을 못 찾았다 — 이 가드가 아무것도 안 지킨다");
  for (const arg of uploadArgs) {
    assert.ok(!/readKeyBase/.test(arg), `업로드 키에 readKeyBase 발견(${arg.trim()}) — 전역은 읽기 전용이다`);
  }
  assert.match(turnBlock, /turnCacheIdentity\(\s*bubbles\s*,\s*\{\s*storyId\s*\}\s*\)/,
    "턴 키를 버블+storyId 로 내지 않는다 — 쓰는 자리를 스토리로 가를 수가 없다");
});

test("[ADR-0041] 턴 합성은 캐시 미스 뒤에만 — 비용 가드가 합성 호출보다 앞선다", () => {
  const code = codeOnly(read("generate-tts/index.ts"));
  const guard = code.indexOf('enforceSynthesisRateLimit("turn"');
  const synth = code.indexOf("synthesizeTurn(");
  assert.ok(guard > 0 && synth > 0, "턴 가드와 합성 호출이 둘 다 있어야 한다");
  assert.ok(guard < synth, "가드가 합성보다 뒤에 있으면 무제한 합성 경로가 열린다(P0-3과 같은 결함)");
});
