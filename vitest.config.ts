import { defineConfig } from 'vitest/config';
import path from 'node:path';

/**
 * 컴포넌트 테스트 전용 러너.
 *
 * **순수 로직 테스트(`*.test.ts`)는 여기 오지 않는다** — 그건 `node --test`가 5400+개를
 * 2초에 돌리고 있고 옮길 이유가 없다. vitest는 `node --test`가 **할 수 없는 것**만 맡는다:
 * `.tsx`(JSX 변환) · `@/` 별칭 · jsdom DOM. 경계는 확장자다 — node의 테스트 러너는
 * `.tsx`를 아예 수집하지 않으므로(실측) 두 러너가 겹치지 않는다.
 *
 * ⚠️ 과거 기록 "vitest는 이 환경 hang"은 **Node 24 시절 판정이고 반증됐다**
 * (2026-07-31, Node 26.5 + vitest 3.2.7에서 정상 — DEV-LESSONS 반증 원장 참조).
 */
export default defineConfig({
  resolve: { alias: { '@': path.resolve(process.cwd(), 'src') } },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.tsx'],
    // ⚠️ 파일명·위치 주의: `node --test`는 **`test/` 디렉토리 안의 모든 파일**을 테스트로
    //    간주한다(실측 — `src/test/setupDom.ts`가 "실패한 테스트"로 잡혔다). 셋업 파일은
    //    `test/` 밖에, `*.test.*` 아닌 이름으로 둔다.
    setupFiles: ['src/vitestSetup.ts'],
    globals: false,
  },
});
