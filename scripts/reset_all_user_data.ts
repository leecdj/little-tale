/**
 * reset_all_user_data.ts — 전체 사용자 데이터 초기화 (계정·책·그림·음성·카운터).
 *
 * ⚠️ **되돌릴 수 없다.** 기본은 **dry-run**이고, 실제 삭제는 `--execute`를 명시해야만 한다.
 *
 * ## 왜 스크립트인가
 * 대시보드 수작업은 순서를 틀리기 쉽다. **스토리지를 먼저** 비우지 않고 DB를 지우면 파일
 * 경로를 찾을 방법이 사라져 고아 파일이 영구히 남는다(ADR-0024 §3의 삭제 순서와 같은 이유).
 *
 * ## 🚫 절대 지우지 않는 것
 * `story-tts/q9/` — 질문 낭독 **씨딩 코퍼스**(수천 건). 사용자 데이터가 아니라 자산이고,
 * 지우면 전 사용자가 처음부터 다시 합성해야 한다. 이 스크립트는 그 접두사를 건너뛴다.
 *
 * ## 사용법
 *   1) `.env`에 `SUPABASE_SERVICE_ROLE_KEY=...` 한 줄 추가 (대시보드 Settings → API)
 *      ⚠️ 이 키는 RLS를 통과하는 최고 권한이다. 리포에 커밋 금지(.env는 이미 gitignore).
 *   2) 세보기:  node scripts/reset_all_user_data.ts
 *   3) 지우기:  node scripts/reset_all_user_data.ts --execute
 *   4) 끝나면 `.env`에서 그 줄을 지운다.
 */
import { readFileSync } from "fs";

const EXECUTE = process.argv.includes("--execute");

/** 삭제 순서 = 참조 역순. 앞이 먼저 지워져야 뒤가 안 걸린다. */
const TABLES = [
  "story_shares",
  "payment_orders",
  "survey_comments",
  "funnel_events",
  "stories",
  "child_profiles",
  "profiles",
  "tts_usage",
];

const BUCKETS = [
  { name: "character-portraits", keepPrefixes: [] as string[] },
  { name: "story-images", keepPrefixes: [] as string[] },
  // 🚫 q9/ = 질문 낭독 씨딩 코퍼스. 사용자 데이터가 아니다.
  { name: "story-tts", keepPrefixes: ["q9/"] },
];

function env(): { url: string; key: string } {
  const raw = readFileSync(new URL("../.env", import.meta.url), "utf8");
  const get = (k: string) => {
    const line = raw.split("\n").find((l) => l.trim().startsWith(`${k}=`));
    return line ? line.slice(line.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "") : "";
  };
  const url = get("VITE_SUPABASE_URL");
  const key = get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url) throw new Error(".env에 VITE_SUPABASE_URL이 없습니다");
  if (!key) {
    throw new Error(
      ".env에 SUPABASE_SERVICE_ROLE_KEY가 없습니다.\n" +
        "대시보드 Settings → API → service_role 키를 복사해 .env에 한 줄 추가하세요.\n" +
        "  SUPABASE_SERVICE_ROLE_KEY=여기에붙여넣기\n" +
        "끝나면 그 줄을 지우세요.",
    );
  }
  return { url, key };
}

const { url: URL_BASE, key: KEY } = env();
const H = { apikey: KEY, Authorization: `Bearer ${KEY}` };

async function rest(path: string, init?: RequestInit): Promise<Response> {
  return fetch(`${URL_BASE}${path}`, { ...init, headers: { ...H, ...(init?.headers ?? {}) } });
}

/** 행 수만 센다(본문 0바이트) — dry-run의 핵심. */
async function countRows(table: string): Promise<number | string> {
  const r = await rest(`/rest/v1/${table}?select=*&limit=1`, {
    headers: { Prefer: "count=exact", Range: "0-0" },
  });
  if (!r.ok) return `조회 실패(${r.status})`;
  const cr = r.headers.get("content-range") ?? "";
  const total = cr.split("/")[1];
  return total === "*" || total === undefined ? "알 수 없음" : Number(total);
}

/**
 * 그 테이블에서 "모든 행"을 가리키는 필터 컬럼을 찾는다.
 * PostgREST는 무필터 DELETE를 거부한다(전체 삭제 사고 방지) — 그래서 아무 컬럼이나 하나 잡아
 * `not.is.null`을 건다. 테이블마다 PK 이름이 달라(예: tts_usage는 bucket) 하드코딩하지 않는다.
 */
async function anyColumn(table: string): Promise<string | null> {
  const r = await rest(`/rest/v1/${table}?select=*&limit=1`);
  if (!r.ok) return null;
  const rows = (await r.json()) as Record<string, unknown>[];
  if (!rows.length) return null; // 빈 테이블 — 지울 것이 없다
  const notNull = Object.keys(rows[0]).find((k) => rows[0][k] !== null);
  return notNull ?? Object.keys(rows[0])[0] ?? null;
}

async function clearTable(table: string): Promise<string> {
  const col = await anyColumn(table);
  if (!col) return "비어 있음(건너뜀)";
  const r = await rest(`/rest/v1/${table}?${col}=not.is.null`, { method: "DELETE" });
  return r.ok ? "삭제됨" : `실패(${r.status}) ${(await r.text()).slice(0, 120)}`;
}

/** 버킷 안 모든 객체 경로를 재귀로 모은다(폴더는 id가 null로 온다). */
async function listAll(bucket: string, prefix = ""): Promise<string[]> {
  const out: string[] = [];
  let offset = 0;
  for (;;) {
    const r = await rest(`/storage/v1/object/list/${bucket}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: "name", order: "asc" } }),
    });
    if (!r.ok) break;
    const items = (await r.json()) as { name: string; id: string | null }[];
    if (!items.length) break;
    for (const it of items) {
      const full = prefix ? `${prefix}${it.name}` : it.name;
      if (it.id === null) out.push(...(await listAll(bucket, `${full}/`)));
      else out.push(full);
    }
    if (items.length < 1000) break;
    offset += items.length;
  }
  return out;
}

async function removeObjects(bucket: string, paths: string[]): Promise<number> {
  let done = 0;
  for (let i = 0; i < paths.length; i += 500) {
    const chunk = paths.slice(i, i + 500);
    const r = await rest(`/storage/v1/object/${bucket}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prefixes: chunk }),
    });
    if (r.ok) done += chunk.length;
  }
  return done;
}

async function listUsers(): Promise<{ id: string; email?: string; is_anonymous?: boolean }[]> {
  const all: { id: string; email?: string; is_anonymous?: boolean }[] = [];
  for (let page = 1; page <= 50; page++) {
    const r = await rest(`/auth/v1/admin/users?page=${page}&per_page=200`);
    if (!r.ok) break;
    const j = (await r.json()) as { users?: typeof all };
    const users = j.users ?? [];
    all.push(...users);
    if (users.length < 200) break;
  }
  return all;
}

/**
 * `--inspect` — 지우기 전에 **무엇을 지우는지** 사람이 판단할 수 있게 보여준다.
 * 숫자만으로는 "정식 계정 7개"가 사장님 본인 계정인지 남의 것인지 알 수 없다.
 * 이메일은 앞 2글자만 남기고 가린다 — 판단에는 충분하고 로그에 남기기엔 안전하다.
 */
if (process.argv.includes("--inspect")) {
  const users = await listUsers();
  const real = users.filter((u) => !u.is_anonymous) as (typeof users[number] & {
    created_at?: string; app_metadata?: { providers?: string[] };
  })[];
  console.log(`■ 정식 계정 ${real.length}개`);
  for (const u of real) {
    const masked = u.email ? u.email.replace(/^(.{2}).*(@.*)$/, "$1***$2") : "(이메일 없음)";
    const provs = (u.app_metadata?.providers ?? []).join(",") || "?";
    console.log(`  ${masked.padEnd(26)} 가입 ${String(u.created_at ?? "").slice(0, 10)}  ${provs}`);
  }
  const r = await rest("/rest/v1/payment_orders?select=status,amount,created_at&order=created_at.desc");
  if (r.ok) {
    const orders = (await r.json()) as { status: string; amount: number; created_at: string }[];
    console.log(`\n■ 결제 원장 ${orders.length}건`);
    for (const o of orders) {
      console.log(`  ${String(o.status).padEnd(12)} ${String(o.amount).padStart(6)}원  ${o.created_at.slice(0, 10)}`);
    }
  }
  process.exit(0);
}

// ── 실행 ────────────────────────────────────────────────────────────────────
console.log(EXECUTE ? "🔴 실제 삭제 모드\n" : "🔍 세보기 모드 (아무것도 지우지 않습니다)\n");

console.log("■ 스토리지");
const bucketPlans: { bucket: string; paths: string[]; kept: number }[] = [];
for (const b of BUCKETS) {
  const all = await listAll(b.name);
  const paths = all.filter((p) => !b.keepPrefixes.some((k) => p.startsWith(k)));
  const kept = all.length - paths.length;
  bucketPlans.push({ bucket: b.name, paths, kept });
  const keepNote = kept > 0 ? `  (🚫 보존 ${kept}건: ${b.keepPrefixes.join(", ")})` : "";
  console.log(`  ${b.name.padEnd(22)} 삭제 대상 ${String(paths.length).padStart(6)}건${keepNote}`);
}

console.log("\n■ DB 테이블");
for (const t of TABLES) console.log(`  ${t.padEnd(22)} ${String(await countRows(t)).padStart(6)}행`);

const users = await listUsers();
const anon = users.filter((u) => u.is_anonymous).length;
console.log(`\n■ 계정  총 ${users.length}개  (익명 ${anon} · 정식 ${users.length - anon})`);

if (!EXECUTE) {
  console.log("\n지우려면: node scripts/reset_all_user_data.ts --execute");
  process.exit(0);
}

// 순서가 계약이다: 스토리지 → DB → 계정.
console.log("\n▶ 1/3 스토리지 삭제");
for (const p of bucketPlans) {
  if (!p.paths.length) { console.log(`  ${p.bucket}: 없음`); continue; }
  console.log(`  ${p.bucket}: ${await removeObjects(p.bucket, p.paths)}/${p.paths.length}건 삭제`);
}

console.log("\n▶ 2/3 DB 테이블 삭제");
for (const t of TABLES) console.log(`  ${t.padEnd(22)} ${await clearTable(t)}`);

console.log("\n▶ 3/3 계정 삭제");
let ok = 0, fail = 0;
for (const u of users) {
  const r = await rest(`/auth/v1/admin/users/${u.id}`, { method: "DELETE" });
  r.ok ? ok++ : fail++;
}
console.log(`  ${ok}개 삭제, ${fail}개 실패`);

console.log("\n✅ 끝. .env에서 SUPABASE_SERVICE_ROLE_KEY 줄을 지우세요.");
console.log("   브라우저도 청소해야 합니다 — 시크릿 창을 쓰거나 사이트 데이터를 지우세요");
console.log("   (삭제된 계정 토큰을 들고 있으면 이상 동작합니다).");
