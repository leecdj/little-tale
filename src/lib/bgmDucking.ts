/**
 * [S20 배치2 · 감사 P2 "오디오 위생 — 덕킹 조건"] 무대 BGM을 낮출지 판정 — 순수.
 *
 * 덕킹은 "지금 목소리가 나오니 음악을 낮춘다"는 뜻이다. 그런데 기존 조건
 * (`readAloud && sayBubbles.length > 0 && !choicesReady`)은 **버블이 진행 중이기만 하면**
 * 낮췄다. 읽어주기가 켜져 있어도 TTS 회로가 열린 세션(429·연속 실패)에서는 버블이
 * 텍스트 전용 타이머로만 흐르므로, **아무 목소리도 없는데 음악만 작아진 구간**이 생긴다.
 * 아이에겐 "소리가 왜 이렇게 작지"로, 부모에겐 고장으로 읽힌다.
 *
 * 그래서 "낭독이 실제로 가능한가"(회로 닫힘 + 오디오 언락)를 조건에 넣는다.
 * 판정이 틀려도 손해는 음악 볼륨뿐 — 체인·게이트는 건드리지 않는다.
 */
export function shouldDuckBgm(opts: {
  readAloud: boolean;
  /** 버블 시퀀스 진행 중 (sayBubbles 있고 아직 선택지 안 열림) */
  bubbleSequenceActive: boolean;
  /**
   * 단건 낭독(힌트 카드 라벨·제목 후보)이 **실제로 재생 중** — 버블 시퀀스 밖의 두 번째 목소리 층.
   *
   * 왜 별도 축인가: 이 낭독은 선택지가 열린 뒤(=bubbleSequenceActive가 false가 된 뒤)에만
   * 일어난다. 위 조건만으로는 아이가 스피커를 눌러 목소리가 나오는 내내 음악이 원래 볼륨이라
   * 두 소리가 같은 크기로 겹쳤다 — 비독해 아동에게는 그 라벨이 유일한 의미 전달자다.
   */
  voicePlaying?: boolean;
  /** TTS 회로가 열려 있으면 이 세션엔 목소리가 안 나온다 */
  ttsCircuitOpen: boolean;
  /** 자동재생 언락 전이면 소리가 안 난다(첫 제스처 전 모바일) */
  audioUnlocked: boolean;
}): boolean {
  // 아래 게이트들은 전부 "목소리가 나올까"의 **추정**이다. 재생이 이미 시작됐다면
  // 추정할 것이 없다 — 소리가 나는 중이니 낮춘다.
  if (opts.voicePlaying) return true;
  if (!opts.readAloud) return false;
  if (!opts.bubbleSequenceActive) return false;
  if (opts.ttsCircuitOpen) return false;   // 목소리가 없을 세션 — 음악을 낮출 이유가 없다
  if (!opts.audioUnlocked) return false;   // 아직 아무 소리도 못 내는 상태
  return true;
}
