# 질문 읽어주기 Typecast 전환 + 버블 순차 동기화 — 설계

날짜: 2026-07-10 · 브랜치: `feat/question-tts-typecast` · 상태: 사용자 승인 대기

## 1. 배경 / As-is

질문 플로우(버블1 → 버블2 → 질문 → 힌트 선택지 2개)의 읽어주기는 현재:

| 항목 | 현재 상태 | 근거 |
|---|---|---|
| 순차 reveal 체인 | ✅ 이미 존재 — 버블 reveal→재생→다음→마지막 완료 시 힌트 pop | `src/hooks/useBubbleSequencer.ts`, StoryStudio `onAllDone→setChoicesReady` |
| 목소리 | ❌ Google TTS `ko-KR-Chirp3-HD-Leda` (2026-07-01 저가 분리 결정) | `supabase/functions/_shared/tts/questionVoice.ts:5` |
| Typecast 아이 목소리 | 설정만 존재, 책 읽어주기(kind=page)에서만 사용 | `_shared/tts/personas.ts:31` (`child` actorId) |
| 동기화 | ❌ "오디오 종료 OR 1.5초 타이머 중 먼저" — 오디오가 1.5초보다 길면 읽는 도중 다음 버블 등장 + 소리 겹침 | `useBubbleSequencer.ts:139`, `src/lib/bubbleScheduler.ts` |
| 읽어주기 기본값 | Sprout ON / Strong OFF — 주 대상은 Sprout | `src/lib/questionReadAloud.ts` |

**검증된 전제**: 질문은 사전 정의가 아니라 매 턴 LLM이 직전 답변 기반으로 생성 (`story-questions/index.ts:118-119`, `:138`). 따라서 캐릭터 생성 단계에서 전체 질문 오디오 사전 합성은 불가. 첫 버블 동시 시작은 "생각 중 인디케이터 뒤에 합성 대기 숨김"으로 달성한다.

## 2. 목표

질문 플로우의 읽어주기를 책 읽어주기와 동일한 **Typecast 아이 목소리**로 통일하고, **모든 버블(첫 버블 포함)이 "텍스트 등장 = 해당 오디오 시작, 오디오 종료 = 다음 등장"** 으로 동기화한다. 마지막(질문) 오디오 종료 후에만 힌트 선택지 2개가 나타난다.

## 3. 성공 기준

1. 버블·질문 오디오가 Typecast child 보이스로 재생 (네트워크 응답·Storage 경로로 검증)
2. **오디오 겹침 0** — 버블 N 오디오 종료 전에 버블 N+1 텍스트가 나타나지 않음
3. **첫 버블 포함** 각 버블 텍스트는 해당 오디오 시작과 동시 등장 — 준비 대기는 기존 "생각 중" 인디케이터 뒤에 숨기고, 상한(4초) 초과 시 텍스트 우선 진행
4. 마지막 질문 오디오 종료 후에만 힌트 선택지 pop
5. 실패 안전(불변 유지): TTS 실패·읽어주기 OFF·모바일 오디오 미언락 시에도 체인은 타이머 페이스(1.5초/버블)로 반드시 완주
6. companion OFF 경로(단일 질문 읽기, `useQuestionAudio`)도 같은 목소리로 자동 전환 (UI 동작 변경 없음)
7. **캐시 키 버전 분리** — 기존 Google 음성 캐시(mp3)가 새 목소리와 섞여 재생되지 않음
8. 기존 rate limit·스토리별 캐시 유지

## 4. 설계

### 4.1 서버 — `generate-tts` question 분기 교체

- `kind:"question"` 분기(`generate-tts/index.ts:48-96`)에서 `synthesizeQuestion`(Google) 호출을 **기존 Typecast 어댑터 재사용**으로 교체: `getTtsAdapter().synthesize(normQ, resolveVoice("child"))`.
  - 목소리는 서버에서 `child` 고정 (프론트 persona 파라미터를 신뢰하지 않음 — 현재도 question 분기는 persona 미검증).
  - `TtsNotConfiguredError` → 501 (page 분기와 동일 패턴).
- **캐시 키 버전**: `questionCacheKey`를 `{storyId}/q2-{textHash}.mp3`로 변경 (기존 `q-` = Google 음성 파일과 분리). 구 `q-*` 파일은 참조만 끊김 — 소량 스토리지 잔재 허용.
- rate limit 로직(글로벌/IP/스토리 카운터)은 그대로 유지.
- `questionVoice.ts` + `questionVoice.test.ts`는 참조 0이 되므로 같은 브랜치에서 제거. (`GOOGLE_TTS_API_KEY` env는 코드 사용처가 사라짐 — 운영 env 정리는 별도, 문서로만 플래그.)

### 4.2 프론트 — `useBubbleSequencer` 동기화 개편

버블별 상태 전이 (bubbleScheduler 순수 로직 확장 + node:test):

```
[대기] prefetch 진행, "생각 중" 인디케이터 유지 (revealedCount=0 동안 인디케이터가 유지되는지는 구현 시 StoryStudio에서 확인·보장)
  ├─ 오디오 준비 완료 = play() 시작 성공 (≤ 4초) → [동시 시작] play() 성공 직후 텍스트 reveal
  └─ 상한 4초 초과 / prefetch 실패 / 읽어주기 OFF / 미언락 → [텍스트 모드] reveal + 1.5초 타이머 → 다음
[동시 시작] 1.5초 폴백 타이머 걸지 않음
  ├─ onended → 다음 버블
  ├─ onerror / play() reject → 최소 노출 1.5초 보장 후 다음 (텍스트가 0초 만에 스치는 것 방지)
  └─ 안전망: 재생 시작 후 30초 내 onended 미도착 → 강제 진행 (체인 완주 불변)
```

- 상수: `REVEAL_AUDIO_WAIT_CAP_MS = 4000`, `BUBBLE_FALLBACK_TIMER_MS = 1500`(기존), `BUBBLE_SAFETY_CAP_MS = 30000`.
- 버블 2..N은 앞 버블 재생 중 프리페치가 완료되므로 실질 대기 0.
- 마지막 버블(질문) 완료 → `onAllDone()` → 힌트 선택지 pop (기존 배선 유지).
- `useQuestionAudio`(companion OFF 단일 질문)는 코드 변경 없음 — 서버 교체로 목소리만 바뀜.

### 4.3 비범위 (하지 않음)

- 힌트 선택지 텍스트 읽어주기 (선택지는 나타나기만)
- 질문/오디오 사전 생성 (질문이 답변 의존이라 불가 — §1)
- 버블 오디오 배치 API (효과 대비 변경 범위 큼, YAGNI)
- companion OFF 경로의 UI/동기화 변경
- 책 읽어주기(kind=page) 경로 — 무변경

## 5. 영향 분석 (호출부)

`generate-tts` 호출부 전수: `useBubbleSequencer.ts`(kind=question), `useQuestionAudio.ts`(kind=question), `ReadAloudPlayer.tsx`(kind=page — 무영향). 서버 question 분기 교체는 앞 2개에 목소리 변경으로만 작용. 프론트 시퀀서 개편은 companion ON + sayBubbles 턴에만 작용 (StoryStudio의 소비부는 `revealedCount`/`choicesReady` — 인터페이스 유지).

## 6. 리스크 / 검증 못한 것

- **비용**: Typecast 단가는 현재 플랜 기준 미확인. 질문·버블은 개인화 텍스트라 캐시 히트가 사실상 스토리 내 반복뿐. 세션당 최대 ~30콜(Sprout 10문항 × 버블 ≤3, 문장 짧음). 완충: rate limit 유지. → **배포 후 Typecast 대시보드에서 실측 확인 필요.**
- **Typecast 레이턴시**: 짧은 문장 합성 시간 실측 없음(책 페이지보다 짧을 것으로 추정). 4초 상한이 UX 가드.
- **모바일 자동재생**: `isAudioUnlocked` 게이트 기존 유지 — 실기기 검증 필요.

## 7. 테스트 / 검증

- bubbleScheduler 확장 로직 node:test (신호 조합: ended/errored/timer/cap, 최소노출, 안전망)
- `npm run typecheck` + `npm test`
- 실검증: 로컬에서 Sprout 플로우 1턴 — (a) 네트워크 탭에서 `q2-` 경로 확인, (b) 버블 겹침 없음, (c) 질문 종료 후 선택지 pop, (d) 읽어주기 OFF 시 타이머 완주
- 배포: main 머지 후 `supabase functions deploy generate-tts`
