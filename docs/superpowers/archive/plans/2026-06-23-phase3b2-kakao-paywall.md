# Phase 3B-2 — 카카오 로그인 + 결제게이트 재구성 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: subagent-driven-development / executing-plans. 각 Task 후 **reviewer**. Steps `- [ ]`.

**Goal:** 카카오 로그인을 추가(익명→정식 업그레이드 `linkIdentity`, 기존회원 `signInWithOAuth`)하고, 리서치 기반으로 **결제게이트를 카카오 primary + 이메일 fallback**으로 재구성한다. PDF는 이메일 발송 X — 책장/인앱 다운로드.

**Architecture:**
- 인증 체인(기존): 익명 → `updateUser`(이메일) 또는 `linkIdentity`(카카오)로 정식 전환, **user.id 보존** → 익명 때 만든 책 유지. 헬퍼 `lib/auth.ts` 확장.
- 결제모달: **카카오 원탭(primary)** + 이메일+비번(2차/접힘). 카카오 OAuth가 신규=가입/기존=로그인 자동 분기.
- 비즈앱 전환으로 **카카오가 이메일 제공** → 별도 이메일 입력 불필요(심사 통과 시). 미통과 시 닉네임만으로 로그인되고 이메일 null(후속).
- 리서치 반영: 필드 최소화(비번확인 제거, 약관은 "계속 시 동의" 문구), 별도 페이지 이탈 제거.

**Tech Stack:** Vite+React+TS, Supabase Auth(Kakao OAuth). 검증: tsc, 수동 e2e(심사 통과 후).

**선행(유저):** 카카오 비즈앱 심사 통과 + Supabase Kakao Provider Enable + Manual Linking 허용. (이미 키/Redirect URI 설정됨.)

**기준 spec:** `docs/superpowers/specs/2026-06-16-conversion-account-flow.md` §2·§9 + 2026-06-23 UX 리서치.

---

## ⚠️ 선행 — Supabase Manual Linking
`linkIdentity`(익명→카카오 연결)가 동작하려면 Supabase에서 Manual Linking 허용 필요. 실행 시작 시 확인(Authentication 설정). 없으면 linkIdentity가 런타임 에러 → 안내.

---

## 설계 메모
- **신규(익명) 결제 시 카카오**: `supabase.auth.linkIdentity({ provider: 'kakao' })` → 익명 user.id에 카카오 연결(책 보존). OAuth 리다이렉트 후 돌아옴.
- **기존회원 로그인(nav)**: `supabase.auth.signInWithOAuth({ provider: 'kakao' })`.
- **충돌**: 카카오가 이미 다른 user에 연결됨 → linkIdentity 에러 → "이미 가입된 카카오 → 로그인" 분기. 익명 책 승계는 서버 RPC(Task 5, RLS상 클라 불가).
- **OAuth 리다이렉트 복귀**: 카카오는 리다이렉트 방식 → 결제 컨텍스트(미리보기 책)는 sessionStorage에 있으니 복귀 후 유지. redirectTo를 `/story-studio/preview`로.

---

## Task 1: auth 헬퍼 확장 — 카카오

**Files:** Modify `src/lib/auth.ts`

- [ ] **Step 1: 카카오 헬퍼 추가**
```typescript
/** 익명→카카오 연결 (user.id 보존). OAuth 리다이렉트 시작. redirectTo로 복귀 지점 지정. */
export async function linkKakao(redirectTo: string): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.auth.linkIdentity({
    provider: 'kakao',
    options: { redirectTo },
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** 기존회원 카카오 로그인 (nav). */
export async function signInWithKakao(redirectTo: string): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'kakao',
    options: { redirectTo },
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
```

- [ ] **Step 2: typecheck** → EXIT=0
- [ ] **Step 3: Commit** — `feat: 카카오 auth 헬퍼 linkKakao/signInWithKakao (Phase 3B-2 Task 1)`

---

## Task 2: 로그인 페이지 — 카카오 버튼 활성화

**Files:** Modify `src/pages/Login.tsx`

- [ ] **Step 1: "준비 중" 카카오 버튼 → 실제 동작** — `signInWithKakao(`${window.location.origin}/my-library`)`. 카카오 primary(위), 이메일 폼 아래.
- [ ] **Step 2: typecheck** → EXIT=0
- [ ] **Step 3: Commit** — `feat: /login 카카오 로그인 활성화 (Phase 3B-2 Task 2)`

---

## Task 3: 결제모달 재구성 — 카카오 primary + 이메일 fallback

**Files:** Modify `src/pages/PreviewStory.tsx` (결제 모달)

> 리서치 반영: 카카오 원탭 primary, 이메일 폼은 "다른 방법으로" 접힘. 비번확인 필드 제거, 약관 체크박스 → "계속 시 동의" 문구. 로그인 상태면 결제만.

- [ ] **Step 1: 모달 3상태 구조**
  - 익명: **[카카오로 계속하기]**(primary, `linkKakao(`${origin}/story-studio/preview`)`) + 접힘 "이메일로" (이메일+비번 → upgradeToEmailAccount) + 하단 "이미 회원? 로그인"(인라인 토글 또는 /login)
  - 로그인 상태: "이 계정으로 결제" + 결제 버튼
- [ ] **Step 2: 비번확인/약관체크박스 제거** — `payPasswordConfirm`·`agreedTerms` 제거, "결제 시 약관·개인정보처리방침 동의" 문구로 대체. handleInlinePay 검증 간소화.
- [ ] **Step 3: 문구 — 이메일 발송 → 책장 저장** — "PDF 이메일 발송" 류 문구를 "내 책장에 저장, 언제든 다운로드"로.
- [ ] **Step 4: typecheck** → EXIT=0
- [ ] **Step 5: Commit** — `feat: 결제모달 카카오 primary + 폼 간소 (Phase 3B-2 Task 3)`

---

## Task 4: 충돌 핸들링 — 이미 가입된 카카오/이메일

**Files:** Modify `src/pages/PreviewStory.tsx`, `src/lib/auth.ts`

- [ ] **Step 1: linkIdentity/updateUser 에러 분기** — 이미 사용 중이면 "이미 가입된 계정이에요 → 로그인 후 결제" 안내 + 로그인 경로. (OAuth는 리다이렉트라 복귀 후 세션 상태로 판단.)
- [ ] **Step 2: typecheck** + Commit — `feat: 가입 충돌 안내 (Phase 3B-2 Task 4)`

---

## Task 5: 승계 — 익명 책을 기존계정으로 (서버 RPC)

**Files:** Create `supabase/migrations/<ts>_claim_anon_stories_rpc.sql`. Modify `src/lib/auth.ts`.

> 클라이언트는 RLS상 다른 user의 익명 책을 못 옮김(이전 reviewer 확인). `SECURITY DEFINER` RPC로 서버에서 처리.

- [ ] **Step 1: RPC 마이그레이션** — `claim_anon_stories(anon_profile_id uuid)`:
  - `SECURITY DEFINER`, 호출자(auth.uid())의 child_profile로 anon_profile의 in-progress/completed story child_profile_id 재할당. 호출자 인증 필수.
  - (상세 SQL은 실행 시 child_profiles/stories 스키마 재확인 후 작성.)
- [ ] **Step 2: 클라 배선** — 카카오/이메일 로그인 성공 후, 직전 익명 profile id가 있으면 `supabase.rpc('claim_anon_stories', {...})` 호출.
- [ ] **Step 3: 유저 적용 안내**(SQL Editor) + typecheck + Commit — `feat: 익명 책 승계 RPC (Phase 3B-2 Task 5)`

---

## Task 6: End-to-End 수동 검증 (유저, 비즈심사 통과 후)

- [ ] Supabase Manual Linking 허용 확인.
- [ ] 신규 익명 → 책 만들기 → 결제모달 "카카오로 계속하기" → 카카오 동의 → 복귀 → 결제 → 책 완성 + 책장. **새로고침/재로그인 시 유지**.
- [ ] 로그아웃 → nav "로그인" → 카카오 → 같은 계정 → 책장에 그 책.
- [ ] (이메일 fallback) 이메일+비번으로도 가입/로그인 되는지.
- [ ] (승계) 익명으로 책 만들다 기존 카카오 계정 로그인 → 그 책이 계정으로 넘어오는지(Task 5).

---

## Self-Review
- spec §2(익명→정식, user.id 보존)·§9(카카오 primary, 이메일 fallback) 커버. 리서치(필드최소·이탈제거·완료CTA) 반영.
- 절대룰: Edge Function 변경 0(Supabase Auth만), gpt/모델 무관, 실물책 무관, 브랜치 격리.
- 미해결: 비즈심사 미통과 시 카카오 이메일 null → 후속(이메일 한 칸 또는 비즈 통과 대기). PDF 다운로드·카카오 공유는 별도 Phase.
- 의존: Supabase Manual Linking, 카카오 비즈심사.
