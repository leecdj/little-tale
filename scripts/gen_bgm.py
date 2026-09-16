#!/usr/bin/env python3
"""
gen_bgm.py — 무대 BGM 6종 원본 생성 (Lyria 3.5, Gemini API).

왜: 종전 6종은 OpenGameArt CC0 트랙을 잘라 쓴 것이라 **작곡가의 루프 지점을 우리가 고를 수
    없었다.** 30~90초라 10분 챗에서 7~20회 돌았고, family는 아예 «끝나는 곡»이라 매 루프마다
    −12.2dB 구멍이 났다. 직접 생성하면 길이와 균일성을 우리가 정한다.

들어오는 것: 테마 이름. 나가는 것: <out>/<theme>.mp3 (약 177초 스테레오 원본) + <theme>.txt(프롬프트).
    ⚠️ 이건 **원본**이다. 그대로 쓰면 안 된다 — Lyria는 앞뒤에 페이드를 붙이고 곡을 닫는다
    (「no fade-out」을 프롬프트에 넣어도 그렇다. 실측 꼬리 −63.5dB). 루프 에셋으로 만드는 건
    `scripts/bgm_loop.py`이고, 그 둘을 합친 규격이 `public/bgm/LICENSE.md`다.

편성 문장(ENSEMBLE)은 여섯이 **한 글자도 다르지 않다** — 편집장 확정 「한 질감으로 통일」
(2026-09-16). 테마는 CHARACTER로만 가른다.

⚠️ magic·growth의 CHARACTER가 유독 긴 이유: 1차에서 여섯을 형용사로만 갈랐더니
   (sparkling / hopeful) 그 둘이 「다른 것들과 너무 비슷하다」로 반려됐다. **형용사는 편곡을
   바꾸지 않는다.** 그래서 음역·주자·모티프·리듬을 직접 지정한 것이고, 그 둘만 통과했다.
   새 테마를 더할 때 이 교훈이 먼저다 — 기분이 아니라 악보를 적어라.

라이선스: 유료 Gemini API 산출물. Google이 소유권을 주장하지 않고 상업 사용을 허용한다.
    전 트랙에 SynthID 워터마크(비가청·사용 제한 아님). 종전 CC0와 마찬가지로 **표기 의무 0**.

사용: GEMINI_API_KEY=... python3 scripts/gen_bgm.py <출력폴더> [테마…]
필요: 표준 라이브러리만.
"""
from __future__ import annotations
import base64, json, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor

MODEL = "lyria-3.5"          # 약 177초. lyria-3-clip-preview는 30초 고정이라 못 쓴다.
URL = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent?key="

# 여섯이 공유하는 «한 악단» — 테마마다 바뀌지 않는다.
ENSEMBLE = (
    "A bouncy children's pop instrumental played by one small ensemble: marimba lead, pizzicato "
    "strings, glockenspiel, ukulele, light kit percussion with brushed snare, soft handclaps and a "
    "warm upright bass."
)

# 배경 베드의 조건. 곡(드라마)이 아니라 «무대»여야 한다 — 이 문장들이 빠지면 Lyria가
# 절·후렴·클라이맥스가 있는 «노래»를 만들고, 그건 낭독 밑에 깔 수 없다.
COMMON = (
    "Instrumental only: absolutely no vocals, no singing, no humming, no lyrics, no spoken word. "
    "This is a background music bed for a storytelling app used by children aged 4 to 8, playing "
    "quietly under a narrator's voice — it must never demand attention. Keep one steady tempo from "
    "start to finish with no tempo changes, no key changes, no dramatic build, no drop, no climax "
    "and no silence. Keep the arrangement uniform throughout so any part sounds like any other part. "
    "Warm, safe, major key. Mix it gently with soft dynamics and no harsh or piercing frequencies."
)

CHARACTER = {
    "adventure": "Brisk and skipping, curious and forward-moving — the feeling of setting out on a journey.",
    "friendship": "Playful and springy, chattering and sociable — the feeling of running around with a friend.",
    "family": "Warm and cosy, tender and unhurried, a gentle rocking pulse — the feeling of home.",
    "nature": "Open and breezy, wide and unhurried, sunlit — the feeling of being outdoors in a big green place.",
    "magic": (
        "ARRANGEMENT: hand the melody to the glockenspiel in its highest register and let the marimba "
        "answer with sparse, twinkling upward arpeggios. Leave a lot of air between the notes. Pull the "
        "upright bass and the kit right back so almost nothing anchors the low end — the music should "
        "float and shimmer rather than walk. Use gently suspended, unresolved harmony that hangs in the "
        "air. Slower and more spacious than a skipping tune."
    ),
    "growth": (
        "ARRANGEMENT: build the whole piece from one rising stepwise motif that climbs a little higher "
        "each time it comes round, carried by the marimba in a warm middle register. Underneath it, keep "
        "a firm, even, on-the-beat pulse from the upright bass and brushed snare — a steady walking tread, "
        "not a skip or a bounce. Plain, grounded, purposeful harmony that keeps stepping upward."
    ),
}


def prompt_for(theme: str) -> str:
    return f"{ENSEMBLE} {CHARACTER[theme]} {COMMON}"


def generate(theme: str, out_dir: str, key: str) -> str:
    body = json.dumps({"contents": [{"parts": [{"text": prompt_for(theme)}]}]}).encode()
    req = urllib.request.Request(URL + key, data=body, headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=420) as r:
            data = json.load(r)
    except Exception as e:                                  # 네트워크·5xx — 재시도는 호출자 몫
        return f"{theme}: FAIL {e}"
    # ⚠️ 파싱도 예외를 잡는다. candidates[0]에 content가 아예 없는 응답이 실제로 온다(빈 후보).
    #    밖에 두면 한 건이 배치 전체를 죽인다.
    try:
        parts = data["candidates"][0]["content"]["parts"]
        audio = next(p for p in parts if "inlineData" in p)
    except (KeyError, IndexError, StopIteration):
        return f"{theme}: FAIL 오디오 없음 (한 번 더 돌리면 대개 나온다)"
    path = os.path.join(out_dir, f"{theme}.mp3")
    with open(path, "wb") as f:
        f.write(base64.b64decode(audio["inlineData"]["data"]))
    with open(os.path.join(out_dir, f"{theme}.txt"), "w") as f:
        f.write(prompt_for(theme))
    return f"{theme}: OK ({os.path.getsize(path) // 1024}KB)"


def main() -> None:
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        sys.exit("GEMINI_API_KEY 가 없습니다 (.env 참조)")
    out_dir = sys.argv[1]
    themes = sys.argv[2:] or list(CHARACTER)
    os.makedirs(out_dir, exist_ok=True)
    with ThreadPoolExecutor(max_workers=3) as ex:
        for line in ex.map(lambda t: generate(t, out_dir, key), themes):
            print(line, flush=True)


if __name__ == "__main__":
    main()
