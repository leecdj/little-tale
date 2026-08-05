import { test, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * 🔴 **부록은 스스로 말하지도 움직이지도 않는다** — 편집장 지시 2026-08-06.
 *
 * > "부록에서는 소리, 음성이 나오기 위해서는 저 버튼을 눌러야지만 나올 수 있는 거예요."
 * > "버튼에도 왔다 갔다 하고 은은하게 반짝반짝거리는데, 그냥 심플하게 버튼만, 아무런 이펙트 두지 말고."
 *
 * 이 계약이 조용히 되돌아가는 것을 막는 **소스 게이트**다. 런타임 테스트만으로는 부족한 이유:
 * 자동재생·맥동은 특정 조건(펼침·미조작·오답 2회)에서만 나타나서, 새로 추가된 코드 경로가
 * 기존 테스트를 하나도 붉히지 않고 되살아날 수 있다. 여기서는 **파일 전체를 읽어** 금지된
 * 흔적을 찾는다.
 *
 * 사고 이력: 결제 직후 생성 화면에서 "부록이 혼자서 엄청 움직이거나 혼자서 말을 한다"로 보고됨.
 * 원인은 셋이었다 — ①문항 자동재생 ②스피커·카드·로드맵·잠금카드의 맥동/반짝임 ③진입 연출 3초.
 */

const DIRS = ['src/components/appendix', 'src/lib/appendix'];

/** 부록 소스 전수 — 테스트 파일은 뺀다(테스트는 금지어를 문자열로 들고 있어야 한다). */
function appendixSources(): Array<{ path: string; text: string }> {
  const out: Array<{ path: string; text: string }> = [];
  for (const dir of DIRS) {
    for (const name of readdirSync(dir)) {
      if (!/\.(ts|tsx)$/.test(name) || name.includes('.test.')) continue;
      out.push({ path: join(dir, name), text: readFileSync(join(dir, name), 'utf8') });
    }
  }
  return out;
}

/** 주석은 계약의 근거를 적는 자리라 검사 대상이 아니다 — **코드만** 본다. */
function codeOnly(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((l) => !l.trim().startsWith('//'))
    .join('\n');
}

test('부록 소스에 자동재생이 0건이다 — 소리는 아이가 누를 때만 난다', () => {
  for (const { path, text } of appendixSources()) {
    expect(codeOnly(text), `${path}: auto 재생 옵션이 되살아났다`).not.toMatch(/auto:\s*true/);
  }
});

/**
 * 반복 애니메이션 금지. **일회성 등장(`animate-pop`)과 아이 조작에 대한 반응(`animate-wiggle`)은
 * 남긴다** — 편집장이 지운 것은 "아무도 안 건드렸는데 계속 움직이는 것"이다.
 */
test('부록 소스에 무한 반복 애니메이션이 0건이다 — 맥동·반짝임·숨쉬기', () => {
  for (const { path, text } of appendixSources()) {
    const code = codeOnly(text);
    for (const banned of ['animate-pulse', 'animate-twinkle', 'animate-breathe', 'animate-ping', 'animate-bounce']) {
      expect(code, `${path}: ${banned}가 되살아났다 (결정 1-B · 2026-08-06)`).not.toContain(banned);
    }
  }
});

/** 아이가 부록을 펼치기만 해도 3초 동안 낱말이 걸어 들어오던 연출 — 통째로 폐지됐다. */
test('진입 연출(WordWalkIn)이 어디에도 배선돼 있지 않다', () => {
  for (const { path, text } of appendixSources()) {
    if (path.endsWith('WordWalkIn.tsx')) continue; // 컴포넌트 파일 자체는 아직 남아 있을 수 있다
    expect(codeOnly(text), `${path}: 진입 연출이 되살아났다`).not.toContain('<WordWalkIn');
  }
});
