# littletale-evals — 결정론 동화 코퍼스 평가 러너

동화책 품질 성적표를 뽑는 독립 도구. **서비스 코드와 결합 0** — 폴더째 지워도 제품에 영향 없음.

## 실행

```bash
# 리포 루트 어디서든 (node + python3 + .env의 GEMINI_API_KEY 필요)
python3 littletale-evals/run_eval.py --label v1.0

# 코퍼스(저작 문구) 수정 후 비교
python3 littletale-evals/run_eval.py --label v1.1 --baseline runs/2026-07-11_v1.0
```

결과: `littletale-evals/runs/{날짜}_{라벨}/` — 케이스별 JSON + `report.md` (체크별 pass/total, 실패 상세 evidence, baseline 대비 퇴행, 출시 게이트 J6·A1 100%).

비용: **생성 0원** (결정론 로컬 렌더, LLM 0콜) + 채점만 Gemini flash — 케이스당 1콜, 실행당 몇십 원.

## 구조

```
render_book.ts     # 결정론 렌더러 (저작 코퍼스 → 20p JSON, gen_book_preview.ts 방식)
run_eval.py        # 러너 — 렌더 → A체크 → LLM 채점 → report (표준 라이브러리만)
config.json        # judge 모델/동시성/임계값 (스펙의 yaml 대신 json — 의존 0)
evals/cases.jsonl  # 케이스 (지금은 형식 예시 3개 — 작성은 주은 담당)
evals/banned_words.txt
judge/judge_prompt.md  # J1~J7 + pass/fail 앵커 + evidence JSON 강제
runs/              # 실행 결과 (gitignore)
```

## SPEC.md 대비 변경점 (승인된 해석 + 2026-07-11 결정론 확정 반영)

1. **평가 대상 = 저작 결정론 코퍼스** (동화·질문 모두 사전정의 확정 — 근거: 20p 전부 저작 시만 로컬 조립하는 freeze 불변식, `companionBookRun.test.ts`·`src/lib/previewAsync.ts` `authoredPagesInRange`) → 생성 API 호출 없이 로컬 렌더. "프롬프트 버전 비교" → "코퍼스(문구) 수정 전/후 비교" (버전 = git 커밋, meta.json에 기록. `prompts/` 폴더 없음).
2. **케이스 축 변경**: input = `{theme, seed, pick(A|B), childName, heroName}` (실스키마 확인 결과 스펙 예시의 age/interests/situation 필드는 실제 시스템에 없음). 민감 케이스(이혼 등)는 해당 없음 — 아이가 자유 상황을 입력하지 않는 구조.
3. A2 페이지 수 = 20 (스펙 예시 10 아님). A5 밴드 = sprout 2–6문장. A6 = v1 스킵(렌더 출력에 일러스트 프롬프트 없음).
4. 채점 = Gemini flash temp0 (생성 저작·질문과 모델 계열 분리).

## TODO(주은 확인)

- [ ] A3 임계값: 주인공 이름 ≥6회가 적절한가 (`config.json a3_min_hero_mentions`)
- [ ] A5 엄격도: 첫 스모크에서 **여러 책의 13페이지가 1문장**으로 걸림 — CLAUDE.md는 "2–6문장(장면 강도에 따라 자유)"라 절정 비트의 의도적 1문장일 수 있음. 밴드 예외 허용할지, 저작을 고칠지 결정 필요
- [ ] `banned_words.txt` 시드 20단어 검토/보강
- [ ] A6(일러스트 키워드) 활성화 여부 — 이미지 프롬프트 조립 단계까지 렌더에 포함할지
- [ ] 채점자 신뢰도 대조 (스펙 Phase 2): 10케이스 직접 채점 vs LLM 채점 일치율 80% 확인

## 💡 개선 아이디어 (스펙 밖 — 구현 안 함)

- **아이(작가) 이름 유출 역체크**: 제품 규칙상 본문에 작가 이름이 나오면 안 됨(`companionBook.ts` 가드) — A체크로 추가하면 실제 인바리언트 검증
- **48권 전수 모드**: 케이스 수동 작성 대신 테마×시드×A/B 자동 열거(--all 플래그)
- **질문 코퍼스 채점 확장**: `scripts/seed_tts_corpus.ts`의 열거기를 재사용해 질문/버블 텍스트에도 J2/J5/J6 적용
