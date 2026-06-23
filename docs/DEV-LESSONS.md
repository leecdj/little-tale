# 개발 실수 로그 + AI 협업 워크플로 (DEV-LESSONS)

> 목적: 같은 실수를 반복하지 않기 위한 **가드레일**. 새 실수가 생기면 여기 추가하고, 핵심 룰은 `CLAUDE.md`에도 반영(매 세션 로드되어 실제 적용되게).
> 형식: 각 실수 = **무슨 일** → **왜 문제** → **앞으로 룰**.

---

## 🛠️ 로컬 개발 환경 (Vite / node)

### L1. `npm install` 후 `git reset` 섞기 → node_modules 꼬임 (2026-06-23)
- **무슨 일**: PDF용 `npm install jspdf html2canvas` 한 뒤, 진단하느라 `git reset --hard`를 여러 번. package.json/lock은 되돌아갔지만 node_modules엔 설치 잔재가 남아 **불일치** → 로컬 Vite dev 서버가 모든 모듈 변환에서 멈춤(브라우저 흰 화면). **Vercel(빌드본)은 멀쩡**.
- **왜 문제**: deps 상태(package.json/lock)와 node_modules가 어긋나면 dev 서버가 깨질 수 있다.
- **룰**:
  - deps 바꾼 뒤엔 `git reset`을 섞지 말 것. 되돌릴 거면 deps도 같이 정리.
  - node_modules가 의심되면 **`npm ci`**(lock 기준 깨끗한 재설치)로 복원.
  - **로컬만 안 되고 Vercel은 되면 = 코드 아니라 로컬 환경 문제** → npm ci + `.vite` 캐시 삭제부터.

### L2. 좀비 Vite 서버가 포트 점유 → "안 열림" (2026-06-23, 반복됨)
- **무슨 일**: 이전 `npm run dev`를 Ctrl+C 안 하고 터미널만 닫으면 vite가 백그라운드에 남아 8080 점유. 새 서버는 8081로 밀리고, 8080엔 옛 코드/멈춘 서버가 떠 "로딩 안 됨".
- **룰**:
  - dev 서버 끌 땐 그 터미널에서 **Ctrl+C**.
  - "안 열림" 시 먼저 포트 확인: `lsof -i:8080`. 좀비면 `lsof -ti:8080 | xargs kill -9`.
  - 새 서버가 **8081로 떴으면** = 8080에 좀비 있는 것.

### L3. curl로 큰 `.tsx` 모듈을 테스트 → 거짓 hang (2026-06-23)
- **무슨 일**: dev 서버 검증한다고 `curl .../src/pages/PreviewStory.tsx`(1900줄) → 90초 타임아웃. 이걸 "변환 멈춤"으로 오진. 실제론 **작동하는 버전도 curl론 hang**(Vite가 전체 import 그래프를 pre-transform → 느림). 브라우저는 점진 로드라 정상.
- **룰**:
  - dev 서버/렌더 검증은 **브라우저**로(또는 작은 모듈/`/`만 curl).
  - curl 결과로 "코드가 깨졌다" 단정 금지 — 검증 도구가 실제 사용 환경과 달라 거짓 신호일 수 있음.

---

## 🤝 AI 협업 워크플로 룰 (시니어 패턴)

### W1. deps/config/인프라 변경은 특히 신중 + 격리
- 새 라이브러리·vite.config·DB·Edge 변경은 **별도 커밋**, 변경 후 **즉시 실제 환경 검증**. 망쳐도 한 커밋만 되돌리게.

### W2. 검증은 실제 환경에서 (가정 금지)
- "될 것"·"아마 됨" 금지. 브라우저·테스트·로그로 **증거** 확보 후 다음 단계.

### W3. 3회+ 실패 = 접근/가정 의심 (thrashing 금지)
- 같은 진단·수정을 반복하지 말 것. 3번 실패하면 멈추고 **가정 자체를 의심**(예: "이게 정말 코드 문제인가? 환경인가?").

### W4. 한 브랜치 = 한 일, 작게 자주 커밋
- 큰 변경을 한 덩어리로 하지 말 것. 단계별 커밋 → bisect/revert 쉽게.

### W5. 자가검증 불신 → 독립 리뷰
- reviewer 에이전트 / 테스트 / CI로 교차검증. AI 자가판단만 믿지 않음.

### W6. 프로덕션 vs 로컬 비교로 환경 문제 격리
- 로컬만 안 되고 배포본은 되면 = 환경 문제. 반대면 = 코드/배포 문제.

---

## 📌 (참고) 이 프로젝트 특이 환경
- `npm run build`는 이 환경에서 매우 느림(25분+). 타입 게이트는 `npx tsc --noEmit -p tsconfig.app.json`.
- `npm test` = `node --test`(vitest는 hang). supabase import 있는 파일은 node:test 불가 → 순수 로직만.
- git: `git checkout main`이 hang → `git branch -f main <branch>` + `git symbolic-ref HEAD refs/heads/main`.
- 터미널에 인라인 `#` 주석 붙여넣기 금지(zsh가 인자로 먹음).
