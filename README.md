# Little Tale

4-10세 어린이를 위한 AI 기반 동화책 제작 앱

## 🚀 빠른 시작

```bash
# 의존성 설치
npm install

# 개발 서버 실행
npm run dev
```

## 📖 기술 스택

- **프론트엔드**: React + TypeScript + Vite
- **스타일링**: Tailwind CSS + shadcn/ui
- **백엔드**: Lovable Cloud (Supabase Edge Functions)
- **AI**: Google Gemini, OpenAI GPT

## 📁 프로젝트 구조

```
src/
├── api/              # API 호출 함수
├── assets/           # 정적 이미지 (ES6 import)
├── components/       # React 컴포넌트
│   ├── layouts/      # 페이지 레이아웃
│   ├── story/        # 스토리 관련
│   ├── emotion/      # 감정일기 관련
│   ├── kids-ui/      # 아이 친화 UI
│   └── ui/           # shadcn 기본
├── contexts/         # React Context
├── hooks/            # 커스텀 훅
├── lib/              # 유틸리티
└── pages/            # 페이지 컴포넌트

public/characters/    # 캐릭터 이미지

supabase/functions/
├── _shared/          # 공유 모듈
│   ├── constants.ts  # 상수 (CORS, 언어, 테마)
│   ├── types.ts      # 타입 정의
│   └── prompts/      # 프롬프트 모듈
│       ├── core.ts       # 공통 규칙
│       ├── questions.ts  # 질문 생성
│       ├── summary.ts    # 요약/제목
│       ├── storybook.ts  # 스토리 생성
│       ├── image.ts      # 이미지 프롬프트
│       └── animation.ts  # 애니/음악 메타
├── guided-chat/
├── story-questions/
├── chat-summary-titles/
├── generate-story-pages/
├── generate-images/
├── generate-page-image/
├── generate-animation-music/
└── generate-tts/
```

자세한 아키텍처는 [ARCHITECTURE.md](./ARCHITECTURE.md) 참조.

## 🔑 환경변수

Lovable Cloud에서 자동 관리:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Edge Function용:
- `LOVABLE_API_KEY` (자동)
- `OPENAI_API_KEY` (선택, 애니메이션 음악 생성)

## 📚 문서

- [ARCHITECTURE.md](./ARCHITECTURE.md) - 전체 아키텍처 및 프롬프트 시스템

## 🚀 배포

Lovable에서 Share → Publish 클릭

## 📄 라이선스

MIT
