# 개발 원칙 (Principles)

> **성격:** 라우터. 이 프로젝트가 문서·지식·작업을 다루는 철학의 **권위는 second brain canon에 있다.**
> **원칙은 canon(왜), 현재 구현(어떻게)은 [docs/WORKFLOW.md](WORKFLOW.md).** 둘을 섞지 않는다.
>
> **2026-08-08 이관.** P0~P7 본문은 `~/dev/second-brain-knowledge/canon/ai-native-dev/` 로 승격됐다.
> 여러 레포가 같은 원칙을 복제하고 있었고(이 레포 · little-tale-marketing), 그 자체가 P2 위반이었다.
> **원칙을 고칠 일이 있으면 canon에서 고친다.** 여기 사본을 만들지 않는다.

---

## P0~P7 — canon 매핑

| | 원칙 | canon 노트 |
|---|---|---|
| **P0** | 정확성은 사람의 규율이 아니라 시스템 구조가 유지한다 | `principle-structure-over-discipline.md` |
| **P1** | 진실이 이미 있는 곳(코드·기록)을 산문으로 복제하지 않는다 | `principle-no-prose-duplication.md` |
| **P2** | 하나의 사실·규칙·결정은 한 곳에서만 권위를 가진다 | `principle-single-authority.md` |
| **P3** | 항상 참조되는 맥락은 최소만 담고 안정적이다 | `principle-minimal-always-on-context.md` |
| **P4** | 모든 문서는 외부 맥락 없이 자신의 지위를 밝힌다 | `principle-self-declaring-status.md` |
| **P5** | 결정은 불변으로 남고, 바뀌면 새 기록이 명시적으로 대체한다 | `principle-immutable-decisions.md` |
| **P6** | 모든 산출물은 생애가 끝날 때 운명이 정해진다 | `principle-artifact-fate.md` |
| **P7** | 가치를 잃은 것은 유지하지 않고 제거한다 | `principle-remove-dead-weight.md` |

경로: `~/dev/second-brain-knowledge/canon/ai-native-dev/<위 파일명>`
원격: <https://github.com/2ENTP/second-brain-knowledge>

각 노트는 **원칙 · 왜 · 위반 신호 · 적용 범위**를 담는다.
`P0`은 이 레포의 훅(`block-main-commit.sh` 등)과 second brain의 검증기·백프레셔 설계 근거이기도 하다.

---

> 이 원칙을 *어떻게* 지키는지(문서 배치·작업 순서·강제 지점)는 [docs/WORKFLOW.md](WORKFLOW.md)에 있다.
