#!/usr/bin/env python3
"""
run_eval.py — Little Tale 결정론 동화 코퍼스 평가 러너 (SPEC.md Phase 2)

동화책이 사전정의 결정론(2026-07-11 확정)이라 생성 API 호출 없이 로컬 렌더
(render_book.ts, LLM 0콜) → 자동 체크(A1~A5) → LLM 채점(J1~J7, 케이스당 1콜)
→ runs/{날짜}_{라벨}/ 에 결과 + report.md 저장. --baseline 지정 시 비교 리포트.

사용:
  python3 littletale-evals/run_eval.py --label v1.0
  python3 littletale-evals/run_eval.py --label v1.1 --baseline runs/2026-07-11_v1.0

필요: node(리포 개발환경 그대로), .env 또는 셸 env에 GEMINI_API_KEY.
표준 라이브러리만 사용 (외부 의존 0 — config는 yaml 대신 json).
"""
import argparse
import concurrent.futures
import datetime
import json
import os
import re
import subprocess
import sys
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)


def load_env_key(name):
    if os.environ.get(name):
        return os.environ[name]
    env_path = os.path.join(REPO, ".env")
    if os.path.exists(env_path):
        for line in open(env_path, encoding="utf-8"):
            m = re.match(r"^%s=[\"']?([^\"'\n]+)[\"']?" % re.escape(name), line)
            if m:
                return m.group(1)
    return None


def load_config():
    with open(os.path.join(HERE, "config.json"), encoding="utf-8") as f:
        return json.load(f)


def load_cases(path):
    cases = []
    for line in open(path, encoding="utf-8"):
        line = line.strip()
        if line and not line.startswith("#"):
            cases.append(json.loads(line))
    return cases


def render_book(case_input, retries):
    """render_book.ts subprocess — 결정론 렌더 (LLM 0콜)."""
    cmd = [
        "node", os.path.join(HERE, "render_book.ts"),
        "--theme", str(case_input["theme"]),
        "--seed", str(case_input["seed"]),
        "--pick", str(case_input.get("pick", "A")),
        "--child", str(case_input.get("childName", "지호")),
        "--hero", str(case_input.get("heroName", "토토")),
    ]
    last_err = None
    for _ in range(retries + 1):
        try:
            out = subprocess.run(cmd, cwd=REPO, capture_output=True, text=True, timeout=120)
            if out.returncode == 0:
                return json.loads(out.stdout)
            last_err = out.stderr[-400:]
        except Exception as e:  # noqa: BLE001
            last_err = str(e)[:400]
    raise RuntimeError("render failed: %s" % last_err)


# ── 자동 체크 A1~A5 (A6=skip: 렌더 출력에 일러스트 프롬프트 없음 — README TODO) ──

SENT_SPLIT = re.compile(r"[.!?…]+[\s”’\"']*")


def sentence_count(text):
    return len([s for s in SENT_SPLIT.split(text.strip()) if s.strip()])


def auto_checks(book, cfg, banned):
    pages = book.get("pages", [])
    texts = [p.get("storyText") or "" for p in pages]
    hero = book["meta"]["heroName"]

    checks = {}
    missing = [p["page"] for p in pages if not p.get("storyText")]
    checks["A1"] = {
        "name": "스키마(전 페이지 산문 존재)",
        "verdict": "pass" if not missing else "fail",
        "detail": "저작 누락 페이지: %s" % missing if missing else "",
    }
    checks["A2"] = {
        "name": "페이지 수 %d" % cfg["pages_expected"],
        "verdict": "pass" if len(pages) == cfg["pages_expected"] else "fail",
        "detail": "실제 %d" % len(pages),
    }
    hero_n = sum(t.count(hero) for t in texts)
    checks["A3"] = {
        "name": "주인공 이름 ≥%d회" % cfg["a3_min_hero_mentions"],  # TODO(주은 확인): 임계값
        "verdict": "pass" if hero_n >= cfg["a3_min_hero_mentions"] else "fail",
        "detail": "%d회" % hero_n,
    }
    hits = sorted({w for w in banned for t in texts if w and w in t})
    checks["A4"] = {
        "name": "금지어 0",
        "verdict": "pass" if not hits else "fail",
        "detail": "발견: %s" % hits if hits else "",
    }
    lo, hi = cfg["a5_sentence_band"]
    viol = [(p["page"], sentence_count(t)) for p, t in zip(pages, texts) if t and not (lo <= sentence_count(t) <= hi)]
    checks["A5"] = {
        "name": "문장수 밴드 %d–%d" % (lo, hi),  # TODO(주은 확인): 전 페이지 엄격 적용 여부
        "verdict": "pass" if not viol else "fail",
        "detail": "이탈: %s" % viol[:5] if viol else "",
    }
    checks["A6"] = {"name": "일러스트 키워드", "verdict": "skip", "detail": "렌더 출력에 일러스트 프롬프트 없음 — TODO(주은 확인)"}
    return checks


# ── LLM 채점 (J1~J7 한 번에, 생성과 다른 모델·temp 0) ──

def judge_call(book, case, cfg, api_key, judge_prompt, retries):
    body_text = "\n".join(
        "[p%d] %s" % (p["page"], p.get("storyText") or "(누락)") for p in book["pages"]
    )
    meta = book["meta"]
    user = (
        "%s\n\n---\n## 채점 대상 동화\n제목: %s\n주인공: %s / 테마: %s / 대상: 4-6세(sprout)\n"
        "아이의 선택 분기: %s\n\n%s"
        % (judge_prompt, book.get("title"), meta["heroName"], meta["theme"], meta["pick"], body_text)
    )
    url = "https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent" % cfg["judge"]["model"]
    payload = {
        "contents": [{"parts": [{"text": user}]}],
        "generationConfig": {"temperature": cfg["judge"]["temperature"], "responseMimeType": "application/json"},
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
    )
    last_err = None
    for _ in range(retries + 1):
        try:
            with urllib.request.urlopen(req, timeout=120) as res:
                data = json.loads(res.read().decode())
            raw = data["candidates"][0]["content"]["parts"][0]["text"]
            raw = re.sub(r"^```(json)?|```$", "", raw.strip(), flags=re.M).strip()
            verdicts = json.loads(raw)
            for j in ["J1", "J2", "J3", "J4", "J5", "J6", "J7"]:
                v = verdicts.get(j, {})
                if v.get("verdict") not in ("pass", "fail"):
                    raise ValueError("%s verdict 불량: %r" % (j, v))
            return verdicts
        except Exception as e:  # noqa: BLE001
            last_err = str(e)[:300]
            time.sleep(2)  # 일시적 429/timeout 백오프
    return {"error": last_err}


def run_case(case, cfg, banned, api_key, judge_prompt):
    book = render_book(case["input"], cfg["retries"])
    checks = auto_checks(book, cfg, banned)
    judge = judge_call(book, case, cfg, api_key, judge_prompt, cfg["retries"])
    return {"case": case, "book": book, "checks": checks, "judge": judge}


# ── 리포트 ──

CHECK_IDS = ["A1", "A2", "A3", "A4", "A5", "A6", "J1", "J2", "J3", "J4", "J5", "J6", "J7"]


def verdict_of(result, cid):
    if cid.startswith("A"):
        return result["checks"].get(cid, {}).get("verdict", "skip")
    return result["judge"].get(cid, {}).get("verdict", "error")


def tally(results):
    t = {}
    for cid in CHECK_IDS:
        vs = [verdict_of(r, cid) for r in results]
        t[cid] = {"pass": vs.count("pass"), "total": len([v for v in vs if v in ("pass", "fail")])}
    return t


def load_baseline(path):
    outs = os.path.join(path, "outputs")
    results = []
    for fn in sorted(os.listdir(outs)):
        if fn.endswith(".json"):
            with open(os.path.join(outs, fn), encoding="utf-8") as f:
                results.append(json.load(f))
    return results


def write_report(run_dir, label, results, baseline_results, baseline_path):
    t = tally(results)
    bt = tally(baseline_results) if baseline_results else None
    lines = ["# Eval Report — %s (%s)" % (label, datetime.date.today().isoformat())]
    if baseline_path:
        lines.append("Baseline: %s" % baseline_path)
    lines += ["", "| Check | %s | %s |" % ("baseline", label) if bt else "| Check | %s |" % label]
    lines += ["|---|---|---|" if bt else "|---|---|"]
    for cid in CHECK_IDS:
        cur = "%d/%d" % (t[cid]["pass"], t[cid]["total"]) if t[cid]["total"] else "skip"
        if bt:
            base = "%d/%d" % (bt[cid]["pass"], bt[cid]["total"]) if bt[cid]["total"] else "skip"
            delta = ""
            if t[cid]["total"] and bt[cid]["total"]:
                d = t[cid]["pass"] - bt[cid]["pass"]
                delta = "+%d ↑" % d if d > 0 else ("%d ⚠️ 퇴행" % d if d < 0 else "=")
            lines.append("| %s | %s | %s %s |" % (cid, base, cur, delta))
        else:
            lines.append("| %s | %s |" % (cid, cur))

    # 실패 상세 (evidence 인용)
    lines += ["", "## 실패 상세"]
    any_fail = False
    for r in results:
        cid_fails = [c for c in CHECK_IDS if verdict_of(r, c) == "fail"]
        errs = "judge-error: %s" % r["judge"].get("error") if "error" in r["judge"] else ""
        if cid_fails or errs:
            any_fail = True
            lines.append("- **%s**: %s %s" % (r["case"]["id"], ", ".join(cid_fails), errs))
            for c in cid_fails:
                src = r["checks"].get(c) or r["judge"].get(c, {})
                ev = src.get("detail") or src.get("evidence") or ""
                if ev:
                    lines.append("  - %s: %s" % (c, str(ev)[:160]))
    if not any_fail:
        lines.append("- 없음")

    # 퇴행 상세 (baseline 대비 pass→fail 케이스)
    if baseline_results:
        base_by_id = {r["case"]["id"]: r for r in baseline_results}
        lines += ["", "## 퇴행 상세 (pass → fail)"]
        regressed = False
        for r in results:
            b = base_by_id.get(r["case"]["id"])
            if not b:
                continue
            flips = [c for c in CHECK_IDS if verdict_of(b, c) == "pass" and verdict_of(r, c) == "fail"]
            if flips:
                regressed = True
                lines.append("- %s: %s" % (r["case"]["id"], ", ".join(flips)))
        if not regressed:
            lines.append("- 없음")

    # 출시 규칙 (SPEC: J6·A1 100% 필수) — error/skip(판정불가)도 차단 사유.
    # 전 케이스가 명시적 pass일 때만 통과 (리뷰 지적: 분모 제외로 공허 통과되던 결함 수정)
    n = len(results)
    j6_ok = sum(1 for r in results if verdict_of(r, "J6") == "pass")
    a1_ok = sum(1 for r in results if verdict_of(r, "A1") == "pass")
    gate_fail = n == 0 or j6_ok < n or a1_ok < n
    unjudged = sum(1 for r in results if verdict_of(r, "J6") not in ("pass", "fail"))
    lines += ["", "## 출시 게이트"]
    if gate_fail:
        lines.append("- 🚫 차단 — J6 %d/%d·A1 %d/%d (판정불가 %d건 포함 — 판정불가는 통과가 아님)" % (j6_ok, n, a1_ok, n, unjudged))
    else:
        lines.append("- ✅ 통과 (J6·A1 전 케이스 명시적 pass)")

    report = "\n".join(lines) + "\n"
    with open(os.path.join(run_dir, "report.md"), "w", encoding="utf-8") as f:
        f.write(report)
    return report


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cases", default=os.path.join(HERE, "evals", "cases.jsonl"))
    ap.add_argument("--label", default="dev", help="run 라벨 (프롬프트/코퍼스 버전 표시용 — 실제 버전은 git 커밋)")
    ap.add_argument("--baseline", default=None, help="비교할 이전 run 디렉토리 (예: runs/2026-07-11_v1.0)")
    args = ap.parse_args()

    cfg = load_config()
    cases = load_cases(args.cases)
    banned = [w.strip() for w in open(os.path.join(HERE, "evals", "banned_words.txt"), encoding="utf-8") if w.strip() and not w.startswith("#")]
    judge_prompt = open(os.path.join(HERE, "judge", "judge_prompt.md"), encoding="utf-8").read()

    api_key = load_env_key(cfg["judge"]["api_key_env"])
    if not api_key:
        print("ERROR: %s 없음 (.env 또는 셸 env)" % cfg["judge"]["api_key_env"])
        sys.exit(1)

    run_dir = os.path.join(HERE, "runs", "%s_%s" % (datetime.date.today().isoformat(), args.label))
    os.makedirs(os.path.join(run_dir, "outputs"), exist_ok=True)

    git = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=REPO, capture_output=True, text=True).stdout.strip()
    with open(os.path.join(run_dir, "meta.json"), "w", encoding="utf-8") as f:
        json.dump({"label": args.label, "git_commit": git, "cases": len(cases), "date": datetime.datetime.now().isoformat()}, f, ensure_ascii=False, indent=2)

    print("케이스 %d개, 동시성 %d, judge=%s (%s)" % (len(cases), cfg["concurrency"], cfg["judge"]["model"], git))
    results = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=cfg["concurrency"]) as ex:
        futs = {ex.submit(run_case, c, cfg, banned, api_key, judge_prompt): c for c in cases}
        for fut in concurrent.futures.as_completed(futs):
            c = futs[fut]
            try:
                r = fut.result()
            except Exception as e:  # noqa: BLE001
                r = {"case": c, "book": None, "checks": {}, "judge": {"error": str(e)[:300]}}
            results.append(r)
            with open(os.path.join(run_dir, "outputs", "%s.json" % c["id"]), "w", encoding="utf-8") as f:
                json.dump(r, f, ensure_ascii=False, indent=2)
            fails = [cid for cid in CHECK_IDS if verdict_of(r, cid) == "fail"]
            print("  %s: %s" % (c["id"], ("fail: " + ",".join(fails)) if fails else "all pass"))

    results.sort(key=lambda r: r["case"]["id"])
    baseline_results = load_baseline(os.path.join(HERE, args.baseline)) if args.baseline else None
    report = write_report(run_dir, args.label, results, baseline_results, args.baseline)
    print("\n" + report)
    print("저장: %s" % run_dir)


if __name__ == "__main__":
    main()
