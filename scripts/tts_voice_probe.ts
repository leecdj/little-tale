/**
 * tts_voice_probe.ts — **그 언어를 읽을 배우를 고른다.** 1125명을 사람이 듣지 않게.
 *
 * ## 🔴 지금은 **쓰지 않는다** — 영어는 한국어 배우로 확정됐다 (편집장 2026-08-23)
 * "한국어 배우가 다른 나라 언어도 쓸 수 있으면 동일한 배우를 쓴다." 근거·실측은
 * `_shared/tts/personas.ts`의 `VOICE_BY_LANG` 주석. **이 스크립트는 그 결정이 뒤집히거나
 * ja·zh를 열 때를 위해 남긴다** — 한국어 배우가 일본어·중국어를 읽는지는 따로 재야 한다.
 * 아래는 그 결정이 나오기까지의 경위이자, 다시 돌릴 때의 사용법이다.
 *
 * ## 왜 만들었나 (2026-08-23)
 * 영어 책이 라이브인데 읽는 배우가 한국어 배우다. `language:"eng"`를 보내는 배선은 끝났지만
 * (#1258) **그것만으로는 안 고쳐진다는 걸 실측했다** — 우리 배우 5명을 kor/eng로 각각 읽혀
 * 되받아적었더니 이름 보존이 2/10 → 1/10, 사실상 잡음이었다. 언어 플래그가 아니라 배우가 문제다.
 *
 * ## Typecast API가 알려주지 않는 것 (실측 2026-08-23)
 * `GET /v1/voices` = 1125명. 필드는 `voice_id·voice_name·model·emotions·voice_type` **다섯 개뿐**이고
 * **언어도 성별도 나이도 없다.** `?language=eng`는 무시된다(1125 그대로). `?model=`만 먹는다(ssfm-v30 = 590).
 * 개별 조회(`/v1/voices/{id}`)도 같은 다섯 필드다. → **소리를 내 보는 것 말고 아는 방법이 없다.**
 *
 * ## 그래서 세 단계로 좁힌다 — 추측은 좁히기에만 쓰고, 판정은 측정으로 한다
 *
 * ① **이름으로 1차 후보** (추측 · 기각용 아님)
 *    "Sanghyun"은 한국어, "Yui Sato"는 일본어, "Callum"은 영어일 공산이 크다. LLM 한 번으로 590명을
 *    가른다. 이건 **비용을 아끼려는 체이지 판정이 아니다** — 여기서 걸러진 사람이 영어를 잘할 수도 있다.
 *    그래서 걸러진 수를 리포트에 적는다(안 보이면 "전수 봤다"로 읽힌다).
 *
 * ② **판별 문장으로 영어 원어민성 측정** (측정)
 *    한국어 화자가 반드시 걸리는 음소만 모은 문장 하나를 읽히고 Whisper로 되받아적어 WER을 잰다:
 *    th(three) · r/l(rabbits·laughed·river) · f/v(fresh·brave) · 자음군(three·brave·fresh).
 *    ⚠️ **고유명으로 채점하지 않는다.** 처음엔 "Byeoli"가 전사에 살아남는지로 채점했는데,
 *    "Beoli"·"Beoly"는 **맞게 읽은 걸 Whisper가 다르게 적은 것**이었다. 없는 이름의 철자는
 *    발음의 프록시가 못 된다. 실재하는 낱말로만 잰다.
 *
 * ③ **기본주파수(F0) 측정으로 페르소나 띠 배정** (측정)
 *    ffmpeg로 PCM을 풀어 자기상관으로 F0 중앙값을 잰다. 우리 배우로 **검교정된** 값이라
 *    기준이 문헌이 아니라 이 서비스다:
 *      child 296 · mom 229 · grandma 190 · dad 113 · grandpa 104 (Hz, 2026-08-23 실측)
 *    ⚠️ **검교정은 후보와 똑같은 조건에서 잰다.** 처음엔 우리 배우를 각자의 페르소나 설정
 *    (grandpa=`toneup`, tempo 0.9)으로 쟀는데 `toneup`이 grandpa를 104 → **182Hz로 부풀려**
 *    "노인 남녀는 F0로 안 갈린다"는 엉뚱한 결론이 나왔다. `normal`·1.0으로 다시 재니 갈렸다.
 *    🔴 F0가 못 가르는 건 성별이 아니라 **나이**다 — dad 113 vs grandpa 104는 9Hz 차이라
 *    기계에겐 같은 사람이다. 그건 귀의 몫이고, 이 스크립트는 후보를 줄일 뿐이다.
 *
 * 사람은 마지막에 페르소나당 몇 개만 듣는다. 기계는 **기각만** 하고 채택은 사람이 한다.
 *
 * 준비물: `.env`의 `TYPECAST_API_KEY`(Supabase 시크릿엔 해시로만 있어 못 되읽는다) · `OPENAI_API_KEY` · ffmpeg
 * 사용:  node scripts/tts_voice_probe.ts eng [--top 5] [--limit 40]
 * 산출:  <out>/report.md + <out>/{persona}/{voice_name}.mp3
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { PERSONAS, PERSONA_VOICE, type Persona } from "../supabase/functions/_shared/tts/personas.ts";

const VOICES = "https://api.typecast.ai/v1/voices";
const SPEAK = "https://api.typecast.ai/v1/text-to-speech";
const MODEL = "ssfm-v30";

/** 언어별 판별 재료. 새 언어를 열 때 여기부터 채운다. */
const PROBE = {
  eng: {
    /** 한국어 화자가 반드시 걸리는 음소만 모았다. **실재하는 낱말**이어야 WER이 뜻을 갖는다. */
    shibboleth: "Three brave rabbits laughed by the fresh river.",
    /** 최종 후보에게 들려줄 실제 책 문장 — 아이가 지은 이름이 어떻게 들리는지는 사람이 듣는다. */
    passage: 'Dangdang wagged his tail on the sofa. Byeoli hugged him tight and whispered, "Tomorrow is your birthday!"',
    whisper: "en",
    /** 이름에서 이 지역으로 추정된 배우만 1차 후보. */
    nameCode: "en",
  },
} as const;

/** 우리 배우로 검교정된 페르소나별 F0 목표(Hz)와 허용폭. 문헌값이 아니라 이 서비스의 실측이다. */
const F0_TARGET: Record<Persona, { hz: number; tol: number }> = {
  child: { hz: 296, tol: 50 },
  mom: { hz: 229, tol: 30 },
  grandma: { hz: 190, tol: 25 },
  dad: { hz: 113, tol: 27 },
  grandpa: { hz: 104, tol: 27 },
};

function loadKey(name: string): string | undefined {
  if (process.env[name]) return process.env[name];
  if (existsSync(".env")) {
    for (const line of readFileSync(".env", "utf8").split("\n")) {
      const m = line.match(new RegExp(`^${name}=["']?([^"'\n]+)["']?`));
      if (m) return m[1];
    }
  }
  return undefined;
}

const argv = process.argv.slice(2);
const num = (flag: string, dflt: number) => {
  const i = argv.indexOf(flag);
  return i >= 0 ? Number(argv[i + 1]) : dflt;
};
const lang = (argv.find((a) => !a.startsWith("--")) ?? "eng") as keyof typeof PROBE;
const TOP = num("--top", 5);
const LIMIT = num("--limit", Infinity);
const probe = PROBE[lang];
if (!probe) { console.error(`판별 재료가 없는 언어: ${lang} — PROBE에 먼저 채울 것`); process.exit(1); }

const TC = loadKey("TYPECAST_API_KEY");
const OA = loadKey("OPENAI_API_KEY");
if (!TC) {
  console.error(
    "TYPECAST_API_KEY 없음 — Supabase 시크릿엔 해시로만 있어 로컬에서 못 읽는다.\n" +
    "  Typecast 콘솔에서 키를 복사해 .env에 `TYPECAST_API_KEY=…` 한 줄로 넣어 주세요(.env는 git 추적 안 함).",
  );
  process.exit(1);
}
if (!OA) { console.error("OPENAI_API_KEY 없음 — 전사 채점을 못 한다"); process.exit(1); }
try { execFileSync("ffmpeg", ["-version"], { stdio: "ignore" }); }
catch { console.error("ffmpeg 없음 — F0를 못 잰다. `brew install ffmpeg`"); process.exit(1); }

const OUT = `${process.env.SCRATCH_DIR ?? "."}/tts-probe-${lang}`;
mkdirSync(`${OUT}/clips`, { recursive: true });

interface Voice { voice_id: string; voice_name: string; model: string }

async function roster(): Promise<Voice[]> {
  const r = await fetch(`${VOICES}?model=${MODEL}`, { headers: { "X-API-KEY": TC! } });
  if (!r.ok) throw new Error(`voices ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  const rows: Voice[] = Array.isArray(j) ? j : (j.voices ?? j.data ?? []);
  if (!rows.length) throw new Error(`배우 목록이 비었다 — 응답 모양 확인:\n${JSON.stringify(j).slice(0, 400)}`);
  return rows.filter((v) => v.model === MODEL);
}

/** ① 이름으로 1차 후보. **추측이다** — 좁히기에만 쓰고 리포트에 몇 명을 접었는지 적는다. */
async function shortlistByName(all: Voice[]): Promise<Set<string>> {
  const names = [...new Set(all.map((v) => v.voice_name))];
  const keep = new Set<string>();
  const SYS = `You are given voice-actor stage names from a Korean TTS company's multilingual roster.
From the name alone, judge the MOST LIKELY native language of that actor.
Codes: "en" (Anglophone), "ko" (Korean), "ja" (Japanese), "zh" (Chinese), "eu" (other European), "other".
Korean romanisations (Sanghyun, Jungsook, Woony, Mongsil, Gowoon) are "ko" even when playful.
Full Japanese names (Yui Sato, Kenta Yoshida) are "ja". Italian/French/Spanish/German given names are "eu".
Return ONLY JSON: {"<name>": "<code>", ...} covering every name given.`;
  for (let i = 0; i < names.length; i += 150) {
    const batch = names.slice(i, i + 150);
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${OA}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4o", temperature: 0, response_format: { type: "json_object" },
        messages: [{ role: "system", content: SYS }, { role: "user", content: batch.join("\n") }],
      }),
    });
    if (!r.ok) throw new Error(`이름 분류 실패 ${r.status}`);
    const got = JSON.parse((await r.json()).choices[0].message.content) as Record<string, string>;
    for (const [n, code] of Object.entries(got)) if (code === probe.nameCode) keep.add(n);
  }
  return keep;
}

async function speak(voiceId: string, text: string, path: string): Promise<string | null> {
  if (existsSync(path)) return null;
  const r = await fetch(SPEAK, {
    method: "POST",
    headers: { "X-API-KEY": TC!, "Content-Type": "application/json" },
    body: JSON.stringify({
      voice_id: voiceId, text, model: MODEL, language: lang,
      output: { audio_format: "mp3", audio_tempo: 1.0, audio_pitch: 0, volume: 100 },
      prompt: { emotion_preset: "normal" },
    }),
  });
  if (!r.ok) return `${r.status} ${(await r.text()).slice(0, 100)}`;
  writeFileSync(path, Buffer.from(await r.arrayBuffer()));
  return null;
}

async function hear(path: string): Promise<string> {
  const form = new FormData();
  form.append("file", new Blob([readFileSync(path)]), "a.mp3");
  form.append("model", "whisper-1");
  form.append("language", probe.whisper);
  const r = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST", headers: { Authorization: `Bearer ${OA}` }, body: form,
  });
  return r.ok ? ((await r.json()).text ?? "").trim() : "";
}

/** 낱말 단위 편집거리 / 기준 낱말 수. 0이면 완벽 전사. */
function wordErrorRate(ref: string, got: string): number {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, " ").split(/\s+/).filter(Boolean);
  const A = norm(ref), B = norm(got);
  if (!A.length) return 1;
  const d = Array.from({ length: A.length + 1 }, (_, i) => [i, ...new Array(B.length).fill(0)]);
  for (let j = 0; j <= B.length; j++) d[0][j] = j;
  for (let i = 1; i <= A.length; i++)
    for (let j = 1; j <= B.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1));
  return d[A.length][B.length] / A.length;
}

/**
 * 기본주파수 중앙값(Hz). ffmpeg로 8kHz 모노 PCM을 풀고 유성 구간만 자기상관한다.
 * 문헌 기준이 아니라 **우리 배우로 검교정**된 값과 비교하려는 것이므로 절대 정확도보다
 * 같은 방법으로 잰다는 점이 중요하다.
 */
function fundamentalHz(path: string): number | null {
  const raw = execFileSync("ffmpeg", ["-v", "quiet", "-i", path, "-ac", "1", "-ar", "8000", "-f", "s16le", "-"],
    { maxBuffer: 64 << 20 });
  const s = new Int16Array(raw.buffer, raw.byteOffset, raw.length >> 1);
  const SR = 8000, W = 512, HOP = 256, LO = Math.floor(SR / 400), HI = Math.floor(SR / 70);
  const found: number[] = [];
  for (let st = 0; st + W < s.length; st += HOP) {
    let energy = 0, mean = 0;
    for (let i = 0; i < W; i++) { energy += s[st + i] * s[st + i]; mean += s[st + i]; }
    if (energy / W < 2_000_000) continue; // 무성·묵음
    mean /= W;
    let r0 = 0;
    for (let i = 0; i < W; i++) { const v = s[st + i] - mean; r0 += v * v; }
    if (!r0) continue;
    let best = 0, bestLag = 0;
    for (let lag = LO; lag < HI; lag++) {
      let c = 0;
      for (let i = 0; i + lag < W; i += 2) c += (s[st + i] - mean) * (s[st + i + lag] - mean);
      c = (c * 2) / r0;
      if (c > best) { best = c; bestLag = lag; }
    }
    if (best > 0.35 && bestLag) found.push(SR / bestLag);
  }
  if (found.length < 5) return null;
  found.sort((a, b) => a - b);
  return Math.round(found[found.length >> 1]);
}

// ── 실행 ──
const all = await roster();
const keep = await shortlistByName(all);
const cands = all.filter((v) => keep.has(v.voice_name)).slice(0, LIMIT);
console.log(`${MODEL} ${all.length}명 → 이름으로 ${cands.length}명 (접은 ${all.length - cands.length}명은 안 들어봤다)`);

type Scored = Voice & { wer: number; f0: number | null; heard: string; err?: string };
const scored: Scored[] = [];
const CONC = 6;
for (let i = 0; i < cands.length; i += CONC) {
  const batch = await Promise.all(cands.slice(i, i + CONC).map(async (v): Promise<Scored> => {
    const path = `${OUT}/clips/${v.voice_id}.mp3`;
    const err = await speak(v.voice_id, probe.shibboleth, path);
    if (err) return { ...v, wer: 1, f0: null, heard: "", err };
    const heard = await hear(path);
    let f0: number | null = null;
    try { f0 = fundamentalHz(path); } catch { /* 측정 실패는 null로 남긴다 */ }
    return { ...v, heard, wer: +wordErrorRate(probe.shibboleth, heard).toFixed(3), f0 };
  }));
  scored.push(...batch);
  process.stdout.write(`\r  ${Math.min(i + CONC, cands.length)}/${cands.length}`);
}
console.log("");

const failed = scored.filter((s) => s.err);
const usable = scored.filter((s) => !s.err && s.f0 !== null);

/** 페르소나별로 «영어를 정확히 읽고(WER) 그 음역대인(F0)» 배우 상위 TOP명. */
const picks: Record<Persona, Scored[]> = {} as Record<Persona, Scored[]>;
for (const p of PERSONAS) {
  const { hz, tol } = F0_TARGET[p];
  picks[p] = usable
    .filter((s) => Math.abs(s.f0! - hz) <= tol)
    .sort((a, b) => a.wer - b.wer || Math.abs(a.f0! - hz) - Math.abs(b.f0! - hz))
    .slice(0, TOP);
}

// 최종 후보에게만 실제 책 문장을 읽힌다 — 사람이 들을 파일.
for (const p of PERSONAS) {
  mkdirSync(`${OUT}/${p}`, { recursive: true });
  for (const v of picks[p]) {
    const safe = v.voice_name.replace(/[^\w가-힣-]+/g, "_");
    await speak(v.voice_id, probe.passage, `${OUT}/${p}/${safe}.mp3`);
  }
}

const md = [
  `# ${lang} 배우 후보`,
  "",
  `${MODEL} 전수 **${all.length}명** → 이름으로 **${cands.length}명** → 소리로 측정 **${usable.length}명**` +
  `${failed.length ? ` (합성 실패 ${failed.length}명)` : ""}.`,
  `이름 단계에서 **${all.length - cands.length}명은 안 들어봤다** — 추측으로 접은 것이니 후보가 부실하면 여기부터 넓힌다.`,
  "",
  `판별 문장: \`${probe.shibboleth}\` — WER 0 = 완벽 전사.`,
  `F0 기준은 우리 배우 실측: ` + PERSONAS.map((p) => `${p} ${F0_TARGET[p].hz}`).join(" · ") + " Hz.",
  "",
  "🔴 **F0는 성별을 가르고 나이는 못 가른다**(dad 113 · grandpa 104 = 9Hz). 나이 판정은 듣고 정해 주세요.",
  "",
  ...PERSONAS.flatMap((p) => [
    `## ${p} — 목표 ${F0_TARGET[p].hz}±${F0_TARGET[p].tol}Hz (현재 배우 \`${PERSONA_VOICE[p].actorId}\`)`,
    "",
    "| 배우 | F0 | WER | 되받아적힌 판별 문장 |",
    "|---|---|---|---|",
    ...(picks[p].length
      ? picks[p].map((v) => `| **${v.voice_name}** \`${v.voice_id}\` | ${v.f0} | ${v.wer} | ${v.heard.replace(/\|/g, "/")} |`)
      : ["| — | | | 그 음역대에 후보가 없다 — `--limit`을 늘리거나 이름 단계를 넓힐 것 |"]),
    "",
    `mp3: \`${OUT}/${p}/\` — 책 문장(\`${probe.passage.slice(0, 40)}…\`)을 읽은 것`,
    "",
  ]),
  "고른 배우는 `personas.ts`의 `VOICE_BY_LANG`에 넣고,",
  "`ttsHelpers.ts`의 `LANG_VOICE_VER`를 **함께 범프**한다 — 안 하면 그 사이 캐시된 mp3가 구 목소리를 영영 서빙한다.",
].join("\n");
writeFileSync(`${OUT}/report.md`, md + "\n");
console.log(`저장: ${OUT}/report.md`);
for (const p of PERSONAS) console.log(`  ${p.padEnd(8)} 후보 ${picks[p].length}명`);
