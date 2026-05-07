# Little Tale (wonder-words-ai)

AI 기반 어린이 맞춤 동화책 서비스. 4-8세 아이가 질문에 답하면 20페이지 동화책(디지털 플립북 + PDF)이 생성됨.

**현재 단계:** Pre-launch 마무리. MVP는 디지털 북 only.

---

## ⚠️ 절대 룰 (DO NOT)

### 1. 실물책 관련 코드/UI/결제 옵션 추가 금지

실물책은 v2 — MVP 수요 검증 통과 후에만 진행. 다음은 모두 v2 작업이며 MVP 단계에서 추가 금지:

- Snaps POD 통합 코드
- 실물책 결제 옵션 (~49,000원)
- 배송 주소 입력 UI
- 실물 발송 상태 추적 로직

### 2. 모델 변경 시 7곳 동시 수정 필수

텍스트 LLM (gpt-4o) 호출이 `_shared`로 추상화되어 있지 않음. 각 함수가 독립적으로 OpenAI 호출. 모델 바꾸려면 grep으로 다 찾고 동시 수정:

```bash
grep -rEn "['\"]gpt-" supabase/functions/
```

### 3. Edge Function 수정 후 배포 누락 금지

코드만 고쳐놓으면 운영 환경에 반영 안 됨. 반드시:

```bash
supabase functions deploy <function-name>
```

### 4. `.env` 절대 git 추가 금지

이미 한 번 사고 났고 정리됨. `.gitignore` 확인하고 commit 전 staged 파일 점검.

### 5. Sprout / Strong 분기 동시 깨짐 주의

연령 모드 (Sprout 4-6 / Strong 6-8) 분기는 자주 한 쪽만 수정되어 다른 쪽이 깨지는 패턴. 한 쪽 수정하면 반드시 다른 쪽도 검증.

### 6. Free / 유료 분기 동시 깨짐 주의

5문항 무료 구간 vs 결제 후 구간 분기도 마찬가지. 무료 구간 (전환 후크)이 유료 못지않게 중요.

---

## Tech Stack

- **Frontend:** Next.js + TypeScript
- **Backend:** Supabase (Edge Functions, Storage, Anonymous Auth, RLS)
- **Image gen:** Google Gemini 2.5 Flash Image
  (`generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent`)
- **Text LLM:** OpenAI gpt-4o (`api.openai.com/v1/chat/completions`)
- **Payments:** Toss Payments (사업자 등록 진행 중, 미통합)
- **Deploy:** Vercel (frontend) + Supabase (functions)

---

## Edge Functions

| 함수 | 역할 | 호출 모델 |
|---|---|---|
| `guided-chat` | 아이와의 대화 흐름 | OpenAI gpt-4o |
| `story-questions` | 질문 생성 | OpenAI gpt-4o |
| `story-hints` | 힌트 생성 (json_object) | OpenAI gpt-4o |
| `generate-story-pages` | 본문 작성 (유료) | OpenAI gpt-4o (tools) |
| `generate-preview-pages` | 무료 미리보기 (json_object) | OpenAI gpt-4o |
| `chat-summary-titles` | 제목/요약 (tools) | OpenAI gpt-4o |
| `generate-images` | 페이지 이미지 (메인) | Gemini 2.5 Flash Image |
| `generate-page-image` | 단일 페이지 이미지 | Gemini 2.5 Flash Image |
| `generate-character-images` | 캐릭터 이미지 | Gemini 2.5 Flash Image |
| `generate-tts` | 내레이션 | 미확인 (v2 통합 예정) |
| `generate-animation-music` | 음악 생성 | 미확인 (용도 확인 필요) |

`_shared`: 공통 유틸 + 프롬프트. LLM 호출 추상화는 없음.

**배포:** `supabase functions deploy <name>`

---

## 작업 원칙

### 1. 진단 먼저, 수정 나중

새 task 들어오면 관련 파일을 먼저 read하고 현재 구조 파악. 추측 기반 "이렇게 하면 될 것 같다" 수정 금지. 사용자가 "현황부터 파악하자"고 하면 즉시 진단 모드 (수정 금지, 현황만 리포트).

### 2. 가정 명시

- "자동으로 된다", "확정됨", "문제없다" 쓰기 전 어떤 코드 확인 근거인지 명시
- 검증 안 했으면 "X 가정 하에 Y" 형태로 정직하게 표시
- 다음 단계 가기 전 "아직 검증 안 된 가정" 있으면 체크포인트로 제시

### 3. Step별 분리

파일 2개 이상 수정 시 Step별로 나눠 진행. 각 Step 포맷:

- **변경 내용:** 구체적 코드 / 변경 지시
- **건드리지 말 것:** 관련 없는 함수·파일·분기 보호
- **확인:** 검증 체크리스트
- **배포 (Edge Function 수정 시):** `supabase functions deploy <name>`

### 4. 축 좁히기 (버그 진단)

"X가 안 돼" 보고 받으면 추측 전에 다음 축 확인:

- 연령 모드: Sprout (4-6) vs Strong (6-8)
- 결제 단계: 5문항 무료 / 결제 후 / 결제 콜백 직후
- Phase: 특정 phase에 한정? (예: Phase F 반복)
- 환경: local / Vercel preview / production
- 브라우저: Chrome / Safari / 모바일 Safari
- 익명 인증 상태: Anonymous Auth 정상 발급?
- **최근 수정한 영역과 겹치는가** ← 거의 항상 관련 있음

### 5. 3-Layer 검증

"안전한가?"에 답하기 전 세 레이어 독립 확인:

| 레이어 | 확인 대상 |
|---|---|
| 프런트 | Next.js 페이지/컴포넌트 |
| Edge Function | Supabase functions |
| 스키마/RLS/Storage | DB constraint + RLS 정책 |

일부만 확인했으면 **"X% 안전, 나머지는 Y 레이어 확인 필요"**로 정직하게.

### 6. 추측 / 확정 분리

답변 안에서:

- 💡 **추측:** "이건 추측. 코드 확인 필요."
- ✅ **확정:** 출처(`파일경로:라인`) 함께 표기

### 7. Legacy 흔적 발견 시 플래그만

진단 중 지금 이슈와 무관한 dead code / legacy 발견하면 "💡 보너스 발견" 섹션으로 표시. 즉시 수정 금지 — 런칭 후 cleanup sprint에 반영.

---

## Known Bugs (진단 시 우선 의심)

새 버그 보고 들어오면 이 5종 변형/재발 가능성 먼저 확인:

1. 하드코딩된 칭찬 메시지
2. 힌트 표시에 캐릭터명 잘못 노출
3. Phase F 질문 반복
4. 중복 힌트 재출현
5. 결제 전 미리보기 도중 끊김


---

## Git Workflow (작업 시작 시 필수)

새 task 받으면 코드 작업 들어가기 **전에 반드시 새 브랜치** 따고 작업.
**main에 직접 커밋 금지**.

### 작업 시작

```bash
git checkout main
git pull                                # 최신 상태 확인
git checkout -b [type]/[description]    # 새 브랜치
```

### 브랜치 네이밍

| Prefix | 용도 |
|---|---|
| `fix/` | 버그 수정 |
| `feat/` | 새 기능 |
| `chore/` | 사소한 정리, 문서, 설정 |
| `refactor/` | 동작 변경 없는 리팩터 |

### 커밋 메시지

Conventional Commits 형식:

- `fix: phase F 질문 반복 차단`
- `feat: Toss 결제 콜백 핸들러 추가`
- `chore: 환경변수 명 정리`
- `refactor: gpt-4o 호출부 _shared로 통합`

### 작업 끝나면 사용자에게 보고

다음 형태로 보고:

1. 변경된 파일 리스트
2. `git diff main` 요약 (주요 변경점)
3. `npm run dev` 또는 함수 호출 테스트 결과
4. (Edge Function 수정 시) 배포 명령 안내 — **본인이 배포 실행 금지**
5. main 머지 명령 안내 — **본인이 머지 금지**

### 절대 금지

- ❌ main 브랜치에 직접 커밋
- ❌ 본인이 main에 머지 (사용자가 검수 후 직접 함)
- ❌ 브랜치에서 `supabase functions deploy` 실행 (배포는 main 머지 후)
- ❌ 한 브랜치에 여러 버그/기능 섞기

### 진행 중 다른 이슈 발견 시

지금 브랜치 범위 외 이슈는 **"💡 보너스 발견"으로 보고만**. 같은
브랜치에서 같이 고치지 말 것. 사용자 결정에 따라 별도 브랜치에서 처리.
---


## 자주 쓰는 명령

```bash
# 개발 서버
npm run dev

# Edge Function 배포 (코드 수정 후 필수)
supabase functions deploy <function-name>

# 함수 로그 확인 (실시간)
supabase functions logs <function-name>

# 텍스트 LLM 호출부 일괄 검색 (모델 변경 시 7곳 다 찾기)
grep -rEn "['\"]gpt-" supabase/functions/

# 이미지 모델 호출부 일괄 검색
grep -rEn "gemini-2\.5-flash-image" supabase/functions/

# 모든 OpenAI 엔드포인트 찾기
grep -rEn "api\.openai\.com" supabase/functions/

# 모든 Gemini 엔드포인트 찾기
grep -rEn "generativelanguage" supabase/functions/
```

---

## 제품 결정 우선순위

1. **런칭 품질 + 결제 안정성** (돈 받는 순간 신뢰가 깨지면 끝)
2. **수요 검증 시그널 측정** (전환율, 완주율) — v2 결정 근거
3. **유지보수성 / 코드 품질**
4. **미래 예측 작업** — YAGNI, 실제 필요 시점까지 보류

---

## 이미지 / 스토리 품질 원칙

기능 구현 시 다음 원칙 위반하지 말 것:

- **스토리 품질 > 분량:** 아이 답변을 그대로 베끼지 말고 그림책 산문으로 rewrite
- **아이는 "선택자"가 아닌 "공동 저자":** 힌트는 답변 유형이 아니라 이야기 방향 선택지
- **캐릭터 세계관 일관성:** 동물 캐릭터 → 동물 세계, 사람 캐릭터 → 사람 세계
- **연령별 인지 수준:**
  - 4-6세 (전조작기): 단순 인과, 구체적 사물
  - 6-8세 (구체적 조작기): 복잡한 감정 / 도덕 / 갈등 해소
- **이미지:** 병렬 생성 + 점진적 로딩, 3:4 비율, 3가지 스타일 (3D Pixar / 일본 애니 / Eric Carle 페이퍼콜라주)

---

## v2 (검증 후 진행) — MVP 단계에서 작업 금지

- Snaps 실물책 풀필먼트 (210×270mm 세로)
- TTS 내레이션 (`generate-tts` 함수 통합)
- 인스타그램 릴스 마케팅 자동화
- 베타 유저 UGC 시스템

이 항목들과 관련된 코드 변경 요청 들어와도, 본인이 알아서 거부하지 말고 **"v2 작업이라 MVP 단계에서 진행 안 한다고 알고 있는데, 맞나요?"** 형태로 사용자에게 확인 요청.
