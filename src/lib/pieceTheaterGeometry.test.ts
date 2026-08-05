import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { ORBIT, TOUR_STEPS, orbitOffset, slotAngle, pieceTourFrames } from "./pieceTheaterGeometry.ts";

/**
 * [조각 극장] 기하 단일소스 가드.
 *
 * 이 무대는 같은 원을 두 엔진이 그린다 — 순회는 tailwind `piece-tour` 키프레임(CSS),
 * 정지 좌표·도착 수렴 슬롯은 `PieceTheaterLoader`(JS). 초판은 반지름 34/31을 두 파일에
 * 각각 하드코딩해 뒀고, 한쪽만 고치면 **화면은 계속 그럴듯한 채로** 조각이 도착 순간
 * 점프하거나 "물결이 닿는 순간 반짝인다"는 인과 연출이 조용히 깨진다(2026-08-05 검수 지적).
 *
 * 검사 방식은 소스 대조(pieceTheaterWiring.test.ts 방침). tailwind.config.ts를 import 해서
 * 값을 직접 비교하면 더 강하지만, config가 `require("tailwindcss-animate")`를 쓰는 CJS 혼용
 * 파일이라 node:test의 ESM 로더가 실행하지 못한다 — **검사하려고 프로덕션 설정을 바꾸지 않는다.**
 */
const here = dirname(fileURLToPath(import.meta.url));
const codeOnly = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");

const tailwind = codeOnly(readFileSync(join(here, "..", "..", "tailwind.config.ts"), "utf8"));
const loader = codeOnly(readFileSync(join(here, "..", "components", "book", "PieceTheaterLoader.tsx"), "utf8"));

test("🔴 [단일소스] tailwind가 궤도를 직접 계산하지 않고 기하 모듈에서 받는다", () => {
  assert.match(
    tailwind,
    /import \{[^}]*pieceTourFrames[^}]*\} from "\.\/src\/lib\/pieceTheaterGeometry\.ts"/,
    "tailwind.config.ts가 기하 모듈을 import 하지 않는다 — 궤도 사본이 되살아났다",
  );
  assert.match(tailwind, /"piece-tour": pieceTourFrames\(\)/, "piece-tour가 기하 모듈 산출물이 아니다");
});

test("🔴 [단일소스] 반지름 숫자가 tailwind·컴포넌트 어디에도 다시 적히지 않는다", () => {
  for (const [name, src] of [["tailwind.config.ts", tailwind], ["PieceTheaterLoader.tsx", loader]] as const) {
    // `R_X = 34` / `r: 34` / `ry: 31` 류의 재정의. 기하 모듈 밖에서는 0건이어야 한다.
    assert.doesNotMatch(
      src,
      /\b(R_X|R_Y|radiusX|radiusY)\s*[:=]|\br\s*:\s*\d|\bry\s*:\s*\d/,
      `${name}에 궤도 반지름이 다시 정의됐다 — pieceTheaterGeometry 하나만 진실이어야 한다`,
    );
  }
});

test("🔴 [단일소스] 컴포넌트의 정지 좌표·수렴 슬롯도 같은 orbitOffset을 쓴다", () => {
  assert.match(loader, /from "@\/lib\/pieceTheaterGeometry"/, "컴포넌트가 기하 모듈을 안 쓴다");
  // 순회(키프레임)와 정지/수렴(JS)이 같은 함수를 통과해야 원이 하나로 유지된다
  const uses = (loader.match(/orbitOffset\(/g) ?? []).length;
  assert.ok(uses >= 2, `orbitOffset 사용이 ${uses}곳 — orbitSlots·restingTransform 둘 다 써야 한다`);
});

test("🔴 순회 궤도의 꼭짓점이 정지 좌표와 같은 원 위에 있다", () => {
  const frames = pieceTourFrames();
  // 0% = -90°(위), 25% = 0°(오른쪽), 50% = 90°(아래), 75% = 180°(왼쪽)
  for (const [pct, deg] of [
    ["0.0000%", -90],
    ["25.0000%", 0],
    ["50.0000%", 90],
    ["75.0000%", 180],
  ] as const) {
    const { x, y } = orbitOffset(deg);
    assert.equal(
      frames[pct]?.transform,
      `translate(${x.toFixed(2)}%, ${y.toFixed(2)}%)`,
      `${pct} 지점이 ${deg}°의 궤도 좌표와 다르다 — 순회와 도착 슬롯이 어긋난다`,
    );
  }
});

test("🔴 순회는 제자리에서 시작해 제자리로 닫힌다 (한 바퀴에 끊김 없음)", () => {
  const frames = pieceTourFrames();
  assert.equal(frames["0.0000%"].transform, frames["100.0000%"].transform, "한 바퀴가 안 닫힌다 — 매 주기 점프한다");
});

test("🔴 12각형 보간 오차가 눈에 안 보이는 범위다 (무대의 1.5% 미만)", () => {
  // 사그마 = r·(1 − cos(반각)). 이게 커지면 원이 다각형으로 읽힌다.
  const sagitta = ORBIT.r * (1 - Math.cos(Math.PI / TOUR_STEPS));
  assert.ok(sagitta < 1.5, `보간 오차가 무대의 ${sagitta.toFixed(2)}% — 원이 각져 보인다`);
});

test("🔴 조각이 몇 장이든 궤도에 균등 분산된다", () => {
  for (const count of [1, 3, 5]) {
    const angles = Array.from({ length: count }, (_, i) => slotAngle(i, count));
    assert.equal(new Set(angles).size, count, `${count}장에서 각도가 겹친다 — 조각이 포개진다`);
    assert.equal(angles[0], -90, "첫 조각은 항상 12시에서 출발한다");
  }
});
