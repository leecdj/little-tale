---
name: verify-frontend-change
description: Use when a frontend/UI change (component, style, layout, animation, interaction) is about to be reported as done, committed, or included in a PR — especially "simple" one-line CSS/Tailwind/JSX edits. UI 변경을 "완료"로 보고하기 직전, 커밋/PR 직전에 사용.
---

# Verify Frontend Change — 브라우저 증거 없이 "완료" 금지

## Overview

코드가 맞아 보이는 것은 증거가 아니다. typecheck·test는 픽셀과 상호작용을 검증하지 않는다. UI 변경의 완료 = **브라우저에서 관찰된 동작 + 사용자가 눈으로 볼 수 있는 스크린샷**. 이 프로젝트의 사용자는 비개발자 Tech Lead — 검증을 사용자에게 떠넘기는 순간 이 스킬의 존재 이유가 무너진다.

## 절차

1. **dev 서버**: `npm run dev` (Vite, http://localhost:8080) 백그라운드 실행. 이미 떠 있으면 재사용.
2. **브라우저 검증**: ToolSearch로 `chrome-devtools` MCP 도구 로드(세션에 없으면 headless Chrome/CDP 직접 구동 등 대체 수단 — 수단은 자유, 증거는 실제 렌더된 화면) → 변경된 화면으로 이동 → 변경 요소를 **직접 조작**(hover/클릭/입력/스크롤) → **before/after 스크린샷** 저장 후 절대경로를 보고에 포함.
3. **콘솔 0 확인**: 콘솔 에러·경고 0. 이번 변경으로 새로 생긴 워닝이 있으면 완료 아님.
4. **프로젝트 매트릭스** (변경이 걸치는 것만):
   - 뷰포트 2종: 모바일 세로 390×844 + 데스크탑 1440×900 (배경·레이아웃 반응형 — ADR-0009)
   - 연령모드 분기 화면이면 Sprout/Strong **양쪽** (절대룰 #5)
   - 무료/유료 분기 화면이면 **양쪽** (절대룰 #6)
5. **실패 시**: 고치고 1번부터 다시. 부분 검증 상태로 커밋/PR에 넘기지 않는다.
6. 성능 trace·웹바이탈 감사는 기본 생략 — 사용자가 요청할 때만.

## 어떤 수단으로도 브라우저를 못 띄우면 (fallback — 최후)

- MCP 부재만으로는 fallback 사유가 안 된다 — 대체 수단(headless Chrome/CDP)을 먼저 시도한다.
- 정말 불가하면: 변경·커밋·PR 진행은 가능. 단 보고 **첫 줄**에 `⚠️ 브라우저 미검증 — chrome-devtools MCP가 로드된 새 세션에서 검증 필요`를 명시한다.
- **"완료" 선언 금지.** [검증 완료] 항목에는 typecheck/test 등 실제 한 것만 — 시각 검증이 된 것처럼 쓰지 않는다.

## 보고 형식 (REQUIRED 슬롯)

최종 보고의 [검증 완료(증거)]에 아래 3개가 전부 있어야 "완료"를 선언할 수 있다:

- [ ] before/after 스크린샷 절대경로
- [ ] 직접 조작한 상호작용 목록 (무엇을 클릭/hover/입력했나)
- [ ] 콘솔 에러·경고 0 (확인한 화면 나열)

## 합리화 테이블

| 합리화 (실제 베이스라인 발화) | 현실 |
|---|---|
| "표준 Tailwind 유틸이라 동작 확실성 높음" | 부모의 transform/overflow/stacking context가 효과를 죽일 수 있다. 클래스 유효 ≠ 화면에서 보임. |
| "머지 후 Vercel preview에서 한 번 봐주시면" | 검증 떠넘기기. 사용자는 비개발자 — 네가 증거를 만들어 보여주는 게 이 스킬의 목적. |
| "한 줄 변경이라 남은 위험 사실상 없음" | 정확히 이 논리로 미검증 PR이 실제 생성된 적 있다. |
| "typecheck+test 전부 통과했으니 완료" | 둘 다 픽셀과 상호작용을 못 본다. |
| "MCP 도구가 없어서 검증 불가" | 대체 수단 먼저 — 실제로 MCP 없이 headless Chrome/CDP만으로 완전 검증에 성공한 사례가 있다. |

## 레드 플래그 — 하나라도 해당되면 멈추고 절차 1번으로

- 스크린샷 없이 PR 링크를 만들고 있다
- 브라우저 증거 없이 "[남은 위험] 없음"을 쓰고 있다
- "확실성 높음", "표준이라 안전함" 같은 표현을 쓰고 있다
