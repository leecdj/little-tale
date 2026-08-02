# 2026-08-03 — 백로그 리프레시 종결 2건 (backlog)

백로그 리프레시 감사(`docs/audits/2026-08-03-backlog.md`)에서 좀비 판정으로 닫음.

- **[안정] 이미지 예산이 실패한 시도까지 세는 것** — PR #811 머지(`a46d800b`)로 이미 해소.
  storyId 예산이 시도가 아니라 **성공**을 세도록 수정 — 외부 장애(429 폭주) 후에도 같은 책이
  재개된다. NOW에 남아 있던 것은 타 세션 작업의 BACKLOG 미반영.
- **[정리] 8/1 Actions 리셋 후 CI·deploy-reminder 재가동 확인** — 실측 종결(PR 없음, 확인 작업).
  `gh run list` 최근 런 전부 `completed/success`, 러너 배정 정상. 원격 안전망(CI 하드게이트 +
  deploy-reminder) 복구 확인.
