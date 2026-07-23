# Little Tale — 밝은 인스트루멘털 BGM 라이선스

무대 모드(게임화 2단계) 6종 BGM. **전부 단일 CC0 (Creative Commons Zero / Public Domain)** — 표기 의무 없음. 아래는 출처 추적·재현을 위한 기록(법적 의무 아님).

> **2026-07-12 2차 큐레이션 — 밝은 인스트루멘털로 전면 교체.** 1차 잔잔한 앰비언트·필드 레코딩(새·물·패드) 6종을 사용자 판정("다 별로 — 아이들이 좋아할 밝은 음악이어야")에 따라 폐기하고, 밝고 경쾌한 **무가사 인스트루멘털**(칩튠·오르골·벨·플럭)로 전면 교체. 스펙 §4 가드레일 개정판(commit b7df15a: "밝고 경쾌한 무가사 인스트루멘털, 가사·보컬만 금지") 준수. 6종 모두 가사·보컬 없음.
>
> **2026-07-12 사용자 확정 후속 조정 (2건)**: ① **nature=새소리** — 2차 밝은 인스트루멘털 대신 1차 큐레이션의 새소리 필드 레코딩(`park_ambience_birds.wav`, 1차에서는 adventure 슬롯)으로 교체. 2차 전면 교체의 **예외**로 확정. ② **friendship은 대안 풀로 스왑** — 본선 We Are Prophet 대신 대안 풀의 Bouncy Hamster Dancing으로 교체.
>
> **2026-07-23 풀길이 재처리 + nature=노래 (사용자 확정).** ① **반복 체감 완화** — 6종이 30초 추출이라 seamless여도 반복 티가 난다는 사용자 판정 → 각 원본을 **풀길이로 재추출**(offset=0, 90초 캡). 최종: adventure 46.6s·family 39.4s·growth 90s·magic 90s·nature 57.6s. friendship은 원본이 30.3s(이미 풀길이)라 **유지**. ② **nature 새소리→노래** — "다른 테마처럼 노래로" 요청에 따라 새소리를 노래로 교체, 2026-07-12 새소리 예외를 되돌림. 재생은 `useBgm`의 **0.3s 크로스페이드 루프**(PR #412)가 시작/끝 페이드를 겹쳐 딥·패딩 갭 없이 재생(예전 `audio.loop=true` 하드루프의 루프 딥을 그 PR이 제거).
>
> **2026-07-23 nature 재교체 — Once Upon a Time (사용자 확정).** 첫 노래 후보 Feel Good Island Loop(피아노·마림바)이 다른 밝은 테마들 대비 **너무 잔잔**하다는 사용자 판정 → 더 밝고 발랄한 **Once Upon a Time**(TAD, 피아노+오케스트라)로 재교체. Island는 OGA-BY+CC0 이중이었으나 이 트랙은 **단일 CC0** — 표기 의무 없이 6종 모두 단일 CC0로 복귀.

경로 계약: `bgmCore.ts` `BGM_THEMES` → `/bgm/{theme}.mp3`. 파일명 정확 일치 필수.

## 트랙 표

| 테마 파일 | 원제 (사용 트랙) | 작자 | 출처 URL | CC0 확인 근거 | 성격(테마 매핑) |
|---|---|---|---|---|---|
| `adventure.mp3` | Happy Adventure (Loop) — `happy_adveture.mp3` | TinyWorlds | https://opengameart.org/content/happy-adventure-loop | 페이지 라이선스 배지 "CC0" | 밝고 통통 튀는 8-bit 칩튠 → 신나는 탐험(bouncy) |
| `magic.mp3` | 4 Music Box Tracks — `musicbox4_happy_polka.ogg` | Aureolus_Omicron | https://opengameart.org/content/4-music-box-tracks | 페이지 명시 "CC0. No credit required." | 경쾌한 오르골 폴카 → 반짝이는 magic |
| `friendship.mp3` | Bouncy Hamster Dancing (Menu Music) — `friendship-alt.mp3` | cynicmusic | https://opengameart.org/content/bouncy-hamster-dancing-menu-music | 페이지 라이선스 배지 "CC0" | "ridiculously infectious" 통통 튀는 명랑 → 친구와 신나게 노는 friendship (사용자 확정: 대안 풀 스왑) |
| `family.mp3` | Happy Lullaby (song17) — `song17.mp3` | cynicmusic (The Cynic Project) | https://opengameart.org/content/happy-lullaby-song17 | 페이지 배지 "CC0 (Public Domain)" | 벨·아르페지오, 밝고 포근 → 따뜻 family |
| `growth.mp3` | Flowerbed Fields [Loop] — `flowerbed_fields.ogg` | Zane Little Music | https://opengameart.org/content/flowerbed-fields-loop | 페이지 라이선스 배지 "CC0" | 밝고 귀여운 상승감 칩튠 → 밝은 상승감 growth |
| `nature.mp3` | Once Upon a Time (loop) — `once_upon_a_time_loop_0.mp3` | TAD | https://opengameart.org/content/once-upon-a-time-loop | 페이지 배지 "CC0 (Public Domain)" | 피아노+오케스트라, 발랄·몽환 → nature (사용자 확정 2026-07-23: 새소리→노래; Island 잔잔해서 재교체) |

원곡 6종 모두 서로 다른 트랙(작곡가 cynicmusic 2건 중복 — family·friendship — 스펙 "같은 작곡가는 허용" 범위). 가사·보컬 없음. `nature.mp3`는 2026-07-23부터 **Once Upon a Time**(TAD, 단일 CC0) — 새소리(Thimras)를 노래로 교체(Feel Good Island 경유 후 잔잔해서 재교체). **6종 전부 단일 CC0**.

## 가공 방법 (전 트랙 공통 — 2026-07-23 풀길이 규격)

원본을 **풀길이로 추출**(반복 체감 완화, offset=0·90초 캡) 후:

```
ffmpeg -y -ss 0 -i <src> -t <dur> \
  -af "loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=in:st=0:d=0.3,afade=t=out:st=<dur-0.3>:d=0.3" \
  -ac 1 -codec:a libmp3lame -b:a 96k /bgm/<theme>.mp3
```

- **루프 이음새**: 시작/끝 0.3초 선형 페이드. `useBgm`의 **0.3s 크로스페이드 루프**(PR #412)가 이 끝·시작 페이드를 겹쳐 합을 상수로 만들어 루프 딥 + mp3 패딩 갭을 제거한다. (예전 `audio.loop=true` 하드루프는 겹치지 않아 매 루프 ~0.6s 무음 딥 발생 — 그 수정이 #412.)
- **길이(초)**: adventure 46.6 · family 39.4 · growth 90(원본 105.9에서 캡) · magic 90(원본 171.4에서 캡) · nature 57.6 · friendship 30(원본 30.3=풀길이, 유지). offset=0 — 루프 트랙은 작곡 시작점을 보존.
- **볼륨 정규화**: `loudnorm I=-16 LUFS`. 측정 Integrated Loudness(ebur128): adventure -16.6 · family -17.8 · growth -16.3 · magic -16.0 · nature -18.1 · friendship -17.3 (범위 -16.0~-18.1). nature(Once Upon a Time)는 트랜지언트 피크가 높아 TP 한도(-1.5)에서 -18로 정착 — family(-17.8) 수준이라 무문제. 샘플 피크는 6종 모두 0 dBFS 부근(adventure +1.1·friendship +0.6 등)이나 앱 재생이 `BGM_BASE_VOLUME`(+낭독 덕킹)로 크게 감쇠하므로 출력 클리핑 없음.
- **포맷**: mono 96kbps MP3. 각 356KB~1.0MB, 총 ≈ 3.9MB (풀길이로 증가 — BGM은 무대 모드에서 테마별 1개씩 지연 로드하므로 초기 로드 무영향).
- **friendship 유지**: 2차 본선(We Are Prophet) 대신 대안 풀 Bouncy Hamster Dancing 가공본. 원본이 30.3s(이미 풀길이)라 2026-07-23 재처리 대상 아님.

## 원본 소스 파일 (재현용, 리포에는 미포함)

- `happy_adveture.mp3` — https://opengameart.org/sites/default/files/happy_adveture.mp3
- `song17.mp3` — https://opengameart.org/sites/default/files/song17.mp3
- `flowerbed_fields.ogg` — https://opengameart.org/sites/default/files/flowerbed_fields.ogg
- `4_music_box_tracks_ogg.zip` (→ `musicbox4_happy_polka.ogg`) — https://opengameart.org/content/4-music-box-tracks
- `once_upon_a_time_loop_0.mp3` — https://opengameart.org/sites/default/files/once_upon_a_time_loop_0.mp3 (nature 소스, 2026-07-23 최종)
- `feel_good_island_loop_0.ogg` — https://opengameart.org/sites/default/files/feel_good_island_loop_0.ogg (nature 첫 노래 후보 — 잔잔해서 Once Upon a Time으로 재교체, 미사용)
- `park_ambience_birds.wav` — https://opengameart.org/content/park-ambiences (nature 옛 새소리 소스 — 노래 교체로 미사용)
- Bouncy Hamster Dancing (Menu Music) — https://opengameart.org/content/bouncy-hamster-dancing-menu-music (friendship 대안 풀 소스, 가공본은 세션 scratchpad `bgm-alt/friendship-alt.mp3`)

## 검수 유의 (미완 항목)

큐레이션은 **파일명·태그·설명·duration 휴리스틱** 기반(작업 환경 청감 불가). 실제 청감 QA — 루프 이음새 자연스러움, 테마 적합도, 볼륨 균형, "아이들이 좋아할 밝음" 최종 판정 — 는 사용자 청취로 이월. 본선 기각 시 즉시 스왑 가능한 **테마별 차선 후보(대안 풀) 6종**은 세션 scratchpad `bgm-alt/`에 동일 가공 규격으로 준비됨(2차 큐레이션 보고서 `.superpowers/sdd/bgm-v2-report.md` 참조).
