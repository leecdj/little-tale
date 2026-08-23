import { describe, it, expect } from 'vitest';
import { buttonVariants } from './button';

/**
 * 미감 헌장 배치3-A4 — **1계층은 하나여야 한다**.
 *
 * `default`와 `hero`는 같은 `PRIMARY` 상수를 가리킨다. 실수로 한쪽만 고치면
 * "브랜드 전환 색은 하나"(편집장 2026-08-14 · `docs/DESIGN.md` §7.1)가 조용히 깨지고,
 * 그건 화면을 열어보기 전엔 안 보인다 — 그래서 문서 약속이 아니라 여기서 막는다.
 */
describe('Button 1계층', () => {
  it('default와 hero가 같은 면을 낸다', () => {
    expect(buttonVariants({ variant: 'default' })).toBe(buttonVariants({ variant: 'hero' }));
  });

  it('1계층은 그라데이션이다 — 단색 코랄로 되돌아가지 않는다', () => {
    const cls = buttonVariants({ variant: 'default' });
    expect(cls).toContain('bg-gradient-to-r');
    expect(cls).not.toContain('bg-primary ');
  });

  /**
   * 2계층과 컨트롤은 **역할이 다르다** — 합치지 않기로 편집장이 판정했다(2026-08-23).
   * `ghost`가 면을 얻으면 그 위에 색을 얹어 상태를 말하던 19곳이 테두리 상자가 된다.
   * 규칙을 문서에만 두면 드리프트하므로 여기서 잠근다(`docs/DESIGN.md` §7.1).
   */
  it('2계층은 면이 있고, 컨트롤은 면이 없다', () => {
    const outline = buttonVariants({ variant: 'outline' });
    expect(outline).toContain('border');
    expect(outline).toContain('bg-card');

    const ghost = buttonVariants({ variant: 'ghost' });
    // 평상시(hover 아님) 면이 없어야 한다 — `hover:bg-*`는 허용, 무조건부 `bg-*`는 금지.
    const unconditional = ghost.split(/\s+/).filter((c) => /^bg-/.test(c));
    expect(unconditional).toEqual([]);
    expect(ghost).not.toContain('border');
    expect(ghost).not.toContain('shadow');
  });

  it('삭제한 여섯 종의 면이 되살아나지 않는다', () => {
    // destructive·link·mint·sky·cute·secondary는 제품 사용 0건이라 삭제됐다.
    // ⚠️ cva는 모르는 variant를 **조용히 무시**하고 base만 돌려준다 — 던지지 않는다.
    //    그래서 "안 던진다"를 검사하면 아무것도 검사하지 않는 것이다.
    //    되살아났는지는 **그 면의 클래스가 나오는가**로 봐야 한다.
    const dead: Record<string, string> = {
      mint: 'bg-mint', sky: 'bg-sky', secondary: 'bg-secondary',
      destructive: 'bg-destructive', link: 'underline-offset-4', cute: 'from-lilac',
    };
    for (const [variant, marker] of Object.entries(dead)) {
      expect(buttonVariants({ variant: variant as never })).not.toContain(marker);
    }
  });
});
