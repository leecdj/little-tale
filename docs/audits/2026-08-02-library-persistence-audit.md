# 책장 저장/복원 체계 전수 감사 + 실행 계획 · 2026-08-02

> **성격**: 감사 기록 + ②③ 배치 계획서(BACKLOG 계층 규칙의 "진실" 문서). 코드 상수·구조는 코드가 진실.
> **촉발**: CEO 실기기 관측 2건 — ①무료 미리보기 4장 열람 후 책장에서 그 상태로 복원 안 됨 ②익명 상태 폰에 과거 책 전부 노출.
> **방법**: 3-Layer(프런트·Edge·DB/RLS) 코드 경로 추적(병렬 3에이전트 + 본감사). 실기기 재현 미수행 — 각 결함은 `file:line` 근거. 재감사 금지, 후속은 이 문서 기준.

## A. 확정 결정 (2026-08-02 CEO)

| 결정 | 내용 |
|---|---|
| 챗 앞 로그인 게이트 | **유지 확정**. 게이트·책장을 방해하는 요소는 §F-② 체크리스트로 전수 디버깅 |
| 익명 잔재 | **정리(클린) 방향 확정** — 실행은 ③ 배치 |
| 수정 순서 | ① P0-1 핫픽스(PR #812) → ② 상태모델 계약 + 재진입 구멍 → ③ 계정/익명 정리 |
| 상태 모델 | 책 생애주기 상태를 ADR로 확정, "재진입 경로 없는 상태"는 CI 소스 불변식으로 차단 |
| 타사 BM 추가 리서치 | 지금 안 함 — 결함 원인이 내부 상태기계라 리서치 무효. 가격/구독 재설계 시점(카카오 후)으로 이연 |

## B. 상태 매트릭스 (전수)

| # | 상태 | 저장 위치 | 책장 표시 | 재진입 | 소실 위험 |
|---|---|---|---|---|---|
| 1 | 캐릭터+테마 선택 (챗 전) | session `pending_story_start` TTL 15분 (`src/lib/pendingStoryStart.ts:23`) | 없음 | 15분 내 복귀만 | 소멸 = 의도된 설계 |
| 2 | 챗 Q1 (첫 답변 전) | 없음 (`StoryStudio.tsx` 디바운스가 `messages.length>1` 가드) | 없음 | 처음부터 | 이탈 시 전체 소실 |
| 3 | 챗 Q2~10 | localStorage + DB (상태변화 1s 디바운스) | 진행 중 카드 | ✅ 이어하기 정상 | 마지막 1턴 유실 가능(이탈 flush 없음) |
| 4 | 챗 완주(10/10) 제목 미확정 | 상동 — **완료 마커 없음**, `current_question=10` 고정 | 진행 중 "10/10" | 🔴 죽은 챗 (P0-3) | 확정 제목은 session에만 |
| 5 | 무료 미리보기 4장 열람 | session(본문·제목) + DB pages(**삽화 업로드 성공 시만**, `PreviewStory.tsx:2125`) | #4와 동일 | 🔴 재진입 경로 0 (P1-1) | 삽화 전량 실패 시 텍스트 미영속 |
| 6 | 결제 시작(체크아웃 직전) | DB 풀백업 (`PreviewStory.tsx` backupPagesBeforeCheckout) | — | ✅ 원장 복원 | 낮음 |
| 7 | paid + in-progress (배달 중) | DB | "만드는 중" 슬롯 | ✅ 그 카드 1개 | 카드 놓치면 고착 |
| 8 | completed | DB | 완성 탭 | ✅ | 낮음 |
| 9 | 익명 시절 책 | 옛 익명 프로필 DB + local | 익명 상태에서만 | 기존 계정 로그인 시 경고 없이 비노출(`anonymousLossWarning.ts` gateEnabled 분기 — 의도 수용) | 승계는 결제순간 1권용(`claim-story`)만 |
| 10 | 삭제 | 진행중=로컬만 / 완성=전체 | — | — | unpaid 30d purge는 cron 미배선(수동) |

**촉발 증상 판정**: 증상① = 상태 4→5 설계 공백(데이터는 DB에 있고 `/preview/:id`가 렌더 가능 — 카드만 없음, §F-②가 해소). 증상② = 의도된 설계(localStorage 프로필 키 + 익명 세션 지속) — 정리 방향 확정, 실행 ③.

## C. 결함 목록

### P0
1. ~~세션 소실 미리보기 = 플레이스홀더 책 + 결제 가능~~ **핫픽스 완료(PR #812)** — `/story-studio/preview` 세션 부재/파싱 실패 시 "용의 비밀 정원" 20장 렌더 + 결제 모달 생존, 체크아웃 백업이 진짜 row 본문·제목 덮어씀. 두 분기 책장 리다이렉트로 대체, `previewSessionLossGuard.test.ts` 가드.
2. **새 이야기 시작 = 최신 unpaid in-progress row 재사용·덮어쓰기** — `storyPersistence.ts` getOrCreateInProgressStory. 게이트 왕복 후에도 동일(프로필 교체 뒤 그 계정의 최신 row를 새 Q1로 덮어씀). DB UNIQUE 제약 0 — 멀티탭 레이스 시 row 증식도 가능. 미리보기까지 간 최고 구매의도 리드의 책이 소멸.
3. **완주 챗 이어하기 = 죽은 화면** — 복원 시 카드 0장(전 질문 응답 완료라 `resolveRestoreChoicePrompt`=null), 자유입력 제거 상태, 제목 다이얼로그 재진입 경로 0(finale ref 전용), 미리보기 이동 0. 복원 직후 디바운스가 죽은 row의 `last_saved_at`을 갱신해 **P0-2 덮어쓰기 1순위 타깃으로 고정**되는 악순환.

### P1
1. 미결제+텍스트 row를 `/preview/:id`가 완벽 렌더(미결제 가드 없음 — 4장 표시+잠금 페이지+페이월 CTA 생존 실측)하는데 **링크 주는 UI 0** — 책장 카드는 완성/paid슬롯/챗 이어하기 3종뿐
2. `hasPaid` 세션 오염 — 책장 이어하기가 `clearPerStorySession` 미호출, `/preview/:id` sync effect는 단조 상승(내리는 코드 없음)
3. 무료 4장 텍스트 영속이 "삽화 업로드 성공"에 종속 — 전량 실패(예: Gemini 429) 시 미영속
4. 확정 제목이 결제 전 DB 부재 — 이탈 시 그 책은 영원히 '새 이야기'
5. 이탈 시 저장 flush 없음 — beforeunload/pagehide/unmount 핸들러 0, 디바운스는 취소됨
6. PaymentSuccess confirm 실패 화면 = 재시도 버튼만(auth 401이면 영구 dead-end)
7. mock confirm(`TOSS_SECRET_KEY` 부재 환경)이 세션 소실 시 "프로필 최신 in-progress row"를 paid 마킹 — 서버 resolver가 `payment_status` 필터 없음(클라와 상이)

### P2
진행 카드 완주/미완주 구분 불가(둘 다 "10/10") · `sessionStorage['storyInProgress']` 읽기만 존재(결제복귀 재개 분기 도달 불가 死코드) · `fact_pack`/`outline_20` 자동저장마다 null 덮어쓰기(소비자 실재 여부 미확인 💡) · 미완 유료책 자동복구가 paidInProgress 카드 1개 의존 · purge cron 미배선 · stories RLS 4정책 `TO` 절 없음(public — grant로 보완 중, 명시 권장) · 생성 타입 `claimed_from_user_id` 누락 · 마이그레이션 prefix 중복(20260801000000 ×2) · `generatedStorybook` storyId 표식을 세션 경로만 미대조 · 무료 삽화 재진입 시 전량 재생성(imageUrl 미저장) · PRODUCT.md 익명 문구 모순(본 PR에서 정정)

## D. 가입 벽 3세대 유물 (부조화의 구조적 원인)

① 완전 익명 시대: `useAnonAuth` 자동 익명 세션(`App.tsx`)·PRODUCT.md 마케팅 문구 → ② 결제 시점 가입 시대: `claim-story`(1권 승계)·`kakaoAccount`(결제 연결) → ③ 챗 앞 게이트 시대: `chatEntryGate.ts`(2026-07-31 결정). 각 세대 장치가 정리 없이 공존 — ③ 배치에서 일괄 정리.

## E. DB/RLS 계층 요지

- `stories` 소유 경계 = `child_profile_id → child_profiles.parent_id = auth.uid()` 단일. `payment_status`는 컬럼 grant 화이트리스트 제외 + INSERT 트리거 강제 unpaid + 서버(confirm-payment·toss-webhook)만 write — 견고.
- `merge_story_pages` RPC = SECURITY DEFINER + 소유권 검사 + FOR UPDATE 행잠금 — 견고.
- 공유 링크(`story_shares`) = 토큰 + paid+completed 재검사, 소유자 이탈과 무관하게 생존 — 의도대로.
- 구멍: in-progress 다중 row 방지 제약 0 · purge 스케줄 미배선 · 익명 auth.users 삭제 경로 0.

## F. 실행 계획

### ② 배치 — 상태모델 계약 + 재진입 구멍 (한 스프린, 브랜치 분리)

1. **상태모델 ADR** — §B 상태 1~10을 계약으로 확정. 불변식: 모든 상태는 (책장 표시 · 재진입 경로 · 소실 조건)을 가진다. CI 소스 불변식 테스트로 "재진입 경로 없는 상태" 신설 차단.
2. **미리보기 재진입 카드** — 책장에 "미리보기 완성·결제 대기" 상태 신설 → `/preview/:id` 링크. 전제 데이터 보강: 챗 완료 마커(또는 answers 완주 판정) + 확정 제목 DB 저장(P1-4) + 무료 텍스트를 삽화와 무관하게 병합(P1-3).
3. **row 덮어쓰기 방지(P0-2)** — 완주(또는 미리보기 도달) row는 getOrCreateInProgressStory 재사용 대상에서 제외. 성공기준: 미리보기까지 간 책을 두고 새 이야기 시작 → 두 책이 각자 생존.
4. **죽은 챗 탈출구(P0-3)** — 완주 저장본 이어하기 시 챗 대신 미리보기(또는 제목 확정 단계)로 forward.
5. **게이트·책장 방해요소 체크리스트 (CEO 지시 — 전수 디버깅)**: `hasPaid` 오염(P1-2) · 가입 왕복 15분 TTL 실측 · PaymentSuccess dead-end(P1-6) · mock confirm 오마킹(P1-7) · `storyInProgress` 死코드 제거 · 이탈 flush(P1-5) · 진행 카드 완주 표기.

### ③ 배치 — 계정/익명 정리 (② 후)

익명 자동 세션의 존폐(게이트 세상에서 비로그인 방문자의 책장 접근 정의) · 레거시 익명 책 처리(정리 방향 확정 — 안내 후 정리 vs 승계 확장은 설계 시 재판정) · purge cron 배선 · 문서 정합 마무리.

**닫음 기록 규칙**: 각 항목 종결 시 이 문서 체크 표시 + `docs/history/sprint-log/` 조각 1개(PR 링크).
