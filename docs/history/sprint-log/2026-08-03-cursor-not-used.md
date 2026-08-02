# 2026-08-03 — Cursor 미사용 확정, 지시 자산 정합화 (정리)

편집장 확답 "커서 안 써"(2026-08-03 00:25)로 종결. PR #837(백로그 리프레시 브랜치)에 포함.

- 커널 작업 원칙 1에서 Cursor Agent 역할 배정 삭제 (미사용 도구가 역할을 갖고 있으면
  무규칙 세션 유입 경로가 된다 — `docs/audits/2026-07-30-ai-workflow.md` §A 지적).
- `.cursor/commands/` 32파일 삭제 — 검증: `.claude/commands/audit/`와 내용 동일 미러
  (차이는 프론트매터 포맷뿐, 고유 내용 0)라 유실 없음.
- 확인법 통과: `ls AGENTS.md .cursorrules .cursor` → 전부 없음 = "안 쓴다" 결정과 일치.
