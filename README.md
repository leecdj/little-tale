# Little Tale

4-8세 어린이를 위한 AI 기반 동화책 제작 앱 — 아이가 AI와 대화하며 자기만의 동화책을 공동 창작한다.

## 🚀 빠른 시작

```bash
npm install        # 의존성 설치
npm run dev        # 개발 서버
npm test           # 유닛 테스트 (node --test)
npm run typecheck  # 타입 게이트 (CI와 동일 = tsconfig.app.json)
```

## 📖 기술 스택

- **프론트엔드**: React + TypeScript + Vite
- **스타일링**: Tailwind CSS + shadcn/ui
- **백엔드**: Supabase (Edge Functions, Storage, Auth)
- **AI**: Google Gemini (이미지) · OpenAI GPT (텍스트)

## 📚 문서

- [CLAUDE.md](./CLAUDE.md) — 작업 계약 · 절대룰 (always-on kernel)
- [docs/PRINCIPLES.md](./docs/PRINCIPLES.md) — 개발 철학
- [docs/WORKFLOW.md](./docs/WORKFLOW.md) — 작업 방식 · 배포 runbook
- [docs/BACKLOG.md](./docs/BACKLOG.md) — 현행 상태 · 남은 일
- [docs/PRODUCT.md](./docs/PRODUCT.md) — 제품 정의 · 타겟 · 가격 · 사업 (안정 컨텍스트)
- [docs/DESIGN.md](./docs/DESIGN.md) — UI 규격
- [docs/DEV-LESSONS.md](./docs/DEV-LESSONS.md) — 개발 교훈
- [docs/decisions/](./docs/decisions/) — 결정 기록 (ADR)

> 코드 구조(`src/`, `supabase/functions/`)는 `ls`·`grep`으로 확인한다 — 문서로 복제하지 않는다 (원칙 P1).

## 🔑 환경변수

- 프론트엔드(Vite): `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`
- Edge Function 시크릿: Supabase 프로젝트 설정에서 관리 (OpenAI · Gemini · TTS 키 등)

## 🚀 배포

프론트엔드와 Supabase Functions를 분리해서 배포한다.

### 프론트엔드(정적 사이트)
- `npm run build`로 `dist/` 생성 → Vercel 등 정적 호스팅에 배포

### Supabase Edge Functions
- `supabase functions deploy <name>` (함수별 배포 주의는 [docs/WORKFLOW.md](./docs/WORKFLOW.md) §8 배포 runbook)

## 📄 라이선스

MIT
