"""간격을 둔 캐시 히트 지연 — 챗은 턴 사이가 15~25초다.

연속 호출(간격 0.5초)은 중앙 482ms 였다. 그런데 라이브 세션에서는 같은 캐시 히트가
4.2초·17.6초가 찍혔다. 차이는 «간격»뿐이라, 간격을 실제 챗처럼 벌려 다시 잰다.
"""
import json, time, urllib.request, statistics, pathlib, re

env = {}
for line in pathlib.Path("/Users/jueunlee/dev/wonder-words-ai/.env").read_text().split("\n"):
    m = re.match(r'^([A-Z_]+)=["\']?([^"\'\n]+)["\']?', line)
    if m:
        env[m[1]] = m[2]

URL = env["VITE_SUPABASE_URL"] + "/functions/v1/generate-tts"
KEY = env["VITE_SUPABASE_PUBLISHABLE_KEY"]
BUBBLES = [
    "신발 끈을 꽉 묶었어! 발걸음이 가벼워졌어.",
    "앞을 보니 커다란 나무가 길을 막고 서 있어.",
    "우리 이걸 어떻게 지나갈까? 네 생각이 궁금해!",
]


def probe():
    body = json.dumps({
        "storyId": "lat_hit_probe", "childName": "토토",
        "kind": "turn", "persona": "child", "bubbles": BUBBLES,
    }).encode()
    req = urllib.request.Request(URL, data=body, headers={
        "Content-Type": "application/json", "Authorization": f"Bearer {KEY}",
    })
    t = time.time()
    with urllib.request.urlopen(req, timeout=60) as r:
        d = json.loads(r.read())
    return round((time.time() - t) * 1000), d.get("cached")


for gap in (20, 20, 40, 40, 60, 60, 120):
    ms, cached = probe()
    print(f"간격 {gap:>3}초 뒤 → {ms:>6}ms  cached={cached}", flush=True)
    time.sleep(gap)
ms, cached = probe()
print(f"마지막            → {ms:>6}ms  cached={cached}", flush=True)
