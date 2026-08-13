---
description: 감사 체계 안내. 지금 상황에서 어떤 감사를 어떤 순서로 돌려야 하는지 추천하고, 지난 감사 이력을 요약한다.
argument-hint: "[상황 — 예: 출시 D-4주 / 리텐션이 안 나온다 / 투자 실사 준비]"
allowed-tools: Read, Glob, Bash
---

# AUDIT MAP — 무엇을 언제 돌릴 것인가

**상황: $ARGUMENTS**

## 할 일

1. `docs/audits/` 디렉터리를 확인해 **지난 감사 이력**을 표로 정리한다 (도메인 / 실행일 / P0 개수 / 미해결 여부).
2. `.claude/audit/CONTEXT.md`가 채워져 있는지 확인한다. `<!-- TODO -->`가 남아 있으면 **그것부터 채우라고 강하게 권고**한다. 감사 품질의 70%가 여기서 결정된다.
3. 아래 카탈로그와 상황(`$ARGUMENTS`)을 대조해 **지금 돌려야 할 감사 3~5개를 순서와 이유와 함께** 추천한다.
4. 추천은 짧게. 카탈로그 전체를 다시 출력하지 않는다.

---

## 카탈로그 (32개)

### 0단계 — 최상위
| 커맨드 | 한 줄 |
|---|---|
| `/audit:north-star` | 이 기능이 North Star를 강화하는가. **삭제할 것을 찾는 감사** |

### 메타 — 일하는 방식 (제품이 아니라 만드는 방식을 본다)
| 커맨드 | 한 줄 |
|---|---|
| `/audit:ai-workflow` | AI에게 같은 걸 두 번 설명하고 있는가. 지시·문서·메모리 구조 재설계 |

### 전략·비즈니스
| 커맨드 | 한 줄 |
|---|---|
| `/audit:backlog` | 백로그가 왜 이렇게 긴가. 좀비 제거 + 구조 재설계 |
| `/audit:product-strategy` | 맞는 제품을 만들고 있는가. 기능 포트폴리오·JTBD |
| `/audit:business-strategy` | 3년 뒤에도 살아남는가. Moat·복제 시뮬레이션·단위경제 |
| `/audit:monetization` | 돈을 더 잘 벌 구조인가. 페이월 위치·무료 경계·가격 |
| `/audit:retention` | 내일 또 오는가. Hook·투자 자산·콘텐츠 고갈 |
| `/audit:growth` | 처음 본 사람이 "꼭 써보고 싶다"고 느끼는가. 랜딩·카피·전환 |
| `/audit:parent-trust` | 부모가 안심하고 결제하는가 |
| `/audit:brand-system` | 브랜드가 일관되게 기억되는가 |
| `/audit:global` | 해외에서도 통하는가 |

### 경험·콘텐츠
| 커맨드 | 한 줄 |
|---|---|
| `/audit:experience` | 버릴 시간이 1초도 없는가. 초 단위 여정·Dead Time |
| `/audit:mobile-flow` | 모바일에서 태어났는가 욱여넣어졌는가. 기기 3종 × 전 여정 실측 |
| `/audit:child-development` | 4세는 이해하고 8세는 유치해하지 않는가 |
| `/audit:story-design` | 스토리 자체가 최고의 동화인가 |
| `/audit:game-design` | 미니게임 전수의 게임성이 최고 수준인가 |
| `/audit:art-direction` | 그림책 퀄리티가 최고인가. 캐릭터 일관성·인쇄 |
| `/audit:sound-design` | 소리만으로 세계관이 느껴지는가 |
| `/audit:accessibility` | 모든 아이가 사용할 수 있는가 |

### AI
| 커맨드 | 한 줄 |
|---|---|
| `/audit:ai-quality` | 품질이 흔들리는가. **측정 체계가 있는가** |
| `/audit:child-safety` | AI 생성물이 4~8세에게 안전한가. Red-team 실행 |
| `/audit:ai-cost` | 성장하면 비용으로 죽는가 |

### 기술·운영
| 커맨드 | 한 줄 |
|---|---|
| `/audit:production` | 실제 운영에서 망가질 수 있는 모든 것 |
| `/audit:security` | Moat 자산이 유출되는가. Red/Blue Team |
| `/audit:architecture` | 6개월 뒤에도 빠르게 개발할 수 있는가 |
| `/audit:testing` | 고칠 때마다 다른 게 깨지는가 |
| `/audit:data-model` | 스키마가 1년 뒤 제품을 감당하는가 |
| `/audit:scalability` | 10만 명이 와도 버티는가 |
| `/audit:observability` | 장애 시 5분 안에 원인을 아는가 |
| `/audit:analytics` | 우리는 무엇을 모르는가 |

### 컴플라이언스
| 커맨드 | 한 줄 |
|---|---|
| `/audit:privacy` | 아동 개인정보 규제를 지키고 있는가 |
| `/audit:launch` | 스토어 심사를 통과하는가 |

---

## 상황별 추천 세트

| 상황 | 순서 |
|---|---|
| **처음 시작 / 전체 점검** | `north-star` → `product-strategy` → `experience` → `analytics` |
| **출시 D-6주** | `launch` → `privacy` → `child-safety` → `production` → `security` |
| **리텐션이 안 나온다** | `analytics` → `retention` → `child-development` → `story-design` |
| **결제가 안 된다** | `monetization` → `parent-trust` → `growth` |
| **폰에서 이상하다 / 모바일 이탈** | `mobile-flow` → `experience` → `accessibility` |
| **품질이 들쭉날쭉하다** | `ai-quality` → `story-design` → `art-direction` |
| **비용이 무섭다** | `ai-cost` → `scalability` → `architecture` |
| **투자 실사 준비** | `business-strategy` → `north-star` → `security` → `privacy` |
| **개발이 느려졌다** | `architecture` → `testing` → `data-model` |
| **백로그가 감당이 안 된다** | `backlog` → `product-strategy` → `north-star` |
| **AI랑 일하는 게 답답하다** | `ai-workflow` → `backlog` → `testing` |
| **해외 진출 검토** | `global` → `privacy` → `brand-system` |

---

## 원칙

- **한 번에 하나씩.** 감사 하나는 리포트 하나를 낳고, 리포트 하나는 브랜치 하나를 낳는다.
- 감사 결과를 처리하지 않고 다음 감사를 돌리면 리포트만 쌓인다.
- 분기에 한 번 `north-star`를 다시 돌려라. 나머지는 상황이 부를 때.
- **`ai-workflow`는 가장 먼저 돌릴 가치가 있다.** 이걸 고치면 나머지 30개의 실행 품질이 전부 올라간다.
