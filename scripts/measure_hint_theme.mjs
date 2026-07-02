#!/usr/bin/env node
/**
 * 북극성 실측: "힌트만 연속 클릭" 6테마 × 2레벨. 생성된 힌트[0]를 다음 답으로 사용.
 * hint-theme-v2 배포 후 실행해 지표 확인. (프로덕션 직접 호출 = 배포된 게 진실)
 *
 * 실행: BASE_URL=... node scripts/measure_hint_theme.mjs   (기본=프로덕션)
 * 지표(테마·레벨별):
 *   offTheme  — 현실형(family/friendship) 생성문에 판타지어(마법/요정/인어/주문/용/마녀) 등장 수 (0 목표)
 *   fragment  — 힌트가 명사조각("~야"로 끝 + 동사 없음) 비율 (0 목표)
 *   nameBreak — 힌트에 고립된 " 야"(이름 부분제거 깨짐) 수 (0 목표)
 *   formRepeat— 인접 질문 형식(도입 WH) 연속 반복 수 (낮을수록 좋음)
 *   surfaceQ  — C4 표면질문(무슨 색/어떤 모양/어떤 색) 수 (0 유지)
 */
const BASE = process.env.BASE_URL || "https://your-project-ref.supabase.co/functions/v1";
const THEMES = (process.env.THEMES || "adventure,family,friendship,growth,magic,nature").split(",");
const LEVELS = (process.env.LEVELS || "sprout,strong").split(",");

const FANTASY = /(마법|요정|인어|주문|용\b|마녀|유니콘|드래곤|마법사)/;
const SURFACE = /(무슨\s*색|어떤\s*색|어떤\s*모양|무슨\s*모양|몇\s*개)/;
// 힌트 형식(대략 WH/끝맺음) 시그니처 — 인접 반복 측정용
function qFormSig(q) {
  const s = String(q).match(/[^.!?]*[?？][^?？]*$/)?.[0] || q; // 마지막 물음 문장 근사
  if (/어디/.test(s)) return "place";
  if (/누구|누가/.test(s)) return "person";
  if (/무슨\s*일|벌어졌|일어났/.test(s)) return "event";
  if (/발견|뭐가|무엇을?\s*(봤|찾)/.test(s)) return "thing";
  if (/어떤\s*(소리|냄새|느낌)/.test(s)) return "sense";
  if (/무슨\s*말|뭐라고/.test(s)) return "speech";
  if (/어떻게\s*했|무엇을\s*했/.test(s)) return "action";
  if (/할까|갈까|할래/.test(s)) return "choice";
  if (/무슨\s*생각|어떤\s*마음/.test(s)) return "thought";
  if (/만약/.test(s)) return "imagine";
  return "other";
}
function isFragment(h) {
  const t = String(h).trim();
  const hasVerb = /(어|었어|했어|거야|봐|워|줬어|왔어|갔어|겼어|였어|이야기)$/.test(t) || /\s/.test(t) && /(했|었|갔|왔|봐|줬|겼|났|들)/.test(t);
  return /(야|이야)$/.test(t) && !/(했어|였어|이야기)$/.test(t) && !hasVerb;
}

async function post(fn, body) {
  const r = await fetch(`${BASE}/${fn}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) return { __err: `${r.status}` };
  return r.json();
}

async function run(level, theme) {
  const total = level === "sprout" ? 10 : 15;
  const character = { name: level === "sprout" ? "토토" : "별이", description: "아이", personality: "따뜻함", dream: "행복" };
  const prev = []; const forms = []; let offTheme = 0, fragCnt = 0, hintCnt = 0, nameBreak = 0, surfaceQ = 0;
  const noneTheme = theme === "family" || theme === "friendship";
  for (let qn = 1; qn <= total; qn++) {
    const q = await post("story-questions", { previousAnswers: prev, currentQuestionNumber: qn, totalQuestions: total, storyLevel: level, storyTheme: theme, character });
    if (q.__err) { console.log(`${theme}/${level} Q${qn} ERR ${q.__err}`); return null; }
    const question = q.question ?? q.data?.question ?? "";
    const h = await post("story-hints", { currentQuestion: question, previousAnswers: prev, character, storyLevel: level, storyTheme: theme, currentQuestionNumber: qn, totalQuestions: total });
    const list = h.hintsList ?? h.data?.hintsList ?? [];
    const answer = list[0] ?? "(없음)";
    forms.push(qFormSig(question));
    if (SURFACE.test(question)) surfaceQ++;
    if (noneTheme && FANTASY.test(question + " " + list.join(" "))) offTheme++;
    for (const hint of list) { hintCnt++; if (isFragment(hint)) fragCnt++; if (/(^|\s)야($|\s)/.test(hint)) nameBreak++; }
    prev.push({ question, answer });
  }
  let formRepeat = 0; for (let i = 1; i < forms.length; i++) if (forms[i] === forms[i - 1]) formRepeat++;
  return { theme, level, offTheme, fragment: `${fragCnt}/${hintCnt}`, nameBreak, formRepeat, surfaceQ };
}

(async () => {
  console.log(`# hint-theme 실측 | ${BASE} | ${new Date().toISOString()}`);
  console.log("theme\tlevel\toffTheme\tfragment\tnameBreak\tformRepeat\tsurfaceQ");
  for (const level of LEVELS) for (const theme of THEMES) {
    const m = await run(level, theme);
    if (m) console.log(`${m.theme}\t${m.level}\t${m.offTheme}\t${m.fragment}\t${m.nameBreak}\t${m.formRepeat}\t${m.surfaceQ}`);
  }
})();
