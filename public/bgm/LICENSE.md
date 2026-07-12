# Little Tale — 앰비언트 BGM 라이선스

무대 모드(게임화 2단계) 6종 앰비언트 BGM. **전부 CC0 (Creative Commons Zero / Public Domain)** — 표기 의무 없음. 아래는 출처 추적·재현을 위한 기록(법적 의무 아님).

경로 계약: `bgmCore.ts` `BGM_THEMES` → `/bgm/{theme}.mp3`. 파일명 정확 일치 필수.

## 트랙 표

| 테마 파일 | 원제 (사용 트랙) | 작자 | 출처 URL | CC0 확인 근거 |
|---|---|---|---|---|
| `adventure.mp3` | Park ambiences — `park_ambience_birds.wav` (비 오기 전 새소리·나무) | Thimras | https://opengameart.org/content/park-ambiences | 페이지 라이선스 배지 "CC0 (public domain zero 1.0)" |
| `nature.mp3` | Park ambiences — `park_ambience_river.wav` (낮은 단차 위로 흐르는 시냇물·새·개구리) | Thimras | https://opengameart.org/content/park-ambiences | 페이지 라이선스 배지 "CC0 (public domain zero 1.0)" |
| `magic.mp3` | 4 Music Box Tracks — `musicbox2_cute_tune.ogg` (오르골 귀여운 선율) | Aureolus_Omicron | https://opengameart.org/content/4-music-box-tracks | 페이지 명시 "CC0. No credit required." |
| `friendship.mp3` | Calm Ambient 1 (Synthwave 4k) — `001_Synthwave_4k_0.mp3` (따뜻한 릴랙스 패드) | cynicmusic (Alex) | https://opengameart.org/content/calm-ambient-1-synthwave-4k | 페이지 CC0 배지 → creativecommons.org/publicdomain/zero/1.0/ |
| `family.mp3` | Calm Ambient 3 (Lifewave 2k) — `006_lifeWave2k_0.mp3` (포근한 패드+피아노) | cynicmusic (The Cynic Project) | https://opengameart.org/content/calm-ambient-3-lifewave-2k | 페이지 CC0 배지 → creativecommons.org/publicdomain/zero/1.0/ |
| `growth.mp3` | First Light Particles — `first_light_particles_0.wav` (아침 빛 같은 앰비언트 패드+피아노) | Yoiyami | https://opengameart.org/content/first-light-particles-–-cc0-atmospheric-pianoambient-track | 페이지 명시 "CC0 1.0 Universal (Public Domain)" |

원곡 6종 모두 서로 다른 트랙(adventure·nature는 동일 제출물의 서로 다른 필드 레코딩). 가사·강한 멜로디의 "노래" 없음 — 스펙 §4 가드레일 ①(앰비언트 전용) 준수. magic은 오르골(music box) 선율로, 스펙이 명시한 "오르골/차임" 성격에 해당.

## 가공 방법 (전 트랙 공통)

원본에서 안정적인 앰비언트 구간 25초를 추출 후:

```
ffmpeg -y -ss <offset> -i <src> -t 25 \
  -af "loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=in:st=0:d=0.3,afade=t=out:st=24.7:d=0.3" \
  -ac 1 -codec:a libmp3lame -b:a 96k /bgm/<theme>.mp3
```

- **루프 이음새**: 시작/끝 0.3초 페이드로 클릭·DC 경계 제거(`audio.loop=true` 반복 재생 대비).
- **볼륨 정규화**: `loudnorm I=-16 LUFS`로 6트랙 일관화(한 트랙만 크게 들리는 것 방지). 측정 mean_volume 범위 -15.6 ~ -17.6 dB. (최초 I=-23은 앱 볼륨 30% 곱 후 비가청 수준이라 2026-07-12 상향 재인코딩.)
- **포맷**: mono 96kbps MP3. 각 ≈ 300KB(≤400KB), 총 ≈ 1.8MB(≤2MB).
- **추출 오프셋(초)**: adventure=90, nature=90, magic=24, friendship=40, family=50, growth=40.

## 원본 소스 파일 (재현용, 리포에는 미포함)

- `park_ambience_birds.wav`, `park_ambience_river.wav` — https://opengameart.org/sites/default/files/
- `4_music_box_tracks_ogg.zip` (→ `musicbox2_cute_tune.ogg`)
- `001_Synthwave_4k_0.mp3`, `006_lifeWave2k_0.mp3`, `first_light_particles_0.wav`

## 검수 유의 (미완 항목)

큐레이션은 **파일명·태그·설명·duration 휴리스틱** 기반(작업 환경 청감 불가). 실제 청감 QA — 루프 이음새 자연스러움, 테마 적합도, 볼륨 균형 — 는 사용자 청취로 이월.
