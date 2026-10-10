import { useRef, useState } from "react";
import { Camera, Check, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { prepareChildPhoto } from "@/lib/childPhotoPrep";
import { checkChildPhoto, type PhotoVerdict } from "@/lib/childPhotoCheck";
import { startChildPhotoBase, dropChildPhotoBase } from "@/lib/childPhotoBase";
import { START_COPY, type StartLang } from "@/lib/landingStartCopy";

/**
 * 아이 사진 넣기(선택) — 주인공 카드 오른쪽 칸(2026-10-09 편집장 «왼쪽에 캐릭터, 오른쪽에 아이 사진 올리기 optional»).
 *
 * 순서: 칸을 누른다 → **동의 창**(보호자 확인 체크 + 쓰는 법 세 줄) → 폰의 사진 고르기(앨범·카메라) →
 *       폰 안에서 줄이고 다시 그린다(EXIF 제거) → 칸에 미리보기 + 빼기(×).
 * [2026-10-10 편집장 «다른 곳은 사진을 어떻게 찍어야 하는지 예시 사진과 함께 가이드를 준다»] 같은 창 맨 위에 **사진 가이드**
 *   (좋은 예 1 + 피할 예 3 + 한 줄 요령). 예시 사진은 **AI로 만든 가상의 아이**다(실존 인물 아님 — `public/assets/photo-guide/`).
 *   가이드는 매번 보이게 창을 항상 연다 — 한 번 켠 체크는 이 화면에 있는 동안 켜진 채로 남는다.
 * [2026-10-10 편집장 «어른·사람 아닌 것을 넣으면?»] 고른 직후 **사진 확인**(`childPhotoCheck.ts` — 얼굴 없음·여러 명·너무 작음·
 *   너무 어두움). 걸리면 칸에 이유 + «다시 골라 주세요»를 띄우고 사진은 버린다. 확인이 안 되면 통과(마지막 문은 엔진).
 * 개인정보보호법 22조의2 — 만 14세 미만 아동 정보는 법정대리인 동의. 동의는 사진을 고르기 **전**에 받는다.
 * 🔴 사진은 이 컴포넌트 밖으로 아직 나가지 않는다(엔진 미정 — `childPhotoFlag.ts`). 세션·DB에도 쓰지 않는다.
 */
export function ChildPhotoSlot({
  value,
  onChange,
  lang = "ko",
  hint,
}: {
  value?: string;
  onChange: (dataUrl: string | undefined) => void;
  lang?: StartLang;
  /** 빈 칸 아래 작은 글씨 — 생략하면 기본 «선택». 새 랜딩은 «아이 얼굴로 그려요 (선택)»(편집장 2026-10-11). */
  hint?: string;
}) {
  const copy = START_COPY[lang];
  const inputRef = useRef<HTMLInputElement>(null);
  const [consentOpen, setConsentOpen] = useState(false);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [reject, setReject] = useState<Exclude<PhotoVerdict, "ok"> | null>(null);

  const openPicker = () => inputRef.current?.click();

  return (
    <div className="flex h-full flex-col">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setBusy(true);
          setReject(null);
          try {
            const prepared = await prepareChildPhoto(file);
            /* [2026-10-10 편집장 실기 «사진 업로드가 등록되는 데도 너무 오래 걸린다 — 타사는 훨씬 빠름»]
               확인(서버 얼굴 확인 · 깨어나면 4~6초)을 **기다리지 않고 사진을 바로 칸에 띄운다**. 확인은 뒤에서 돌고,
               걸리면 그때 사진을 빼고 이유를 띄운다. 통과하면 ①(기본 주인공) 미리 그리기를 시작한다(`childPhotoBase.ts`). */
            onChange(prepared);
            setBusy(false);
            setChecking(true);
            const verdict = await checkChildPhoto(prepared);
            setChecking(false);
            if (verdict === "ok") startChildPhotoBase(prepared);
            else { setReject(verdict); onChange(undefined); }
          } catch {
            setChecking(false);
            onChange(undefined);
          } finally {
            setBusy(false);
          }
        }}
      />
      {value ? (
        <div className="relative h-full min-h-[120px] overflow-hidden rounded-xl border-2 border-primary">
          <img src={value} alt={copy.photoAlt} className="absolute inset-0 h-full w-full object-cover" />
          {checking && (
            <span className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white" role="status">
              <Loader2 aria-hidden className="h-3 w-3 animate-spin" />{copy.photoChecking}
            </span>
          )}
          <button
            type="button"
            onClick={() => { dropChildPhotoBase(); onChange(undefined); }}
            aria-label={copy.photoRemove}
            className="absolute right-1.5 top-1.5 grid h-8 w-8 place-items-center rounded-full bg-black/60 text-white"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => setConsentOpen(true)}
          className={cn(
            "flex h-full min-h-[120px] flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-2 text-center",
            reject ? "border-rose-400/70 bg-rose-500/5" : "border-primary/60 bg-primary/5",
            "transition-colors hover:bg-primary/10 active:scale-[.98] disabled:opacity-60",
          )}
        >
          {busy ? (
            <>
              <Loader2 aria-hidden className="h-7 w-7 animate-spin text-primary" />
              <span className="text-sm font-bold text-foreground break-keep" role="status">{copy.photoChecking}</span>
            </>
          ) : reject ? (
            <>
              <Camera aria-hidden className="h-7 w-7 text-rose-500" />
              <span className="text-xs font-bold text-rose-600 dark:text-rose-400 break-keep" role="alert">{copy.photoReject[reject]}</span>
              <span className="text-[11px] text-muted-foreground break-keep">{copy.photoRetry}</span>
            </>
          ) : (
            <>
              <Camera aria-hidden className="h-7 w-7 text-primary" />
              <span className="text-sm font-bold text-foreground break-keep">{copy.photoAdd}</span>
              <span className="text-[11px] text-muted-foreground break-keep">{hint ?? copy.photoHint}</span>
            </>
          )}
        </button>
      )}

      <Dialog open={consentOpen} onOpenChange={setConsentOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{copy.photoDialogTitle}</DialogTitle>
            <DialogDescription className="sr-only">{copy.guideTitle}</DialogDescription>
          </DialogHeader>
          <section aria-label={copy.guideTitle}>
            <p className="text-sm font-bold text-foreground break-keep">{copy.guideTitle}</p>
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {(["good", "dark", "blurry", "far"] as const).map((k, i) => {
                const good = k === "good";
                return (
                  <figure key={k} className="flex flex-col items-center gap-1">
                    <div className={cn("relative w-full overflow-hidden rounded-lg", good ? "ring-2 ring-emerald-500" : "ring-1 ring-border")}>
                      <img src={`/assets/photo-guide/${k}.webp`} alt="" aria-hidden className="aspect-square w-full object-cover" />
                      <span
                        aria-hidden
                        className={cn(
                          "absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full text-white",
                          good ? "bg-emerald-500" : "bg-rose-500",
                        )}
                      >
                        {good ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : <X className="h-3.5 w-3.5" strokeWidth={3} />}
                      </span>
                    </div>
                    <figcaption className={cn("text-[11px] font-bold break-keep", good ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground")}>
                      {good ? copy.guideGood : copy.guideBad[i - 1]}
                    </figcaption>
                  </figure>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-muted-foreground break-keep">{copy.guideTips}</p>
          </section>
          <p className="mt-1 text-sm font-bold text-foreground break-keep">{copy.consentTitle}</p>
          <ul className="-mt-1 list-disc space-y-1.5 pl-5 text-sm text-foreground break-keep">
            {copy.consentItems.map((t) => <li key={t}>{t}</li>)}
          </ul>
          <label className="mt-1 flex items-center gap-2 text-sm font-bold">
            <input type="checkbox" className="h-5 w-5 accent-[hsl(var(--primary))]" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
            {copy.consentCheck}
          </label>
          <div className="mt-2 flex flex-col gap-2">
            <Button
              variant="hero"
              disabled={!checked}
              onClick={() => { setConsentOpen(false); openPicker(); }}
            >
              {copy.consentPick}
            </Button>
            <Button variant="ghost" onClick={() => setConsentOpen(false)}>{copy.consentCancel}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
