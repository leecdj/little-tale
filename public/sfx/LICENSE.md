# SFX 라이선스

이 디렉토리의 효과음은 전부 [Kenney](https://kenney.nl) CC0 (퍼블릭 도메인) 에셋에서
큐별로 선별해 mp3로 변환한 것이다.

## 출처 팩 (전부 CC0 1.0 Universal)

- **Interface Sounds** — https://kenney.nl/assets/interface-sounds
- **Music Jingles** — https://kenney.nl/assets/music-jingles

> 참고: 원 브리프의 "Casual Game Sounds" 팩은 현재 kenney.nl에서 제공되지 않아(재편됨),
> 동일 CC0 저자(Kenney)의 **Music Jingles** 팩으로 팡파레·수집음을 대체했다.

## 라이선스

- **CC0 1.0 Universal** — http://creativecommons.org/publicdomain/zero/1.0/
- 개인·교육·상업 프로젝트에 자유롭게 사용 가능. 표기 의무 없음(자발적 크레딧).

## 변환

- 원본은 ogg → `ffmpeg -i <src.ogg> -codec:a libmp3lame -qscale:a 4 <dest>.mp3` (q4)
- ogg → mp3 변환 이유: iOS Safari가 ogg 미재생.

## 큐별 원본 매핑

| 배치 파일 | 원본 (팩 / 파일) | 길이 |
|---|---|---|
| `card-appear.mp3` | Interface Sounds / `open_001.ogg` | 0.15s |
| `card-select-1.mp3` | Interface Sounds / `click_001.ogg` | 0.10s |
| `card-select-2.mp3` | Interface Sounds / `confirmation_001.ogg` | 0.29s |
| `card-select-3.mp3` | Interface Sounds / `select_003.ogg` | 0.38s |
| `scene-complete.mp3` | Music Jingles / `jingles_STEEL04.ogg` | 0.91s |
| `fragment-collect.mp3` | Music Jingles / `jingles_PIZZI00.ogg` | 0.49s |
| `page-flip.mp3` | Interface Sounds / `scroll_001.ogg` | 1.00s |
