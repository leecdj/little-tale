/**
 * [게임화 2단계-피벗] 채팅방 풀스크린 테마 배경 — 채팅 UI는 그대로, 방의 "벽지"만 테마 이미지로.
 * ADR-0008: 씬별 분위기 진화(2026-07-14 사용자 확정) — 씬(=ceil(q/2)) 5장이 이야기 진행
 * (아침→출발→어스름→절정→노을)을 따라 3.2초 슬로우 크로스페이드로 물듦.
 *
 * 반응형(2026-07-15 사용자 확정): 한 장으론 모바일(세로)·데스크탑(가로) 선명도를 둘 다 못 잡아
 * (요구 비율 정반대) — <picture>로 화면폭별 서빙: 기본 {theme}-{n}.webp=모바일 세로(3:4·864×1184),
 * (min-width:768px) {theme}-{n}-wide.webp=데스크탑 가로(16:9·1344×768).
 * 씬-우선: 씬 파일을 곧장 표시(옛 테마 1장 플래시 없음), 로드 실패 시에만 테마 1장→그라데이션.
 * src 선택은 pickBackdropSrc(순수·테스트됨). 씬은 시드 고정 또는 막/목표 전환이라 순차적이지 않아
 * 다음 씬 프리로드는 제거했고, 현재 씬(모바일·데스크탑 변형)만 프리로드해 로드 실패를 조기 감지한다.
 */
import { useEffect, useState } from "react";
import { AnimatePresence, m } from "motion/react";
import {
  sceneBgSrc,
  sceneBgSrcForScene,
  sceneBgSrcForSceneWide,
  pickBackdropSrc,
} from "@/lib/sceneProgress";

interface StageBackdropProps {
  theme: string;
  /**
   * 표시할 장면 — 숫자(1~5, 클램프) 또는 씬 키 문자열(목표 배경 예: "s1-g0-a2"). 호출부가
   * bgKeyFor(목표 배경) ?? sceneKeyForActSeed(시드 씬) ?? currentSceneIndex(폴백)로 결정.
   * 파일명 = {theme}-{scene}(-wide).webp.
   */
  scene: number | string;
}

/** 씬 전환 디졸브 — 벽지는 벽지로: 줌·팬 없이 opacity만 (과자극 경계) */
const CROSSFADE_S = 3.2;
/**
 * 배경 농도 [확정 · 2026-07-26 사용자].
 * 이력: 스펙 §7.12 초안 0.16 → 0.55(무대감) → 0.78 → **0.92**.
 * ⚠️ 흐림(blur)은 걸지 않는다 — 애써 그린 일러스트가 뭉개진다. **불투명도만** 올린다(사용자 확정).
 * 1.00으로 가지 않는 이유: 아래 stageBackgrounds 테마 그라데이션이 아주 옅게 비쳐야
 * 장면 크로스페이드(3.2s) 중 이음새가 부드럽고, 이미지 로드 실패 시 테마 색이 바로 받는다.
 *
 * ⚠️ 옛 상한선 근거("말풍선·입력영역은 불투명 카드라 농도와 무관")는 **무효다.**
 *    같은 커밋(#497)이 말풍선을 반투명 유리로 바꿔 그 전제를 그 자리에서 깼다.
 *    이제 농도를 받아내는 것은 세 겹 — 말풍선(material-thick)·이름표(material-regular)·
 *    그리고 아래 stage-air/stage-scrim이다. **농도를 다시 만지려면 이 세 겹을 함께 본다.**
 * 농도 자체는 0.92 유지 [2026-07-26 CEO 재확인] — 산만함의 원인은 농도가 아니라 깊이 부재였다.
 */
const BACKDROP_OPACITY = 0.92;
/** 데스크탑 판정 폭 — 이 이상이면 가로(-wide) 변형 서빙 */
const DESKTOP_MEDIA = "(min-width: 768px)";

export const StageBackdrop = ({ theme, scene }: StageBackdropProps) => {
  /** 로드 실패 확정(프로브·img onError) — 재시도 안 함 */
  const [failed, setFailed] = useState<Record<string, boolean>>({});

  // 현재 씬을 프리로드(모바일·데스크탑 변형 둘 다) — 실패 조기 감지 후 폴백.
  // (씬은 시드로 고정 또는 3막 전환이라 순차 +1 프리로드는 불필요 — 제거)
  useEffect(() => {
    for (const cand of [sceneBgSrcForScene(theme, scene), sceneBgSrcForSceneWide(theme, scene)]) {
      if (failed[cand]) continue;
      const img = new Image();
      img.onerror = () => setFailed((f) => ({ ...f, [cand]: true }));
      img.src = cand;
    }
    // failed는 결과 기록일 뿐 재프로브 트리거 아님 (무한루프 방지)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, scene]);

  const themeSrc = sceneBgSrc(theme);
  const sceneSrc = sceneBgSrcForScene(theme, scene);
  const wideSceneSrc = sceneBgSrcForSceneWide(theme, scene);
  const themeFailed = !!failed[themeSrc];
  const portraitSrc = pickBackdropSrc(sceneSrc, themeSrc, !!failed[sceneSrc], themeFailed);
  const wideSrc = pickBackdropSrc(wideSceneSrc, themeSrc, !!failed[wideSceneSrc], themeFailed);
  // img 기본 src — portrait 우선, 없으면 wide(데스크탑만 정상인 희귀 케이스에도 데스크탑은 배경 유지).
  const imgSrc = portraitSrc ?? wideSrc;

  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden>
      <AnimatePresence initial={false}>
        {imgSrc && (
          <m.div
            key={imgSrc}
            initial={{ opacity: 0 }}
            animate={{ opacity: BACKDROP_OPACITY }}
            exit={{ opacity: 0 }}
            transition={{ duration: CROSSFADE_S, ease: "easeInOut" }}
            className="absolute inset-0"
          >
            <picture>
              {wideSrc && <source media={DESKTOP_MEDIA} srcSet={wideSrc} />}
              <img
                src={imgSrc}
                alt=""
                // stage-air = 공기원근(채도 −50%·명도 −12%) — 배경을 뒤로 보낸다. blur 없음(형태 보존).
                // 명도를 **내리는** 이유(옛 +5%에서 뒤집힘)와 채도·명도가 한 쌍인 이유 = index.css 주석.
                className="stage-air absolute inset-0 h-full w-full object-cover"
                onError={(e) => {
                  // 실제 실패한 변형을 currentSrc로 판별 — wide(데스크탑)/scene/theme 중 해당 키만 기록.
                  // (항상 portraitSrc로 기록하면 데스크탑 wide 실패가 멀쩡한 모바일까지 강등시킴)
                  const cur = e.currentTarget.currentSrc || e.currentTarget.src;
                  const bad = [wideSceneSrc, sceneSrc, themeSrc].find((s) => cur.endsWith(s));
                  if (bad) setFailed((f) => ({ ...f, [bad]: true }));
                }}
              />
            </picture>
          </m.div>
        )}
      </AnimatePresence>
      {/* 스크림은 씬 이미지가 있을 때만 — 없으면 테마 그라데이션뿐이라 덧댈 것이 없다.
          AnimatePresence **밖**에 두는 이유: 씬이 바뀌어도 조명은 그대로여야 한다.
          안에 넣으면 3.2s 크로스페이드마다 스크림이 같이 깜빡인다. */}
      {imgSrc && <div className="stage-scrim absolute inset-0" />}
      {/* [S10] 극저빈도 빛입자 — 사고 시간(최장 체류)에 방이 완전히 멎지 않게. 개당 16s+
          주기·딜레이 분산이라 화면엔 대개 1개만 떠 있다(과자극 경계 — 벽지는 벽지로 원칙과
          공존: 배경 이미지는 그대로, 공기 중 입자만). 스크림 위 = 조명과 같은 층.
          reduced-motion: 컨테이너째 숨김(멈춘 입자는 얼룩으로 보인다). */}
      {imgSrc && (
        <div className="absolute inset-0 motion-reduce:hidden">
          {STAGE_MOTES.map((mote, i) => (
            <span
              key={i}
              className="ww-stage-mote absolute rounded-full"
              style={{
                left: mote.left,
                bottom: mote.bottom,
                width: mote.size,
                height: mote.size,
                animationDelay: mote.delay,
                animationDuration: mote.duration,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
};

/** [S10] 빛입자 3개 — 위치·크기·주기를 흩어 "가끔 하나"만 보이게 (전부 겹치면 눈이 좇는다) */
const STAGE_MOTES = [
  { left: "16%", bottom: "22%", size: 7, delay: "0s", duration: "16s" },
  { left: "58%", bottom: "30%", size: 5, delay: "6.5s", duration: "19s" },
  { left: "82%", bottom: "18%", size: 6, delay: "12s", duration: "17s" },
] as const;
