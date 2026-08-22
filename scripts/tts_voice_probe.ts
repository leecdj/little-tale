/**
 * tts_voice_probe.ts — **그 언어를 읽을 배우를 고른다.**
 *
 * ## 왜 필요한가 (2026-08-23)
 * 영어 책이 라이브인데 읽는 목소리는 한국어 배우다. `language:"eng"`를 보내는 것까지는 코드가
 * 하지만(`personas.ts`·`typecastAdapter.ts`), **어느 배우가 영어를 잘 읽는가**는 코드가 못 정한다.
 * 그건 귀의 일이다 — 다만 귀가 40명을 다 들을 필요는 없게 만든다.
 *
 * ## 이 스크립트가 사람 대신 하는 것
 * ① Typecast에서 그 언어를 지원하는 배우를 전수로 받아온다(외우지 않는다 — API가 진실).
 * ② 같은 문장 하나를 전 배우로 합성한다. 문장에는 **아이가 지은 이름 두 개**가 들어간다.
 * ③ 합성된 mp3를 Whisper로 **다시 받아적어** 이름이 살아남았는지 기계로 채점한다.
 *    라이브 실측에서 깨진 지점이 정확히 거기였다: "Dangdang"→"Zhang Dang", "Byeoli"→"Violi".
 *    이름을 못 지키는 배우는 억양을 들을 필요도 없이 탈락이다.
 * ④ 통과한 후보만 `out/` 에 남기고 표로 낸다. 사람은 그 몇 개만 듣고 페르소나에 배정한다.
 *
 * ⚠️ 이건 **프록시가 아니라 계약의 일부**다 — 전사가 맞다고 억양이 좋은 건 아니지만(그건 귀),
 * 전사가 틀리면 그 배우는 어떤 억양이어도 쓸 수 없다. 기계는 기각만 하고 채택은 사람이 한다.
 *
 * 사용:
 *   TYPECAST_API_KEY를 .env에 넣고 (Supabase 시크릿에만 있어 로컬에선 못 읽는다)
 *   node scripts/tts_voice_probe.ts eng
 *   node scripts/tts_voice_probe.ts eng --limit 12   # 비용 아끼며 훑어보기
 *
 * 산출: <scratch>/tts-probe-<lang>/{voiceId}.mp3 + report.md
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";

const ENDPOINT = "https://api.typecast.ai/v1/text-to-speech";
const VOICES = "https://api.typecast.ai/v1/voices";
const MODEL = "ssfm-v30";

/** 후보 판정 문장 — 아이가 지은 이름 둘(고유명)과 평범한 그림책 문장이 함께 있어야 한다. */
const PROBE = {
  eng: {
    text: "Dangdang wagged his tail on the sofa. Byeoli hugged him tight and whispered, “Tomorrow is your birthday!”",
    /** 전사에 반드시 살아남아야 하는 낱말. 하나라도 없으면 기각. */
    mustSurvive: ["Dangdang", "Byeoli"],
    whisperLang: "en",
  },
} as const;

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

const lang = (process.argv[2] ?? "eng") as keyof typeof PROBE;
const limitArg = process.argv.indexOf("--limit");
const LIMIT = limitArg > 0 ? Number(process.argv[limitArg + 1]) : Infinity;
const probe = PROBE[lang];
if (!probe) { console.error(`후보 문장이 없는 언어: ${lang} — PROBE에 먼저 추가할 것`); process.exit(1); }

const TC = loadKey("TYPECAST_API_KEY");
const OA = loadKey("OPENAI_API_KEY");
if (!TC) {
  console.error(
    "TYPECAST_API_KEY 없음. Supabase 시크릿에만 있어 로컬에서 못 읽는다 —\n" +
    "  Typecast 콘솔에서 키를 복사해 .env에 TYPECAST_API_KEY=... 로 넣어 주세요(.env는 git 추적 안 함).",
  );
  process.exit(1);
}
if (!OA) { console.error("OPENAI_API_KEY 없음 — 전사 채점을 못 한다"); process.exit(1); }

const OUT = `${process.env.SCRATCH_DIR ?? "."}/tts-probe-${lang}`;
mkdirSync(OUT, { recursive: true });

/** 그 언어를 지원하는 배우 전수. 응답 모양이 바뀌면 그대로 보여 주고 멈춘다(추측하지 않는다). */
async function listVoices(): Promise<Array<{ id: string; name: string }>> {
  const r = await fetch(VOICES, { headers: { "X-API-KEY": TC! } });
  if (!r.ok) throw new Error(`voices ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const j = await r.json();
  const rows: unknown[] = Array.isArray(j) ? j : (j.voices ?? j.data ?? []);
  if (!rows.length) throw new Error(`배우 목록을 못 읽었다 — 응답 모양 확인 필요:\n${JSON.stringify(j).slice(0, 500)}`);
  const out: Array<{ id: string; name: string }> = [];
  for (const row of rows as Array<Record<string, unknown>>) {
    const id = String(row.voice_id ?? row.actor_id ?? row.id ?? "");
    if (!id) continue;
    // 언어·모델 필드명이 버전마다 달라 문자열 전체를 훑는다 — 필드명을 외우면 조용히 0건이 된다.
    const blob = JSON.stringify(row).toLowerCase();
    if (!blob.includes(lang) && !blob.includes(probe.whisperLang)) continue;
    if (!blob.includes(MODEL)) continue;
    out.push({ id, name: String(row.voice_name ?? row.name ?? id) });
  }
  return out;
}

async function synth(voiceId: string): Promise<Uint8Array> {
  const r = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "X-API-KEY": TC!, "Content-Type": "application/json" },
    body: JSON.stringify({
      voice_id: voiceId, text: probe.text, model: MODEL, language: lang,
      output: { audio_format: "mp3", audio_tempo: 0.9, audio_pitch: 0, volume: 100 },
      prompt: { emotion_preset: "normal" },
    }),
  });
  if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 120)}`);
  return new Uint8Array(await r.arrayBuffer());
}

async function transcribe(path: string): Promise<string> {
  const form = new FormData();
  form.append("file", new Blob([readFileSync(path)]), "a.mp3");
  form.append("model", "whisper-1");
  form.append("language", probe.whisperLang);
  const r = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST", headers: { Authorization: `Bearer ${OA}` }, body: form,
  });
  if (!r.ok) throw new Error(`whisper ${r.status}`);
  return (await r.json()).text ?? "";
}

const voices = (await listVoices()).slice(0, LIMIT);
console.log(`후보 배우 ${voices.length}명 — 같은 문장을 합성해 이름 보존을 채점한다`);

type Row = { id: string; name: string; kept: string[]; lost: string[]; heard: string };
const rows: Row[] = [];
for (const [i, v] of voices.entries()) {
  process.stdout.write(`\r  ${i + 1}/${voices.length} ${v.name.padEnd(24).slice(0, 24)}`);
  try {
    const path = `${OUT}/${v.id}.mp3`;
    writeFileSync(path, await synth(v.id));
    const heard = await transcribe(path);
    const kept = probe.mustSurvive.filter((n) => heard.toLowerCase().includes(n.toLowerCase()));
    rows.push({ ...v, kept, lost: probe.mustSurvive.filter((n) => !kept.includes(n)), heard: heard.trim() });
  } catch (e) {
    rows.push({ ...v, kept: [], lost: [...probe.mustSurvive], heard: `— 합성 실패: ${e instanceof Error ? e.message : e}` });
  }
}
console.log("");

rows.sort((a, b) => b.kept.length - a.kept.length);
const pass = rows.filter((r) => r.lost.length === 0);
const md = [
  `# TTS 배우 후보 — ${lang}`,
  "",
  `문장: ${probe.text}`,
  `이름 보존 통과 **${pass.length}/${rows.length}** — 통과한 것만 귀로 들으면 된다(mp3 = \`${OUT}\`).`,
  "",
  "| 배우 | 지킨 이름 | 깨진 이름 | 받아적힌 문장 |",
  "|---|---|---|---|",
  ...rows.map((r) => `| ${r.name} \`${r.id}\` | ${r.kept.join(", ") || "—"} | ${r.lost.join(", ") || "—"} | ${r.heard.replace(/\|/g, "/")} |`),
  "",
  "고른 배우는 `personas.ts`의 `VOICE_BY_LANG`에 페르소나별로 넣고,",
  "`ttsHelpers.ts`의 `LANG_VOICE_VER`를 **함께 범프**한다(안 하면 구 목소리가 캐시에서 영영 나온다).",
].join("\n");
writeFileSync(`${OUT}/report.md`, md + "\n");
console.log(`저장: ${OUT}/report.md — 이름 보존 ${pass.length}/${rows.length}`);
