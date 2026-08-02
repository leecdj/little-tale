/**
 * companionCoverCrisis.test.ts — 곤경 표지 저작 테이블 계약.
 *
 * 지키는 것:
 *   ① 48조합 전량 저작(빠지면 그 조합만 조용히 놀이 표지로 회귀)
 *   ② 글자 오염원 0 — 인용부호·유도질문·화자 대사 잔재("라고 말했/외쳤")를 저작 단계에서 차단
 *   ③ 조연 3원 정렬 — palette ⟺ coverArt.helpee, cover-only ⟺ coverOnlyHelpeeFor. 어긋나면
 *      조연 목표의 표지가 조연 없이 나가거나(팔레트 불일치 폴백), 프리페치 없는 조연이 실린다.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { coverCrisisFor, coverOnlyHelpeeFor } from "./companionCoverCrisis.ts";
import { coverArtFor } from "./companionCoverArt.ts";
import { goalPairForSeed, optionById } from "./companionPalette.ts";

const THEMES = ["adventure", "magic", "nature", "family", "friendship", "growth"];

function forEachCombo(fn: (theme: string, seed: number, branch: 0 | 1, goalId: string) => void) {
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const branch of [0, 1] as const) {
    fn(theme, seed, branch, goalPairForSeed(theme, seed)[branch].id);
  }
}

test("전수 저작: 48조합 모두 곤경 장면이 있다", () => {
  let n = 0;
  forEachCombo((theme, seed, branch) => {
    const c = coverCrisisFor(theme, seed, branch);
    assert.ok(c, `${theme}/s${seed}/b${branch}: 곤경 장면 미저작 — 이 조합만 놀이 표지로 회귀한다`);
    assert.ok(c!.heroExpression.trim() && c!.heroAction.trim() && c!.emotion.trim(), `${theme}/s${seed}/b${branch}: 필수 필드 빈약`);
    n++;
  });
  assert.equal(n, 48);
});

test("글자 오염원 0: KO 장면에 인용부호·유도질문·화자 대사 잔재가 없다", () => {
  forEachCombo((theme, seed, branch) => {
    const c = coverCrisisFor(theme, seed, branch)!;
    const at = `${theme}/s${seed}/b${branch}`;
    assert.ok(!/["“”„‟]/.test(c.action), `${at}: 인용부호 잔존(이미지에 글자로 샌다)`);
    assert.ok(!/까요\?|\?/.test(c.action), `${at}: 유도 질문 유입(장면이 아니라 카피가 그려진다)`);
    assert.ok(!/라고 (말했|외쳤)/.test(c.action), `${at}: 화자 대사 잔재 — 화자 제거 원칙 위반`);
    assert.ok(!/[()]/.test(c.action), `${at}: 연출지시 괄호 금지`);
    // 토큰은 josa 결합형 두 가지만 — 다른 토큰은 subNameTokens가 못 바꿔 그대로 프롬프트에 남는다.
    const tokens = c.action.match(/\{[^}]*\}/g) ?? [];
    for (const t of tokens) {
      assert.ok(t === "{주인공:이가}" || t === "{주인공:이는}", `${at}: 미지원 토큰 ${t}`);
    }
  });
});

test("수위 가드: 공포·상처 어휘를 저작에 넣지 않는다(곤경 정면 ≠ 무서움)", () => {
  forEachCombo((theme, seed, branch) => {
    const c = coverCrisisFor(theme, seed, branch)!;
    assert.ok(
      !/무서|공포|피가|상처|다쳐서 피/.test(c.action),
      `${theme}/s${seed}/b${branch}: 공포·상처 묘사 — 눈물·처짐·떨림까지만 허용`,
    );
  });
});

test("조연 3원 정렬: palette ⟺ coverArt.helpee, cover-only ⟺ coverOnlyHelpeeFor, 나머지는 단독", () => {
  forEachCombo((theme, seed, branch, goalId) => {
    const c = coverCrisisFor(theme, seed, branch)!;
    const at = `${theme}/s${seed}/b${branch}(${goalId})`;
    const artHelpee = coverArtFor(goalId)?.helpee === true;
    const coverOnly = coverOnlyHelpeeFor(goalId);
    if (c.helpee?.kind === "palette") {
      assert.ok(artHelpee, `${at}: palette 조연인데 coverArt.helpee가 아니다 — 프리페치가 안 앞당겨진다`);
      const opt = optionById(goalId) as { helpee?: { name?: string } } | undefined;
      assert.ok(opt?.helpee?.name?.trim(), `${at}: 팔레트에 helpee 정의가 없다 — 런타임 폴백으로 샌다`);
      assert.ok(c.helpee.expression.trim() && c.helpee.action.trim(), `${at}: 조연 표정/행동 빈약`);
    } else if (c.helpee?.kind === "cover-only") {
      assert.ok(coverOnly, `${at}: cover-only 조연인데 coverOnlyHelpeeFor에 없다 — 초상 프리페치가 없다`);
      assert.equal(c.helpee.name, coverOnly!.name, `${at}: cover-only 이름 불일치(프리페치 초상을 못 찾는다)`);
      assert.equal(c.helpee.trait, coverOnly!.trait, `${at}: cover-only 외형 불일치`);
    } else {
      // 단독 장면 — 조연 목표(coverArt.helpee)를 조연 없이 저작하면 곤경 전환 취지가 죽는다.
      assert.ok(!artHelpee, `${at}: 조연 목표인데 곤경 장면이 주인공 단독이다`);
    }
    if (c.useCoverProp) {
      assert.ok(coverArtFor(goalId)?.prop, `${at}: useCoverProp인데 coverArt에 prop이 없다`);
    }
  });
});

test("cover-only 정의: 이름은 감정 중립(초상 표정 고정 방지)", () => {
  for (const goalId of ["friendship.goal.3", "friendship.goal.5", "friendship.goal.6"]) {
    const d = coverOnlyHelpeeFor(goalId);
    assert.ok(d, `${goalId}: cover-only 정의 누락`);
    assert.ok(!/속상|시무룩|슬픈|우는|다친/.test(d!.name), `${goalId}: 이름에 감정이 담기면 초상 표정이 굳는다`);
  }
  assert.equal(coverOnlyHelpeeFor("adventure.goal.0"), null, "팔레트 조연 목표는 cover-only가 아니다");
  assert.equal(coverOnlyHelpeeFor(undefined), null);
});
