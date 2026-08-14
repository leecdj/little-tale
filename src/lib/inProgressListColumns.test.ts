/**
 * inProgressListColumns.test.ts — 진행중 목록 쿼리의 **컬럼 누락**을 막는다.
 *
 * ## 왜 이 테스트가 필요한가
 * `loadAllInProgress`가 `select('*')`에서 명시 목록으로 좁혀졌다(2026-08-15).
 * 이제 소비처가 새 필드를 읽기 시작해도 쿼리가 그걸 안 가져오면 값이 `undefined`가 되는데,
 * 이 경로의 실패는 **조용하다**:
 *   `dbRowToSavedStory`가 null을 돌려주면 → `MyLibrary`가 그 카드를 목록에서 **버린다**
 *   (fail-closed, `MyLibrary.tsx`의 `if (kind === 'chat-in-progress' && !resume) return []`).
 * 즉 에러도 경고도 없이 **이어하기 카드가 사라진다.** 타입도 못 잡는다 —
 * row가 `Record<string, unknown>`이라 없는 키를 읽어도 컴파일이 통과한다.
 *
 * 그래서 소스에서 실제 접근 필드를 뽑아 쿼리 목록과 대조한다.
 *
 * ⚠️ `pages`는 **의도적으로 제외**다 — 계산 필드 두 개가 대체했다.
 *    그 둘이 목록에 있는지도 함께 잠근다(없으면 카드 그림·종류 판정이 죽는다).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const libDir = dirname(fileURLToPath(import.meta.url));
const srcDir = join(libDir, '..');
const read = (p: string) => readFileSync(p, 'utf8');

/**
 * 주석을 걷어낸 코드만. `previewReadyCardWiring.test.ts`와 같은 방침이다.
 *
 * 🔴 없으면 안 되는 이유(실제로 밟았다): 이 변경의 주석에 `pagesLengthOf(r.row.pages)였다`처럼
 * **옛 코드가 인용**돼 있다. 주석까지 긁으면 그 인용을 "지금 읽는 컬럼"으로 세어,
 * 일부러 뺀 `pages`가 누락으로 잡힌다 — 테스트가 자기 주석 때문에 실패한다.
 */
const codeOnly = (src: string) =>
  src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((l) => !l.trim().startsWith('//'))
    .join('\n');

const persistence = read(join(libDir, 'storyPersistence.ts'));
const resume = codeOnly(read(join(libDir, 'dbResume.ts')));
const library = codeOnly(read(join(srcDir, 'pages', 'MyLibrary.tsx')));

/**
 * 쿼리가 실제로 요청하는 컬럼 목록.
 *
 * 상수는 **문자열 리터럴**이다(배열이 아니다) — supabase-js가 select를 컴파일 타임에
 * 파싱해 row 타입을 만들기 때문이다. 그래서 여기서도 문자열을 쪼개 읽는다.
 */
function selectedColumns(): string[] {
  const block = persistence.match(/const IN_PROGRESS_LIST_COLUMNS =([\s\S]*?);/);
  assert.ok(block, 'IN_PROGRESS_LIST_COLUMNS를 찾지 못했다 — 쿼리 형태가 바뀌었다');
  // 줄 주석(`// pages 대체 …`)이 섞여 있으므로 문자열 리터럴 조각만 모은다.
  const joined = Array.from(block[1].matchAll(/'([^']*)'/g))
    .map((m) => m[1])
    .join('');
  const cols = joined
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  assert.ok(cols.length >= 10, `컬럼 파싱이 깨졌다 — ${cols.length}개만 읽혔다`);
  return cols;
}

const migDir = join(srcDir, '..', 'supabase', 'migrations');

/**
 * `stories` 테이블의 **실제 컬럼 전수** — CREATE TABLE 본문 + 이후 모든 ADD COLUMN.
 *
 * 왜 필요한가: 소스에서 `r.row.<x>`를 정규식으로 긁으면 `.length`·`.find` 같은 JS 속성이
 * 섞인다. 초판은 그걸 피하려고 "밑줄이 있는 이름"만 봤는데, 그 규칙이 **`messages`·
 * `answers`·`theme`·`title`·`language`를 통째로 놓쳤다**(단어 하나짜리 컬럼).
 * 즉 이 테스트가 지키려던 급소 대부분이 검사 밖에 있었다.
 * 이제 후보를 **실제 컬럼 집합과 교집합**해서 거른다 — 구조적으로 오탐도 미탐도 없다.
 */
function storiesColumns(): Set<string> {
  const cols = new Set<string>();
  for (const f of readdirSync(migDir)) {
    if (!f.endsWith('.sql')) continue;
    const sql = read(join(migDir, f));

    // ① CREATE TABLE public.stories ( ... );
    const created = sql.match(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?stories\s*\(([\s\S]*?)\n\)/i);
    if (created) {
      for (const line of created[1].split('\n')) {
        const m = line.match(/^\s*([a-z][a-z0-9_]*)\s+[a-z]/i);
        // 제약 절(PRIMARY KEY·CHECK 등)이 아니라 컬럼 정의 줄만.
        if (m && !/^(primary|foreign|unique|check|constraint)$/i.test(m[1])) cols.add(m[1].toLowerCase());
      }
    }

    // ② ALTER TABLE … ADD COLUMN [IF NOT EXISTS] <name>  (한 문에 여러 개인 형태 포함)
    for (const m of sql.matchAll(/add\s+column\s+(?:if\s+not\s+exists\s+)?([a-z][a-z0-9_]*)/gi)) {
      cols.add(m[1].toLowerCase());
    }
  }
  assert.ok(cols.has('messages') && cols.has('pages'), 'stories 컬럼 파싱이 깨졌다');
  return cols;
}

/** 소스에서 `<obj>.<field>`로 읽는 것 중 **실제 stories 컬럼인 것만**. */
function readFields(src: string, objects: string[]): Set<string> {
  const columns = storiesColumns();
  const found = new Set<string>();
  for (const obj of objects) {
    const re = new RegExp(`\\b${obj.replace(/\./g, '\\.')}\\.([a-z][a-z0-9_]*)\\b`, 'g');
    for (const m of src.matchAll(re)) {
      if (columns.has(m[1])) found.add(m[1]);
    }
  }
  return found;
}

test('이어하기 복원이 읽는 컬럼이 전부 쿼리에 있다', () => {
  const selected = new Set(selectedColumns());
  // dbResume은 `const r = row.row` 뒤 `r.<field>`로, 일부는 `row.row.<field>`로 읽는다.
  const used = readFields(resume, ['r', 'row.row']);
  // 복원이 안 읽는 것까지 강제하지 않는다 — 읽는 것이 빠지지 않았는지만 본다.
  for (const f of used) {
    assert.ok(selected.has(f), `dbResume이 '${f}'를 읽는데 쿼리에 없다 — 카드가 조용히 사라진다`);
  }
  // 최소 보장: 복원의 급소 네 개는 반드시 있어야 한다(정규식이 헛돌아도 이건 걸린다).
  for (const f of ['messages', 'character_data', 'current_question', 'variation_seed']) {
    assert.ok(selected.has(f), `복원 급소 '${f}'가 쿼리에 없다`);
  }
});

test('카드 렌더가 읽는 컬럼이 전부 쿼리에 있다', () => {
  const selected = new Set(selectedColumns());
  const used = readFields(library, ['r.row', 'raw']);
  for (const f of used) {
    assert.ok(selected.has(f), `MyLibrary가 '${f}'를 읽는데 쿼리에 없다`);
  }
});

test('pages를 대체한 계산 필드 두 개가 목록에 있다', () => {
  const selected = new Set(selectedColumns());
  assert.ok(selected.has('page_count'), 'page_count 누락 — 카드 종류 판정이 항상 chat으로 떨어진다');
  assert.ok(
    selected.has('first_page_image_url'),
    'first_page_image_url 누락 — 미리보기 카드 그림이 전부 폴백으로 내려간다',
  );
});

test('pages는 목록에서 빠져 있다 (이 변경의 목적)', () => {
  const selected = selectedColumns();
  assert.ok(!selected.includes('pages'), 'pages가 다시 들어왔다 — 본문 JSONB를 통째로 받는다');
  assert.ok(
    !/\.select\(\s*['"`]\*/.test(persistence.slice(persistence.indexOf('loadAllInProgress'))),
    "loadAllInProgress가 select('*')로 되돌아갔다",
  );
});

test('계산 필드를 만드는 마이그레이션이 리포에 있다', () => {
  // 쿼리만 고치고 마이그레이션을 안 올리면 프로덕션에서 42703으로 **책장 전체가 빈다**.
  const files = readdirSync(migDir);
  const has = (fn: string) =>
    files.some((f) => read(join(migDir, f)).includes(`function public.${fn}(`));
  assert.ok(has('page_count'), 'page_count 마이그레이션이 없다');
  assert.ok(has('first_page_image_url'), 'first_page_image_url 마이그레이션이 없다');
});
