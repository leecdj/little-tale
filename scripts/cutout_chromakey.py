#!/usr/bin/env python3
"""
cutout_chromakey.py — 크로마키 배경을 알파로 도려낸다 (배경색 자동 검출).

왜: Gemini는 알파 채널을 못 만든다(`transparent background`를 요청하면 체크무늬를
    "그림으로" 그린다). 그래서 크로마키 배경으로 생성한 뒤 여기서 투명화한다.
    근거·규약: scripts/gen_game_assets.mjs 상단 주석.

처리 순서 (순서가 중요):
  0) 배경색 자동 검출 — 모델이 요구한 크로마키 색을 그대로 안 낸다(실측). 하드코딩 금지.
  1) 배경색 근접 판정 → 알파 0
  2) 경계 디스필(despill): 남은 배경색 끼를 눌러 테두리 색번짐을 없앤다.
     이걸 안 하면 흰 타일 위에서 개체 둘레에 색 실선이 보인다.
  3) 여백 크롭 후 정사각 패딩 → 타일마다 개체 크기가 들쭉날쭉해지는 것 방지
  4) 지정 크기로 리샘플 후 WebP 저장(알파 유지)

사용: python3 scripts/cutout_chromakey.py [--src DIR] [--size 256]
"""
from __future__ import annotations
import argparse
import sys
from collections import Counter
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    sys.exit("Pillow가 필요합니다: pip3 install Pillow")

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SRC = ROOT / "public/assets/character-art"

# gen_character_art.mjs가 요구하는 크로마키 두 종(색군에 따라 하나를 쓴다).
# 배경이 이 둘 중 어느 것도 아니면 = 모델이 지시를 무시하고 팔레트 색으로 배경을 칠한 것.
KNOWN_CHROMAKEYS = {"magenta": (255, 0, 255), "cyan": (0, 255, 255), "green": (0, 255, 0)}
CHROMAKEY_TOL = 150  # 맨해튼. 모델은 정확한 hex를 안 내므로 여유를 준다.

# ⚠️ 이 검사는 **프록시**다. 진짜 계약은 "요청한 hex와 같은가"가 아니라
#    "배경이 피사체 색과 충돌해 피사체를 지우는가"이다. 보통은 둘이 일치하지만
#    아닌 경우가 있어서, 육안 확인을 마친 건만 여기에 예외로 적는다.
#
#    fairy: 마젠타를 요구해도 매번 장미핑크로 낮춰 그린다(2026-07-26 4회 재시도 —
#    마젠타 2회 (226,80,136)·(224,62,132), 그린 1회 (131,186,111) 세이지, 서술 압축 후
#    1회 (226,62,139)). 색·프롬프트 어느 쪽도 안 먹었다. 다만 로즈핑크는 fairy의
#    파란 옷(≈120,180,225·거리 310)·살구 피부·흰 날개 어디와도 멀어 컷아웃이 깨끗하다
#    — 결과물 육안 확인 완료(구멍 없음, 색 손상 없음). 그래서 통과시킨다.
BG_EXCEPTIONS: dict[str, tuple[int, int, int]] = {"fairy": (226, 62, 139)}
BG_EXCEPTION_TOL = 120


def detect_bg(img: Image.Image) -> tuple[int, int, int]:
    """
    배경색을 모서리에서 자동 검출한다.

    왜 하드코딩하지 않는가: 모델이 요구한 크로마키 색을 그대로 안 낸다. 실제로
    #00FF00을 요구했는데 팔레트에 이끌려 세이지 그린(141,189,108)이 나왔다
    (2026-07-26 파일럿). 색을 고정해두면 그런 케이스를 전부 놓친다.
    → 네 모서리 패치의 최빈색을 배경으로 삼으면 크로마키 색이 무엇이든 작동한다.
    """
    w, h = img.size
    k = max(4, min(w, h) // 40)
    patches = [(0, 0), (w - k, 0), (0, h - k), (w - k, h - k)]
    votes: Counter = Counter()
    for x, y in patches:
        votes.update(img.crop((x, y, x + k, y + k)).convert("RGB").getdata())
    return votes.most_common(1)[0][0]


def close_to(c: tuple[int, int, int], bg: tuple[int, int, int], tol: int) -> bool:
    """배경색과의 거리(맨해튼)로 판정 — 채널별 편차에 관대하다."""
    return sum(abs(a - b) for a, b in zip(c, bg)) <= tol


def despill(rgb: tuple[int, int, int], bg: tuple[int, int, int]) -> tuple[int, int, int]:
    """
    경계에 남은 배경색 끼를 뺀다. 배경에서 지배적인 채널만 다른 채널 평균 수준으로 누른다.
    (그린이면 G를, 마젠타면 R·B를 누르는 식으로 배경색에 맞춰 자동 동작)
    """
    dom = max(range(3), key=lambda i: bg[i] - (sum(bg) - bg[i]) / 2)
    others = [v for i, v in enumerate(rgb) if i != dom]
    cap = int(sum(others) / 2) + 12
    if rgb[dom] <= cap:
        return rgb
    out = list(rgb)
    out[dom] = cap
    return tuple(out)  # type: ignore[return-value]


def check_chromakey(bg: tuple[int, int, int], key: str = "") -> str | None:
    """
    배경이 우리가 요구한 크로마키가 맞는지 확인한다. 아니면 이름 대신 None.

    왜 필요한가 (2026-07-26, 이 게이트가 없어서 8종이 조용히 깨졌다):
    "dominant = warm coral" + "background = magenta"를 같이 주면 모델이 배경을
    코랄레드로 칠해버린다(실측 cat.raw.png 배경 (234,91,100)). 그러면 배경 제거가
    **피사체 본체까지** 지우고 어두운 외곽선만 남는다. 제거율만 보면 정상 범위라
    기존 8%/92% 플래그에 안 걸린다 — 배경색 자체를 검사해야만 잡힌다.
    """
    exc = BG_EXCEPTIONS.get(key)
    if exc and sum(abs(a - b) for a, b in zip(bg, exc)) <= BG_EXCEPTION_TOL:
        return f"{key} 예외(육안 확인됨)"
    best = min(
        KNOWN_CHROMAKEYS.items(),
        key=lambda kv: sum(abs(a - b) for a, b in zip(bg, kv[1])),
    )
    dist = sum(abs(a - b) for a, b in zip(bg, best[1]))
    return best[0] if dist <= CHROMAKEY_TOL else None


def cutout(path: Path, size: int, pad_ratio: float = 0.06) -> tuple[int, int]:
    img = Image.open(path).convert("RGBA")
    bg = detect_bg(img)
    if check_chromakey(bg, path.name.replace(".raw.png", "")) is None:
        # 여기서 멈춘다 — 진행하면 피사체가 지워진 쓰레기 webp가 기존 파일을 덮어쓴다.
        raise ValueError(f"배경이 크로마키가 아님 RGB{bg} — 모델이 팔레트 색으로 배경을 칠했다. 재생성 필요")
    px = img.load()
    w, h = img.size

    # ── 1차: 배경 제거 ────────────────────────────────────────────────
    cleared = 0
    is_bg = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            r, g, b, _a = px[x, y]
            if close_to((r, g, b), bg, tol=90):
                px[x, y] = (0, 0, 0, 0)
                is_bg[y][x] = True
                cleared += 1

    # ── 2차: 스필 제거는 **가장자리에서만** ───────────────────────────
    # [2026-07-26 수정] 이전에는 배경과 거리 190 이내인 픽셀을 **이미지 전체에서**
    # despill 했다. despill은 배경의 지배 채널을 눌러버리는데, 마젠타 배경에서는
    # 그 채널이 R이다. 그래서 피사체 한복판의 따뜻한 색이 통째로 깎였다:
    #   코랄  (236,112,81) → (108,112,81)  회갈색
    #   피치  (245,180,90) → (147,180,90)  황록
    # 실제로 coral 4종(고양이·여우·리본·장화)이 회갈색, peach 4종(아이·사자·곰·왕관)이
    # 초록으로 나왔고, 배경과 겹치지 않는 mint·sky·lilac 12종만 멀쩡했다.
    # 스필은 배경과 맞닿은 경계에만 생긴다 — 그 띠 안에서만 처리한다.
    for y in range(h):
        for x in range(w):
            if is_bg[y][x]:
                continue
            touches_bg = any(
                is_bg[y + dy][x + dx]
                for dy in (-1, 0, 1)
                for dx in (-1, 0, 1)
                if 0 <= y + dy < h and 0 <= x + dx < w
            )
            if not touches_bg:
                continue
            r, g, b, a = px[x, y]
            if close_to((r, g, b), bg, tol=190):
                nr, ng, nb = despill((r, g, b), bg)
                px[x, y] = (nr, ng, nb, a)

    # 불투명 영역만 남기고 크롭 → 타일 간 개체 크기 편차 제거
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)

    # 정사각 캔버스에 중앙 배치 + 여백
    side = max(img.size)
    pad = int(side * pad_ratio)
    canvas = Image.new("RGBA", (side + pad * 2, side + pad * 2), (0, 0, 0, 0))
    canvas.paste(img, ((canvas.width - img.width) // 2, (canvas.height - img.height) // 2), img)

    canvas = canvas.resize((size, size), Image.LANCZOS)
    out = path.with_name(path.name.replace(".raw.png", ".webp"))
    canvas.save(out, "WEBP", quality=92, method=6)
    return cleared, w * h


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=str(DEFAULT_SRC))
    ap.add_argument("--size", type=int, default=256)
    args = ap.parse_args()

    src = Path(args.src)
    raws = sorted(src.glob("*.raw.png"))
    if not raws:
        print(f"대상 없음: {src}/*.raw.png — 먼저 node scripts/gen_character_art.mjs")
        return 1

    failed = []
    for p in raws:
        try:
            cleared, total = cutout(p, args.size)
        except ValueError as e:
            failed.append(p.name)
            print(f"❌ {p.name} — {e}")
            continue
        pct = cleared / total * 100
        flag = ""
        if pct < 8:
            flag = "  ⚠️ 배경 제거율 낮음 — 크로마키가 안 깔렸을 수 있음(육안 확인)"
        elif pct > 92:
            flag = "  ⚠️ 거의 다 지워짐 — 개체가 초록이었을 수 있음(육안 확인)"
        print(f"✓ {p.name} → {p.with_name(p.name.replace('.raw.png', '.webp')).name}  배경 {pct:.0f}% 제거{flag}")

    if failed:
        print(f"\n❌ {len(failed)}장 실패(webp 미생성, 기존 파일 보존): {', '.join(failed)}")
        print("   → 해당 키만 node scripts/gen_character_art.mjs <키...> 로 재생성")
        return 1
    print(f"\n{len(raws)}장 완료. 원본(.raw.png)은 커밋 전 삭제할 것.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
