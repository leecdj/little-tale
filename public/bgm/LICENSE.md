# Little Tale — 밝은 인스트루멘털 BGM 라이선스

무대 모드(게임화 2단계) 6종 BGM. **전부 CC0 (Creative Commons Zero / Public Domain)** — 표기 의무 없음. 아래는 출처 추적·재현을 위한 기록(법적 의무 아님).

> **2026-07-12 2차 큐레이션 — 밝은 인스트루멘털로 전면 교체.** 1차 잔잔한 앰비언트·필드 레코딩(새·물·패드) 6종을 사용자 판정("다 별로 — 아이들이 좋아할 밝은 음악이어야")에 따라 폐기하고, 밝고 경쾌한 **무가사 인스트루멘털**(칩튠·오르골·벨·플럭)로 전면 교체. 스펙 §4 가드레일 개정판(commit b7df15a: "밝고 경쾌한 무가사 인스트루멘털, 가사·보컬만 금지") 준수. 6종 모두 가사·보컬 없음.

경로 계약: `bgmCore.ts` `BGM_THEMES` → `/bgm/{theme}.mp3`. 파일명 정확 일치 필수.

## 트랙 표

| 테마 파일 | 원제 (사용 트랙) | 작자 | 출처 URL | CC0 확인 근거 | 성격(테마 매핑) |
|---|---|---|---|---|---|
| `adventure.mp3` | Happy Adventure (Loop) — `happy_adveture.mp3` | TinyWorlds | https://opengameart.org/content/happy-adventure-loop | 페이지 라이선스 배지 "CC0" | 밝고 통통 튀는 8-bit 칩튠 → 신나는 탐험(bouncy) |
| `magic.mp3` | 4 Music Box Tracks — `musicbox4_happy_polka.ogg` | Aureolus_Omicron | https://opengameart.org/content/4-music-box-tracks | 페이지 명시 "CC0. No credit required." | 경쾌한 오르골 폴카 → 반짝이는 magic |
| `friendship.mp3` | We Are Prophet - Happy, Energetic Tune — `bu-offensive-birds.mp3` | TinyWorlds | https://opengameart.org/content/we-are-prophet-happy-energetic-tune | 페이지 라이선스 배지 "CC0" | 명랑·에너제틱 칩튠 → 따뜻+명랑 friendship |
| `family.mp3` | Happy Lullaby (song17) — `song17.mp3` | cynicmusic (The Cynic Project) | https://opengameart.org/content/happy-lullaby-song17 | 페이지 배지 "CC0 (Public Domain)" | 벨·아르페지오, 밝고 포근 → 따뜻 family |
| `growth.mp3` | Flowerbed Fields [Loop] — `flowerbed_fields.ogg` | Zane Little Music | https://opengameart.org/content/flowerbed-fields-loop | 페이지 라이선스 배지 "CC0" | 밝고 귀여운 상승감 칩튠 → 밝은 상승감 growth |
| `nature.mp3` | Feel Good Island Loop — `feel_good_island_loop_0.ogg` | 원곡 Brandon Morris · 루프 편집 AntumDeluge | https://opengameart.org/content/feel-good-island-loop | 페이지 배지 **이중 라이선스** "OGA-BY 3.0 / CC0" — **CC0 선택 사용** | 가볍고 밝은 트로피컬 → 가볍고 목가적 nature |

원곡 6종 모두 서로 다른 트랙(작곡가는 TinyWorlds 2건 중복 허용 — 스펙 "같은 작곡가는 허용"). 가사·보컬 없음. `nature.mp3`(Feel Good Island)는 원 제출물이 OGA-BY 3.0과 CC0를 **동시 제공**하며, 본 프로젝트는 **CC0 조건으로 채택**(표기 의무 없음). 나머지 5종은 단일 CC0.

## 가공 방법 (전 트랙 공통)

원본에서 인트로 이후 안정 구간 30초를 추출 후:

```
ffmpeg -y -ss <offset> -i <src> -t 30 \
  -af "loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=in:st=0:d=0.3,afade=t=out:st=29.7:d=0.3" \
  -ac 1 -codec:a libmp3lame -b:a 96k /bgm/<theme>.mp3
```

- **루프 이음새**: 시작/끝 0.3초 페이드로 클릭·DC 경계 제거(`audio.loop=true` 반복 재생 대비).
- **볼륨 정규화**: `loudnorm I=-16 LUFS`로 6트랙 일관화. 측정 Integrated Loudness 범위 -16.4 ~ -17.8 LUFS(ebur128). 칩튠(adventure·friendship)은 크레스트 팩터가 낮아 샘플 피크가 0 dBFS에 근접하나, 앱 재생이 `BGM_BASE_VOLUME=0.3`(+낭독 덕킹)로 크게 감쇠하므로 출력 클리핑 없음.
- **포맷**: mono 96kbps MP3. 각 ≈ 360KB(≤450KB), 총 ≈ 2.1MB(≤2.5MB).
- **추출 오프셋(초)**: adventure=8, friendship=2, family=4, growth=12, nature=8, magic=8. (전 트랙 t=30)

## 원본 소스 파일 (재현용, 리포에는 미포함)

- `happy_adveture.mp3` — https://opengameart.org/sites/default/files/happy_adveture.mp3
- `bu-offensive-birds.mp3` — https://opengameart.org/sites/default/files/bu-offensive-birds.mp3
- `song17.mp3` — https://opengameart.org/sites/default/files/song17.mp3
- `flowerbed_fields.ogg` — https://opengameart.org/sites/default/files/flowerbed_fields.ogg
- `feel_good_island_loop_0.ogg` — https://opengameart.org/sites/default/files/feel_good_island_loop_0.ogg
- `4_music_box_tracks_ogg.zip` (→ `musicbox4_happy_polka.ogg`) — https://opengameart.org/content/4-music-box-tracks

## 검수 유의 (미완 항목)

큐레이션은 **파일명·태그·설명·duration 휴리스틱** 기반(작업 환경 청감 불가). 실제 청감 QA — 루프 이음새 자연스러움, 테마 적합도, 볼륨 균형, "아이들이 좋아할 밝음" 최종 판정 — 는 사용자 청취로 이월. 본선 기각 시 즉시 스왑 가능한 **테마별 차선 후보(대안 풀) 6종**은 세션 scratchpad `bgm-alt/`에 동일 가공 규격으로 준비됨(2차 큐레이션 보고서 `.superpowers/sdd/bgm-v2-report.md` 참조).
