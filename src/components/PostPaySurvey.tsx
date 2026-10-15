/**
 * 결제 후 만족도 서베이 카드 (F10 — 2026-07-29 마케팅 감사).
 *
 * 익명 계약(개인정보 처리방침 §2 수집 항목과 정합):
 * - 점수 {book,child,reco,again}은 유저 연결 없이 funnel_events 카운터로만 집계된다.
 * - **선택 자유서술(2026-07-31 추가)** — 쓰면 `survey_comments`에 저장되지만 그 표에는
 *   작성자 식별 컬럼이 없고 날짜만 남는다. **전화번호·이메일·URL**은 서버가 지운다
 *   (`_shared/surveyComment.ts` — SNS 아이디·핸들은 못 잡는다. 문구를 그보다 넓히지 말 것).
 *   ⚠️ 이 항목 때문에 개인정보처리방침 §2 표에 행이 추가됐다 — 문구를 바꾸려면 그 표도 같이.
 * - 제출/닫기 여부는 이 기기(localStorage/sessionStorage)에만 남는다.
 *
 * 노출 계약: 결제 완료(hasPaidDigital) 화면에서만 렌더 — 호출부(PreviewStory 완성 섹션)가 보장.
 * 이미지 생성 진행 여부와 무관하게 묻는다(만족도는 이야기·경험에 대한 질문이라서).
 */
import { useEffect, useRef, useState } from "react";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  SURVEY_QUESTIONS,
  SURVEY_MIN_SCORE,
  SURVEY_MAX_SCORE,
  isCompleteSurvey,
  surveyDoneStorageKey,
  COMMENT_MAX_LENGTH,
  type SurveyKey,
} from "@/lib/postPaySurvey";
import { cn } from "@/lib/utils";

const DISMISS_SESSION_KEY = "surveyDismissed";

function readDone(storyId: string | null | undefined): boolean {
  try {
    return localStorage.getItem(surveyDoneStorageKey(storyId)) === "true";
  } catch {
    return false; // 저장소 접근 불가(프라이빗 모드 등)면 그냥 보여준다 — 치명 경로 아님
  }
}

function readDismissed(): boolean {
  try {
    return sessionStorage.getItem(DISMISS_SESSION_KEY) === "true";
  } catch {
    return false;
  }
}

/**
 * 별 5개 한 줄 — 접힌 모바일 행과 펼친 문항이 **같은 마크업**을 쓴다.
 * 두 벌로 두면 탭 영역(44px)·roving tabIndex 규칙이 한쪽에서만 지켜지는 사고가 난다.
 */
const StarRow = ({
  label,
  value,
  onPick,
}: {
  label: string;
  value: number | undefined;
  onPick: (score: number) => void;
}) => (
  <div role="radiogroup" aria-label={label} className="flex gap-0.5 shrink-0">
    {Array.from({ length: SURVEY_MAX_SCORE }, (_, i) => i + 1).map((score) => {
      const active = (value ?? 0) >= score;
      /* roving tabIndex(ARIA radiogroup) — 그룹당 Tab 스톱 1개(선택값, 없으면 1점).
         화살표로 이웃 별을 선택+포커스 이동. 별 5개가 전부 Tab 스톱이면
         키보드 사용자가 서베이 하나에 15번 Tab을 눌러야 한다. */
      const tabbable = value === score || (value == null && score === SURVEY_MIN_SCORE);
      return (
        <button
          key={score}
          type="button"
          role="radio"
          aria-checked={value === score}
          aria-label={`${score}점`}
          tabIndex={tabbable ? 0 : -1}
          onClick={() => onPick(score)}
          onKeyDown={(e) => {
            const next =
              e.key === "ArrowRight" || e.key === "ArrowUp"
                ? Math.min(score + 1, SURVEY_MAX_SCORE)
                : e.key === "ArrowLeft" || e.key === "ArrowDown"
                  ? Math.max(score - 1, SURVEY_MIN_SCORE)
                  : null;
            if (next === null) return;
            e.preventDefault();
            if (next === score) return;
            onPick(next);
            const sibling =
              next > score ? e.currentTarget.nextElementSibling : e.currentTarget.previousElementSibling;
            (sibling as HTMLButtonElement | null)?.focus();
          }}
          className="h-9 w-9 grid place-items-center rounded-full touch-target
            active:scale-95 transition-transform"
        >
          <Star
            className={cn(
              "w-[22px] h-[22px] transition-colors",
              active ? "text-gold fill-current" : "text-muted-foreground/35",
            )}
            aria-hidden
          />
        </button>
      );
    })}
  </div>
);

export const PostPaySurvey = ({
  storyId,
  className,
  compact = false,
  topDivider = false,
}: {
  storyId: string | null;
  /** 완독 화면 2열 레이아웃에 들어갈 때 폭 클래스를 부모가 준다(md:flex-1). */
  className?: string;
  /**
   * 모바일 완독 블록 — **첫 문항 한 줄만** 펼쳐 둔다(별을 누르면 나머지가 열린다).
   * 왜: 390px에서 이 카드 혼자 420px였다(실측 2026-08-15). 완성 카드·다음 모험까지
   * 합치면 책 아래가 978px = 1.16화면이라 "끝났다"는 감각이 스크롤에 묻혔다.
   * 🔴 접힌 상태에서는 **제출이 불가능하다** — 프라이버시 고지(누가 썼는지 저장 안 함)는
   * 펼친 화면에 있고, 펼치지 않으면 자유서술·제출 버튼 자체가 없다. 고지 계약 유지.
   */
  compact?: boolean;
  /**
   * 모바일 완독 블록에서 **바로 위에 형제가 있을 때** 위쪽 구분선을 이 카드가 직접 그린다.
   * 🔴 부모가 형제 divider를 그리면 안 되는 이유: 이 컴포넌트는 제출·닫기 뒤
   * localStorage로 **스스로 사라진다**. 부모는 그걸 못 보므로 서베이가 사라진 재방문에서
   * 선만 남아 다음 divider와 붙어 2px 줄로 보였다(reviewer 지적 2026-08-15).
   * 선이 카드와 한 몸이면 카드가 사라질 때 선도 같이 사라진다.
   */
  topDivider?: boolean;
}) => {
  const [draft, setDraft] = useState<Partial<Record<SurveyKey, number>>>({});
  /** 선택 자유서술 — 비어 있어도 제출된다(별 3개만 필수). */
  const [comment, setComment] = useState("");
  const [phase, setPhase] = useState<"idle" | "submitting" | "thanks">("idle");
  const [softError, setSoftError] = useState(false);
  const [hidden, setHidden] = useState(() => readDone(storyId) || readDismissed());
  /** compact에서 첫 별을 누른 순간 펼쳐진다. 데스크탑(compact=false)은 늘 펼침. */
  const [opened, setOpened] = useState(false);
  /**
   * 펼친 직후 **방금 누른 별로 포커스를 되돌린다**. 접힘 행이 통째로 언마운트되므로
   * 그냥 두면 포커스가 body로 떨어져, 키보드 사용자는 방금 연 문항·고지·제출 버튼을
   * 처음부터 Tab으로 다시 찾아야 한다(WCAG 2.4.3 — reviewer 지적 2026-08-15).
   */
  const pendingFocusRef = useRef<number | null>(null);
  const firstRowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const score = pendingFocusRef.current;
    if (score == null) return;
    pendingFocusRef.current = null;
    const star = firstRowRef.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[score - 1];
    star?.focus();
  }, [opened]);

  if (hidden) return null;

  /* 카드 껍데기는 **데스크탑에서만** 입는다 — 모바일에서는 부모(완독 블록)가 이미
     테두리 한 겹을 두르고 있어, 여기서 또 두르면 카드 안의 카드가 된다. */
  /* 🔒 `md:p-5`의 **좌우 값**은 완독 화면 2열의 등폭 계약에 묶여 있다(2026-08-16 편집장 제약).
     두 열 다 `md:flex-1`(=`flex:1 1 0%`)인데 flex-basis는 content-box 기준이라 좌우 패딩이
     공간 배분 **뒤에** 더해진다 — 왼쪽 열(PreviewStory 완독 블록)이 같은 `md:px-5`를 갖고
     있어야 폭이 같다(안 맞으면 420 : 460으로 어긋난다, 실측). 여기를 바꾸면 그쪽도 함께
     바꾸고 1440px에서 폭을 재실측할 것.
     ⚠️ `cn`은 twMerge라 호출부 `className`이 이 패딩을 조용히 덮어쓴다 — 호출부에서 `md:p-*`를
        넘기는 것도 같은 계약 위반이다(reviewer 지적 2026-08-16). */
  const shell = cn("flex flex-col gap-4 px-4 py-4 md:rounded-xl md:border md:border-border/60 md:bg-card md:p-5", className);

  /* 모바일 전용 상단 구분선 — 음수 마진으로 카드 좌우 패딩을 지워 전폭으로 긋는다.
     아래 간격은 부모 flex의 gap-4가 준다. */
  const TopDivider = () =>
    topDivider ? <div className="h-px bg-border/60 -mx-4 -mt-4 md:hidden" aria-hidden /> : null;

  /* ── 접힘(모바일 기본) — 첫 문항 한 줄. 별 하나 = 점수 기록 + 펼치기 ── */
  if (compact && !opened && phase === "idle") {
    const first = SURVEY_QUESTIONS[0];
    return (
      <div className={shell}>
        <TopDivider />
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-foreground/85 break-keep min-w-0">{first.label}</p>
          <StarRow
            label={first.label}
            value={draft[first.key]}
            onPick={(score) => {
              setDraft((d) => ({ ...d, [first.key]: score }));
              pendingFocusRef.current = score;
              setOpened(true);
            }}
          />
        </div>
      </div>
    );
  }

  const submit = async () => {
    if (!isCompleteSurvey(draft) || phase === "submitting") return;
    setPhase("submitting");
    setSoftError(false);
    // comment는 **비었으면 아예 보내지 않는다** — 서버가 빈 문자열을 받고 판단하게 하는 것보다
    // 필드 자체가 없는 편이 계약이 좁고, 엣지의 "허용 필드 외 거부" 검사와도 잘 맞는다.
    const trimmed = comment.trim();
    const { data, error } = await supabase.functions.invoke("submit-survey", {
      body: trimmed ? { ...draft, comment: trimmed } : draft,
    });
    const ok = !error && !!(data as { ok?: boolean } | null)?.ok;
    if (!ok) {
      // 서베이는 본 흐름이 아니다 — 조용히 재시도 가능 상태로 되돌린다(감사 F7 정직 UX).
      setPhase("idle");
      setSoftError(true);
      return;
    }
    try {
      localStorage.setItem(surveyDoneStorageKey(storyId), "true");
    } catch {
      /* 저장 실패 시 다음 방문에 다시 보일 뿐 — 무해 */
    }
    setPhase("thanks");
  };

  const dismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_SESSION_KEY, "true");
    } catch {
      /* no-op */
    }
    setHidden(true);
  };

  if (phase === "thanks") {
    return (
      /* 구분선은 카드 맨 위에 붙고 인사말만 가운데 — 종전처럼 shell 전체를 grid로 덮으면
         구분선까지 가운데로 끌려와 전폭 선이 아니라 짧은 토막이 된다. */
      <div className={cn(shell, "text-center")}>
        <TopDivider />
        <div className="flex-1 grid place-content-center">
          <p className="text-sm font-semibold text-foreground break-keep">
            들려주셔서 고마워요!
          </p>
          <p className="text-xs text-muted-foreground mt-1 break-keep">
            다음 이야기를 더 좋게 만드는 데 소중히 쓸게요.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={shell}>
      <TopDivider />
      {/* [2026-08-16 편집장 확정] 고지는 여기서 **자유입력칸 옆으로 내려갔다**(아래 참조).
          제목만 남는다 — 별점만 줄 사람에게 카드 첫 줄부터 개인정보 이야기를 읽힐 이유가 없다. */}
      <div className="text-center">
        <h3 className="font-bold text-foreground text-sm">오늘의 책, 어땠나요?</h3>
      </div>

      {/* [레이아웃 2026-07-31] 라벨과 별을 **한 줄**로 — 문항당 2줄이던 것이 1줄이 되어
          카드 세로가 절반이 된다(완독 화면이 너무 길다는 편집장 지적). 좁은 폭에서 라벨이
          감기면 별이 밀리므로 라벨은 `min-w-0 break-keep`, 별 묶음은 `shrink-0`으로 고정.
          ⚠️ 모바일(390px)에서 라벨이 2줄로 감기는 건 **의도된 타협**이다 — `touch-target`이
          별 버튼에 min 44px를 강제해(5개 = 220px) 라벨 몫이 ~100px밖에 안 남는다.
          1줄로 만들려면 탭 영역을 44px 아래로 깎아야 하므로 하지 않는다(접근성 후퇴).
          별 크기를 줄이는 "개선"은 min-width에 막혀 효과도 없다. */}
      <div className="space-y-3">
      {SURVEY_QUESTIONS.map(({ key, label }, i) => (
        <div
          key={key}
          /* 첫 문항에만 ref — 접힘에서 펼칠 때 방금 누른 별로 포커스를 되돌리는 자리다. */
          ref={i === 0 ? firstRowRef : undefined}
          className="flex items-center justify-between gap-2"
        >
          <p className="text-xs font-semibold text-foreground/85 break-keep min-w-0">{label}</p>
          <StarRow
            label={label}
            value={draft[key]}
            onPick={(score) => setDraft((d) => ({ ...d, [key]: score }))}
          />
        </div>
      ))}
      </div>

      {/* 선택 자유서술 — 별점 **아래**에 둔다. 위에 두면 빈 입력창이 문턱처럼 보여
          점수만 주려던 사람도 멈칫한다(응답률 손해). 라벨에 "선택"을 명시. */}
      <div className="space-y-1.5">
        <label
          htmlFor="survey-comment"
          className="text-xs font-semibold text-foreground/85 break-keep block"
        >
          더 하고 싶은 말 <span className="font-normal text-muted-foreground">(선택)</span>
        </label>
        {/* 🔴 **수집 고지다 — 장식이 아니다.** 이 아래 칸에 쓴 글은 서버(`survey_comments`)에
            저장되고, 이 문장은 개인정보처리방침 §2 표의 "만족도 의견 글" 행과 짝이다
            (`src/pages/PrivacyPolicy.tsx`). 지우면 **수집은 하는데 수집 화면엔 안내가 없는**
            상태가 된다 — 심사·아동 개인정보 감사에서 정확히 이 형태가 걸린다.
            🚫 문장만 지우지 말 것. 정말 없애려면 **자유입력칸을 함께 없애고** 처리방침 §2
               행도 같이 지운다(안 모으면 안 알려도 된다).
            [2026-08-16 편집장 확정] 자리는 카드 제목 아래 → **이 칸 바로 위**로 옮겼다.
            수집이 실제로 일어나는 자리에 붙어야 고지로서 제 일을 하고, 별점만 줄 사람은
            읽지 않아도 된다. 입력 **전에** 읽혀야 하므로 칸 아래가 아니라 위다.
            ⚠️ "연락처"처럼 넓히지 말 것 — 서버가 잡는 건 전화번호·이메일·URL뿐이다
               (`_shared/surveyComment.ts`). 문구를 바꾸면 처리방침 §2도 함께. */}
        {/* 크기는 11px에서 멈춘다 — 편집장 지시는 "작게"였고 10px까지 내려 봤지만, 이건
            **법적 고지**라 읽히지 않으면 존재 이유가 없다. 리포의 작은 글씨는 11px이 71곳,
            10px이 16곳으로 11px이 사실상 바닥값이고, 위 라벨(12px)보다 작으면 "작게"는
            이미 성립한다. 잡음을 줄인 건 크기가 아니라 **자리**다(카드 첫 줄 → 입력칸 위). */}
        <p
          id="survey-comment-notice"
          className="text-[11px] leading-relaxed text-muted-foreground break-keep"
        >
          누가 썼는지는 저장하지 않아요 — 전화번호·이메일은 지우고 보관해요.
        </p>
        <textarea
          id="survey-comment"
          /* 고지를 칸에 **묶는다** — 스크린리더가 칸에 들어올 때 같이 읽는다. 시각 사용자만
             보는 고지는 고지가 아니다(WCAG 3.3.2 · 아동 개인정보 감사 항목). */
          aria-describedby="survey-comment-notice"
          value={comment}
          onChange={(e) => {
            setComment(e.target.value);
            // 쓰는 만큼 늘어난다 — 기본 2줄로 카드를 짧게 유지하되, 몇 문장 쓰는 사람이
            // 2줄 스크롤 안에 갇히지 않게. 상한(≈6줄)을 둬 카드가 화면을 먹지 않게 막는다.
            const el = e.currentTarget;
            el.style.height = "auto";
            el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
          }}
          maxLength={COMMENT_MAX_LENGTH}
          rows={2}
          placeholder="어떤 점이 좋았는지, 뭐가 아쉬웠는지 편하게 적어 주세요."
          className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2
            text-[13px] text-foreground placeholder:text-muted-foreground/70
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring
            focus-visible:ring-offset-2"
        />
        {/* 글자수는 **가까워졌을 때만** 보여준다 — 늘 떠 있으면 "채워야 하는 칸"처럼 읽힌다. */}
        {comment.length > COMMENT_MAX_LENGTH - 60 && (
          <p className="text-[11px] text-right text-muted-foreground" aria-live="polite">
            {comment.length} / {COMMENT_MAX_LENGTH}
          </p>
        )}
      </div>

      {softError && (
        <p className="text-xs text-destructive text-center break-keep">
          지금은 보낼 수 없었어요 — 잠시 후 다시 눌러 주세요.
        </p>
      )}

      {/* 제출 + 건너뛰기를 **한 줄**로 — 둘 다 전폭이면 서베이만 버튼 2개 높이를 더 먹는다.
          "다음에요"는 보조 행동이라 폭도 작게(위계).
          mt-auto: 2열일 때 옆 완독 카드의 CTA와 바닥을 맞춘다. */}
      <div className="mt-auto flex items-center gap-2">
        {/* [버튼 위계 2026-07-31] 미응답=outline(조용함) → 전 문항 완료 시 default(오렌지)로 켜진다.
            왜 이렇게까지: 완독 화면엔 hero CTA(내 책장)+고정 툴바(읽어줄게)가 이미 오렌지다.
            제출을 처음부터 오렌지로 두면 **아무도 아직 답하지 않은 시점에** 오렌지가 3개가 되어
            주 CTA가 묻힌다(편집장 "버튼 색이 읽어주기랑 겹친다"). 색이 켜지는 순간을
            "보낼 준비 완료"로 미루면 경쟁 구간이 사라지고 색 변화 자체가 완료 신호가 된다.
            🚫 hero(그라데이션+글로우) 금지 — 스크롤 영역의 hero는 "내 책장에서 보기" 하나뿐이다.
            비활성 대비: WCAG 1.4.3은 disabled 컨트롤을 대비 최소치에서 면제한다(Incidental).
            ℹ️ `text-hero-ink`는 이제 **중복이다**(2026-08-14) — `--primary-foreground`가 순백에서
            `var(--hero-ink)`로 바뀌어 `default` variant가 그 자체로 4.83:1을 낸다. 이 덮어쓰기는
            같은 값을 한 번 더 쓰는 것이라 무해하고, 남겨 둔다(지워도 되지만 이 PR의 스코프 밖 —
            토큰 변경만으로 회귀가 없는지 보는 것이 먼저다). 옛 사정: 기본 잉크가 순백이라
            `--primary` 위에서 대비 3.0:1로 AA 미달이었고 여기만 개별로 빠져나가고 있었다. */}
        <Button
          variant={isCompleteSurvey(draft) ? "default" : "outline"}
          size="lg"
          onClick={submit}
          disabled={!isCompleteSurvey(draft) || phase === "submitting"}
          className={cn(
            "flex-1 rounded-full touch-target-lg transition-colors",
            isCompleteSurvey(draft) && "text-hero-ink",
          )}
        >
          {phase === "submitting" ? "보내는 중…" : "의견 보내기"}
        </Button>
        <Button
          variant="ghost"
          onClick={dismiss}
          className="h-11 px-3 text-[13px] text-muted-foreground shrink-0"
        >
          다음에요
        </Button>
      </div>
    </div>
  );
};
