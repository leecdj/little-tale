# Phase 3B-1 — 이메일 계정 (익명→정식 업그레이드 + 로그인) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: subagent-driven-development 또는 executing-plans. 각 Task 후 **reviewer 에이전트** → 통과 시 commit. Steps `- [ ]`.

**Goal:** 익명 유저가 결제 시 **이메일+비밀번호로 정식 계정 업그레이드**(user.id 불변 → 기존 책 그대로), 그리고 **기존 회원은 언제든 로그인**해서 자기 계정으로 돌아온다. 카카오는 3B-2(외부 셋업 후).

**Architecture:**
- 현재: `useAnonAuth`가 익명 세션 + `child_profiles`(parent_id=user.id) 생성, localStorage `anon_child_profile_id` 저장. 체인: auth.users → child_profiles → stories.
- 3B-1: 익명→정식 업그레이드는 `supabase.auth.updateUser({email,password})` — **user.id 불변**이라 child_profiles·stories 유지. 로그인은 `signInWithPassword`. 로그인 시 그 계정의 child_profile_id를 localStorage에 적재. 신규 `lib/auth.ts`(supabase 래퍼) + `hooks/useAuth.ts`(세션 상태) + `/login`·`/reset-password` 라우트 + TopNav 로그인 버튼 + PreviewStory 결제모달을 가입 지점으로.

**Tech Stack:** Vite+React+TS, Supabase Auth. 검증: `npx tsc --noEmit -p tsconfig.app.json`(EXIT=0), 수동 e2e.

**기준 spec:** `docs/superpowers/specs/2026-06-16-conversion-account-flow.md` §2·§9.

---

## ⚠️ 선행 — 사용자 Supabase 설정 (코드 전/후 안내)

이 플랜의 코드가 동작하려면 **Supabase 대시보드 설정**이 필요(사용자가 직접):
1. **Authentication → Providers → Email**: 활성 확인.
2. **Authentication → Settings → "Confirm email"**: **OFF** (MVP 즉시 가입; 결제 흐름 끊김 방지). production 전 재검토.
3. **Authentication → URL Configuration → Redirect URLs**: 비밀번호 재설정용 `https://<도메인>/reset-password` + 로컬 `http://localhost:8080/reset-password` 추가.
4. **익명 인증**: 이미 사용 중(useAnonAuth) — 변경 없음.

> 이 설정 없이 코드만 머지하면 가입/재설정이 런타임에 실패한다. 플랜 실행 시작 시 사용자에게 위 4개 안내.

---

## 설계 메모

**왜 updateUser로 업그레이드:** 익명 user를 지우고 새로 만들면 child_profiles·stories(=익명이 만든 책)가 끊긴다. `updateUser({email,password})`는 **같은 user.id에 자격증명만 추가** → 데이터 연속. (Supabase 익명→permanent 표준.)

**localStorage child_profile_id 동기화(핵심 버그 방지):** 현재 useAnonAuth는 "localStorage 키 없으면 child_profile 생성". 그런데 **기존 회원이 새 브라우저에서 로그인**하면 키가 없어 → 잘못된 새 profile을 만들 수 있다. 그래서 로그인/세션 변경 시 **그 user의 기존 child_profile을 조회해 localStorage에 적재**(없을 때만 생성)하도록 한다.

**승계(rare):** 익명으로 진행중 책 만들다 *기존 계정* 로그인 시 → 로그인 직전 localStorage의 익명 child_profile에 in-progress story가 있으면, 그 story들의 `child_profile_id`를 로그인 계정의 child_profile로 best-effort UPDATE. 실패해도 로그인은 진행(데이터 안전 우선, 무손실 시도).

---

## Task 1: 인증 헬퍼 `lib/auth.ts`

**Files:** Create `src/lib/auth.ts`

- [ ] **Step 1: 헬퍼 작성**

```typescript
import { supabase } from '@/integrations/supabase/client';

const CHILD_PROFILE_KEY = 'anon_child_profile_id';

/** 현재 user의 child_profile id를 조회→없으면 생성. localStorage에도 적재. */
export async function ensureChildProfileForCurrentUser(): Promise<string | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: existing } = await supabase
    .from('child_profiles')
    .select('id')
    .eq('parent_id', user.id)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  let id = existing?.id ?? null;
  if (!id) {
    const { data: created, error } = await supabase
      .from('child_profiles')
      .insert({ parent_id: user.id, name: '내 아이' })
      .select('id')
      .single();
    if (error) { console.error('ensureChildProfile failed', error); return null; }
    id = created.id;
  }
  if (id) localStorage.setItem(CHILD_PROFILE_KEY, id);
  return id;
}

/** 익명→정식: 이메일+비번 추가 (user.id 불변). 이메일 중복 등은 error로 반환. */
export async function upgradeToEmailAccount(email: string, password: string): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.auth.updateUser({ email: email.trim(), password });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** 기존 회원 로그인. */
export async function signInWithEmail(email: string, password: string): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
  localStorage.removeItem(CHILD_PROFILE_KEY);
}

/** 비밀번호 재설정 메일 발송. */
export async function requestPasswordReset(email: string): Promise<{ ok: boolean; error?: string }> {
  const redirectTo = `${window.location.origin}/reset-password`;
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** 승계: 익명 child_profile의 in-progress story를 로그인 계정 child_profile로 best-effort 이관. */
export async function migrateAnonInProgress(anonChildProfileId: string | null, targetChildProfileId: string): Promise<void> {
  if (!anonChildProfileId || anonChildProfileId === targetChildProfileId) return;
  const { error } = await supabase
    .from('stories')
    .update({ child_profile_id: targetChildProfileId })
    .eq('child_profile_id', anonChildProfileId)
    .eq('status', 'in-progress');
  if (error) console.error('migrateAnonInProgress failed', error);
}
```

- [ ] **Step 2: typecheck** — `npx tsc --noEmit -p tsconfig.app.json` → EXIT=0
- [ ] **Step 3: Commit** — `git add src/lib/auth.ts && git commit -m "feat: auth helpers — upgrade/signin/reset/migrate (Phase 3B-1 Task 1)"`

---

## Task 2: `hooks/useAuth.ts` — 세션 상태 + child_profile 동기화

**Files:** Create `src/hooks/useAuth.ts`. Modify `src/hooks/useAnonAuth.ts`(중복 생성 방지).

- [ ] **Step 1: useAuth 작성**

```typescript
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { ensureChildProfileForCurrentUser } from '@/lib/auth';
import type { User } from '@supabase/supabase-js';

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => { setUser(data.user); setLoading(false); });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user && !session.user.is_anonymous) {
        void ensureChildProfileForCurrentUser();
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const isAnonymous = !!user?.is_anonymous;
  const isLoggedIn = !!user && !user.is_anonymous;
  return { user, isAnonymous, isLoggedIn, loading };
}
```

- [ ] **Step 2: useAnonAuth 보강** — 로그인(비익명) 세션일 땐 child_profile **생성 대신 조회 적재**.

`src/hooks/useAnonAuth.ts`의 child_profile 생성 분기를 `ensureChildProfileForCurrentUser()`(lib/auth)로 교체:
```typescript
// 익명이든 정식이든, 현재 user의 child_profile을 조회→없으면 생성 (로그인 유저 잘못된 생성 방지)
await ensureChildProfileForCurrentUser();
```
(기존의 `localStorage 키 있으면 skip` + 직접 insert 블록 대체. import 추가.)

- [ ] **Step 3: typecheck** → EXIT=0
- [ ] **Step 4: Commit** — `feat: useAuth + child_profile 동기화 (Phase 3B-1 Task 2)`

---

## Task 3: TopNav — 로그인/계정 버튼

**Files:** Modify `src/components/TopNav.tsx`

- [ ] **Step 1: 우상단 버튼 추가**

`useAuth()` 사용. `isLoggedIn`이면 "내 책장"(→/my-library) + "로그아웃"(signOut), 아니면 작게 "로그인"(→/login). 기존 로고/네비 보존. 시각적으로 메인 CTA와 경쟁 안 하게 작게(text-sm, ghost).

```tsx
const { isLoggedIn } = useAuth();
// ...우상단:
{isLoggedIn ? (
  <div className="flex items-center gap-1">
    <Button variant="ghost" size="sm" onClick={() => navigate('/my-library')}>내 책장</Button>
    <Button variant="ghost" size="sm" onClick={async () => { await signOut(); navigate('/'); }}>로그아웃</Button>
  </div>
) : (
  <Button variant="ghost" size="sm" onClick={() => navigate('/login')} className="text-sm text-muted-foreground">로그인</Button>
)}
```

- [ ] **Step 2: typecheck** → EXIT=0
- [ ] **Step 3: Commit** — `feat: TopNav 로그인/계정 버튼 (Phase 3B-1 Task 3)`

---

## Task 4: `/login` 라우트 + 페이지

**Files:** Create `src/pages/Login.tsx`. Modify `src/App.tsx`(라우트).

- [ ] **Step 1: Login 페이지** — 이메일+비번 → `signInWithEmail`. 실패 시 에러 표시. 성공 시 `navigate('/my-library')`. "비밀번호 찾기"(→reset 모달/요청), "처음이세요? 그냥 만들기 시작하기"(→`/`), **카카오 버튼은 disabled + "준비 중"**(3B-2). 기존 Checkout/Dialog UI 톤 따름.

- [ ] **Step 2: 라우트 등록** — `src/App.tsx`에 `<Route path="/login" element={<Login />} />` 추가(import 포함).

- [ ] **Step 3: typecheck** → EXIT=0
- [ ] **Step 4: Commit** — `feat: /login 페이지 (Phase 3B-1 Task 4)`

---

## Task 5: PreviewStory 결제모달 = 가입 지점

**Files:** Modify `src/pages/PreviewStory.tsx`

- [ ] **Step 1: 결제 모달에 비밀번호 필드 추가** — 기존 인라인 결제 모달(payEmail)에 `payPassword` 추가. 안내문: "전체 책 + 내 책장 저장을 위해 계정을 만들어요".

- [ ] **Step 2: handleInlinePay 업그레이드 연결 (is_anonymous 가드 필수)**

```typescript
// 현재 익명일 때만 업그레이드. 이미 로그인 상태면 가입 스킵(updateUser가 이메일변경이 돼버림 — reviewer 경고).
const { data: { user } } = await supabase.auth.getUser();
if (user?.is_anonymous) {
  const up = await upgradeToEmailAccount(payEmail, payPassword);
  if (!up.ok) {
    setPayEmailError(/already|registered|exists/i.test(up.error || '')
      ? '이미 가입된 이메일이에요. 로그인해주세요.' : (up.error || '가입에 실패했어요'));
    setIsPaying(false);
    return;
  }
}
// 이후 기존: sessionStorage hasPaid + markInProgressPaid + setHasPaidDigital + generateAllImages
```
(import `upgradeToEmailAccount`, supabase.)

- [ ] **Step 3: "이미 계정 있어요? 로그인"** 링크 → `/login`(또는 인라인 signIn). MVP: `/login`으로 navigate(결제 컨텍스트는 sessionStorage 유지되니 로그인 후 돌아와 결제).

- [ ] **Step 4: typecheck** → EXIT=0
- [ ] **Step 5: Commit** — `feat: 결제 시 이메일 계정 가입 (Phase 3B-1 Task 5)`

---

## Task 6: 비밀번호 찾기 (`/reset-password`)

**Files:** Create `src/pages/ResetPassword.tsx`. Modify `src/App.tsx`.

- [ ] **Step 1: 요청** — Login 페이지의 "비밀번호 찾기" → 이메일 입력 → `requestPasswordReset` → "메일 보냈어요".
- [ ] **Step 2: 재설정 페이지** — `/reset-password`(메일 링크 착지). Supabase가 URL에 recovery 토큰 부여 → `supabase.auth.updateUser({ password })`로 새 비번 설정 → 성공 시 `/login`.
- [ ] **Step 3: 라우트 등록** + typecheck → EXIT=0
- [ ] **Step 4: Commit** — `feat: 비밀번호 재설정 (Phase 3B-1 Task 6)`

---

## Task 7: 로그인 후 child_profile 적재 (승계는 보류 — RLS 한계)

**Files:** Modify `src/pages/Login.tsx`(로그인 성공 처리)

> **reviewer 반영:** 클라이언트 승계(익명 책→다른 계정)는 stories RLS에 막혀 불가(silent no-op). MVP 보류 — `lib/auth.ts` 주석에 한계+향후 RPC 방안 문서화됨. 여기선 **로그인 계정의 child_profile_id를 localStorage에 적재**(옛 익명 id 잔존 방지)만 한다.

- [ ] **Step 1: 로그인 성공 시 child_profile 적재**

```typescript
const res = await signInWithEmail(email, password);
if (res.ok) {
  await ensureChildProfileForCurrentUser(); // 로그인 계정 child_profile id를 localStorage에 갱신
  navigate('/my-library');
}
```
(import `ensureChildProfileForCurrentUser`.)

- [ ] **Step 2: typecheck** → EXIT=0
- [ ] **Step 3: Commit** — `feat: 로그인 후 child_profile 적재 (Phase 3B-1 Task 7)`

---

## Task 8: End-to-End 수동 검증

- [ ] 신규: 익명으로 책 만들기 → 결제모달에서 이메일+비번 → 가입+결제 → 전체 책. **새로고침해도 로그인 유지**.
- [ ] 로그아웃 → 우상단 "로그인" → `/login` → 같은 계정 로그인 → 내 책장에 그 책 보임(3C에서 책장 DB연동 완성되면 더 확실; 지금은 세션/profile 적재 확인).
- [ ] 비밀번호 찾기 메일 → 재설정 → 새 비번 로그인.
- [ ] 이미 가입된 이메일로 결제모달 가입 시도 → "로그인하세요" 안내.
- [ ] (회귀) 로그인 안 한 익명 신규 유저도 기존처럼 책 생성/결제 흐름 정상.

---

## Self-Review

- **spec 커버리지:** §2 익명→정식 업그레이드(Task1·5 ✓), §9 로그인 진입점/신규-기존 분기(Task3·4 ✓), 승계(Task7 ✓), 비번방식(Task5·6 ✓). 카카오=3B-2(범위 밖). 책장 DB조회=3C(여기선 세션/profile만).
- **타입 일관성:** ensureChildProfileForCurrentUser/upgradeToEmailAccount/signInWithEmail/migrateAnonInProgress 시그니처 Task 간 일치.
- **절대룰:** Edge Function 변경 0(전부 클라+Supabase Auth), gpt 모델 무관, 실물책 무관, 브랜치 격리(`feat/phase3b1-email-accounts`).
- **외부 의존:** Supabase 대시보드 설정 4개(위) 선행 — 실행 시작 시 사용자 안내.
- **미해결:** child_profiles에 `created_at` 컬럼 가정(order by) — 실행 시 types.ts로 확인, 없으면 order 제거. is_anonymous 필드는 Supabase User 표준(확인).
