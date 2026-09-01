import { test } from "node:test";
import assert from "node:assert/strict";
import { SCENE_EXTRAS_FOR_TEST, sceneExtrasFor } from "./companionSceneExtras.ts";
import { PAGE_COUNT_15 } from "../pageMap15.ts";
import { PAGE_COUNT_10 } from "../pageMap10.ts";
import { STORYBOOK_PAGE_COUNT } from "../storyPageCount.ts";

/**
 * 🔴 **15장에 선 인물은 10장에도 선다** (2026-09-01 · 검수가 두 라운드에 걸쳐 찾은 결함의 방지막).
 *
 * ## 사고
 * 10장 조역 표를 새로 저작하면서 **새 인물을 찾는 데만** 그물을 던졌고, 15장 벌에 **이미 저작·
 * 승인돼 있던 인물**과의 1:1 대조를 빼먹었다. 그래서 가장 쉬운 항목 — 옮겨 적기만 하면 되는 —
 * 일곱이 통째로 빠졌다: 「울던 친구」(s0 두 분기 거의 전 쪽) · 「다친 들새」(s3A의 문자 그대로
 * 주인공) · 「수줍은 친구」 · 「줄 끝 친구」 · 「다람쥐 가족」 · 「잠든 곰」 · 「소풍 온 아이」.
 *
 * 조역이 빠지면 조용히 나쁘다: 이미지 프롬프트는 캐스트에 없는 인물을 «그리지 말라»고 명령하므로
 * (`EXACTLY N CHARACTERS … NO ONE else`), 텍스트는 그 인물과 손을 잡는데 그림엔 없다.
 * 절대룰 #8(캐릭터 일관성)이 걸린 자리다.
 *
 * ## 예외를 다루는 법
 * 10장 산문은 새로 저작됐으므로 «그 인물을 더는 안 부르는» 권이 있을 수 있다. 그때는 아래
 * `DROPPED_IN_10`에 **이름과 근거를 적는다** — 조용히 빠지는 것과 적고 빠지는 것은 다르다.
 */
const DROPPED_IN_10: Record<string, string> = {
  /* 15장 s3B의 «돗자리 주인»은 10장에서 «가방 주인 아이»로 바뀌었다 — 10장 산문의 사건 자체가
     「가방을 잃어버린 아이가 달려온다」로 다시 저작됐다(같은 역할, 다른 인물·다른 소품). */
  "돗자리 주인 친구": "10장 산문이 그 사건을 «가방 주인 아이»로 다시 저작했다(F_S3B_BAGOWNER가 대신 선다)",
};

const names = (t: Record<number, unknown[]> | undefined): Set<string> => new Set(looks(t).keys());

/** 이름 → 외형. 같은 이름이 두 장수에서 **다른 얼굴**이 되는 것까지 잡으려고 look도 들고 다닌다. */
const looks = (t: Record<number, unknown[]> | undefined): Map<string, string> => {
  const out = new Map<string, string>();
  for (const rows of Object.values(t ?? {})) {
    for (const r of (rows ?? []) as Array<{ name?: string; look?: string }>) {
      if (r?.name) out.set(r.name, r.look ?? "");
    }
  }
  return out;
};

test("15장 벌에 선 인물은 10장 벌에도 선다 — 빠뜨리려면 근거를 적어야 한다", () => {
  const t15 = SCENE_EXTRAS_FOR_TEST[PAGE_COUNT_15];
  const t10 = SCENE_EXTRAS_FOR_TEST[PAGE_COUNT_10];
  assert.ok(t15 && t10, "두 장수 표가 모두 있어야 이 대조가 성립한다");
  const missing: string[] = [];
  for (const [theme, seeds] of Object.entries(t15)) {
    for (const [seed, branches] of Object.entries(seeds)) {
      (branches as unknown[]).forEach((tab, bi) => {
        const n15 = names(tab as Record<number, unknown[]>);
        const n10 = names((t10[theme]?.[Number(seed)]?.[bi]) as Record<number, unknown[]>);
        for (const nm of n15) {
          if (n10.has(nm) || DROPPED_IN_10[nm]) continue;
          missing.push(`${theme}/s${seed}/${bi === 0 ? "A" : "B"}: ${nm}`);
        }
      });
    }
  }
  assert.deepEqual(missing, [],
    "15장에 있던 인물이 10장 표에서 사라졌다 — 옮겨 적거나 DROPPED_IN_10에 근거를 남길 것");
});

/**
 * 🔴 **같은 이름이면 같은 얼굴이어야 한다** (검수 권고 2026-09-01).
 * 위 대조는 이름만 본다 — 누가 「울던 친구」라는 같은 이름에 다른 `look`을 준 새 객체를 넣으면
 * 통과한다. 그건 «사라졌다»보다 조용한 사고다(같은 인물인데 두 장수에서 그림이 다르다).
 * 지금은 10장 표가 15장 상수를 그대로 스프레드하므로 드리프트 0이고, 이 검사가 그 상태를 잠근다.
 */
test("두 장수에서 같은 이름이면 같은 외형이다 — 이름만 맞추고 얼굴이 갈리는 것을 막는다", () => {
  const t15 = SCENE_EXTRAS_FOR_TEST[PAGE_COUNT_15];
  const t10 = SCENE_EXTRAS_FOR_TEST[PAGE_COUNT_10];
  const drift: string[] = [];
  for (const [theme, seeds] of Object.entries(t15)) {
    for (const [seed, branches] of Object.entries(seeds)) {
      (branches as unknown[]).forEach((tab, bi) => {
        const l15 = looks(tab as Record<number, unknown[]>);
        const l10 = looks((t10[theme]?.[Number(seed)]?.[bi]) as Record<number, unknown[]>);
        for (const [nm, look] of l15) {
          const other = l10.get(nm);
          if (other !== undefined && other !== look) drift.push(`${theme}/s${seed}/${bi === 0 ? "A" : "B"}: ${nm}`);
        }
      });
    }
  }
  assert.deepEqual(drift, [], "같은 이름인데 두 장수의 외형이 다르다 — 상수를 재사용할 것");
});

test("근거 목록이 실제로 쓰인다 — 죽은 예외를 남겨 두지 않는다", () => {
  const t15 = SCENE_EXTRAS_FOR_TEST[PAGE_COUNT_15];
  const all15 = new Set<string>();
  for (const seeds of Object.values(t15)) for (const branches of Object.values(seeds)) {
    for (const tab of branches as unknown[]) for (const nm of names(tab as Record<number, unknown[]>)) all15.add(nm);
  }
  const dead = Object.keys(DROPPED_IN_10).filter((nm) => !all15.has(nm));
  assert.deepEqual(dead, [], "15장에 없는 이름이 예외 목록에 남아 있다");
});

test("현행 장수 표가 실제로 배선돼 있다 — 컷오버 후 조역이 통째로 사라지지 않는다", () => {
  assert.ok(SCENE_EXTRAS_FOR_TEST[STORYBOOK_PAGE_COUNT],
    `${STORYBOOK_PAGE_COUNT}장 조역 표가 없다 — 라이브 책의 조역이 전부 사라진다`);
  // 대표 한 권으로 실호출까지 확인(표만 있고 선택기가 못 찾는 경우를 가른다).
  const anyTheme = STORYBOOK_PAGE_COUNT === PAGE_COUNT_10 ? ["friendship", 0, 0] as const : ["family", 2, 1] as const;
  assert.ok(sceneExtrasFor(anyTheme[0], anyTheme[1], anyTheme[2]), "대표 권의 조역이 안 나온다");
});
