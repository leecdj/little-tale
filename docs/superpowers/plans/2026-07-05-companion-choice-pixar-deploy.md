# Companion 선택-기반 Pixar (커밋 C) — 배포 runbook

> 이 브랜치(`feat/companion-choice-pixar`)를 **머지한 후** 실행. 배포는 사용자가 직접(AI 배포 금지).

## 0. 전제 — 머지 + 로컬 main 최신화
GitHub UI로 PR 머지 후:
```bash
cd /Users/jueunlee/Desktop/wonder-words-ai
git checkout main && git pull        # deploy는 로컬 파일 번들 → stale main이면 옛 코드 배포
```

## 1. Edge Function 배포 (2개 — 변경분)
```bash
supabase functions deploy story-questions chat-summary-titles
```
- `story-questions`: companionNative 단일 JSON 콜 + `{question,sayBubbles,hints,hintType}` 응답(D1).
- `chat-summary-titles`: mustInclude 팔레트 주입(D10).
- (그 외 함수 무변경 — `_shared` 모듈은 두 함수 번들에 포함되어 함께 배포됨.)

## 2. 환경변수 (Supabase edge secrets + Vercel)

| 변수 | 위치 | 값 | 의미 |
|---|---|---|---|
| `COMPANION_CHAT` | Supabase edge secret | `on` | companionNative 게이트(서버). 이게 ON일 때만 Sprout 선택-게임 |
| `TTS_Q_STORY_MAX` | Supabase edge secret | `60` (기본 40→상향) | 버블별 TTS가 완주당 ~20-30콜 → 40 빠듯. 여유 확보(D7) |
| `VITE_COMPANION_CHAT` | Vercel env (frontend build) | `on` | UI 모드(입력창 숨김·choices 카드·버블 reveal). 재배포 필요 |

```bash
# Supabase edge secrets
supabase secrets set COMPANION_CHAT=on TTS_Q_STORY_MAX=60
# VITE_COMPANION_CHAT은 Vercel 대시보드에서 설정 후 프론트 재배포
```
⚠️ **롤백:** `COMPANION_CHAT` 미설정/off면 story-questions가 `sayBubbles`/`hints` 없이 `{question}`만 반환 → 프론트 SR-1 가드가 자동으로 기존 경로 폴백. 즉 **flag OFF = 완전 롤백**(코드 되돌릴 필요 없음).

## 3. 배포 후 검증 (2 게이트)

### 게이트 A — R1 본검증 (D10, coverage 6테마)
`COMPANION_CHAT=on` 배포 후, 선택-only 답으로 6테마 각 1권을 chat-summary-titles에 태워 **`mustIncludeCoverage ≥ 0.6` 전부** 확인.
- 프로브: `scratchpad/r1-choice-to-book.mjs`를 6테마로 확장(현재 adventure·family). 배포본은 이제 override가 걸리므로 family도 통과해야 함(구현 전 0.4 → 주입 후 R1 계산상 1.0).
- 로그: `[D10] companionNative=true → mustIncludeOverride: [...]` + `mustIncludeCoverage` 확인.

### 게이트 B — 런타임 대화 품질 (dialogue-immersion-judge)
`scratchpad/companion_probe.mjs`류로 Q1~10을 **매 턴 choices 중 1개 클릭** 모사(verify_jwt=false 엣지 직접호출) → transcript를 `dialogue-immersion-judge`로 N≥3 채점. 목표 ~5+.
- 실측 버블/choices 흐름·순간이동 0·마무리 자연스러움·부정무시 0(선택-only라 구조적) 확인.
- 못 넘으면 프레이밍 재검토(ADR-0002 supersede 고려).

## 4. 절대룰 체크
- gpt-4o 미변경(캐싱, 절대룰 #2) ✅
- OFF/Strong byte-동일(companionNative 조건 밖 무변경) ✅ — flag OFF로 실배포 전 확인 권장
- 실물책 코드 0 ✅
