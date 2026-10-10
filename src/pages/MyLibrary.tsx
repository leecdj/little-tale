/**
 * My Library — 내 동화책 목록
 * 저장된 진행 중/완성된 이야기 관리
 */

import { useState, useEffect, useMemo } from 'react';
import { useNightChrome } from '@/hooks/useNightChrome';
import { useNavigate } from 'react-router-dom';
import { FROM_LIBRARY } from '@/lib/previewEntry';
import { SiteTopBar, CreditBadge } from '@/components/SiteTopBar';
import { signOut } from '@/lib/auth';
import { useCreditBalance } from "@/hooks/useCreditBalance";
import { creditBalanceLine, creditBadgeCount } from "@/lib/creditBalance";
import { CharacterGlyph } from '@/components/CharacterGlyph';
import { BrandFace } from '@/components/ui/BrandFace';
import { characterGlyphName } from '@/lib/characterGlyphs';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { getSavedStories, deleteSavedStory, SavedStory } from '@/lib/storyStorage';
import { clearPerStorySession } from '@/lib/newStorySession';
// [사운드 팔레트 ⑩ · DESIGN §12] 책장 카드 탭 = 팡파레 마중(재방문은 축제처럼)
import { sfxLibraryResume } from '@/lib/uxSfx';
// [2026-08-15] `pagesLengthOf`·`firstPageImageUrlOf`를 더는 안 쓴다 — 목록 쿼리가 `pages`를
// 받지 않고 PostgREST 계산 필드(`page_count`·`first_page_image_url`)가 그 두 값을 직접 준다.
// 두 헬퍼는 그 계산 필드의 **의미 기준**으로 남아 있고 각자의 테스트가 잠근다(SQL이 이 규칙을 옮긴 것).
import { libraryCardKind, chatUnfinishedBy } from '@/lib/libraryCardKind';
import { resolveLibraryCardArt, withSubjectParticle, type LibraryCardArt } from '@/lib/libraryCardArt';
import { deleteStoryEverywhere, loadAllInProgress } from '@/lib/storyPersistence';
import { dbRowToSavedStory, type AdoptableStory } from '@/lib/dbResume';
import { resolveChildProfileId } from '@/lib/childProfile';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { getQuestionCountForLevel, ENABLE_PHYSICAL_GOODS } from '@/lib/storyConstants';

/** 제품은 sprout 단일(ADR-0018) — 진행중 카드의 분모. */
const SPROUT_QUESTIONS = getQuestionCountForLevel('sprout');
import { unlockAudioOnGesture } from '@/lib/audioUnlock';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  BookOpen, Plus, Trash2, Clock, CheckCircle2,
  MoreVertical, PenLine, Package, CloudDownload, Sparkles, Ticket,
} from 'lucide-react';
import {
  DropdownMenu, DropdownMenuContent,
  DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { devPopup, DEV_POPUP_SAMPLE } from '@/lib/devPopupPreview';
import { m } from 'motion/react';
import { newlyArrivedBookIds, markBooksSeen, LIBRARY_SEEN_KEY } from '@/lib/libraryArrival';
import { trackLatency, perfNow } from '@/lib/perfTrack';
import { supportMailtoUrl } from '@/lib/support';

/** [S18] localStorage 접근 안전 래퍼 — 프라이빗 모드·차단 환경에서 throw하지 않는다 */
const safeLocalStorage = (): Storage | undefined => {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : undefined;
  } catch {
    return undefined;
  }
};

const MyLibrary = () => {
  useNightChrome(); // 🌙 밤 테마 «틀» 화면 — DESIGN.md §3-N
  /**
   * 남은 이용권 (묶음 · 편집장 확정 C1 「남은 이야기 N권」 · 배치 B2 「책장 상단 한 줄」).
   * 🔴 **부모 면이라 여기에만 둔다** — 아이 화면에 재화를 세어 보여주면 수집 루프가 생긴다.
   */
  const { balance: creditBalance } = useCreditBalance();
  const navigate = useNavigate();
  const { toast } = useToast();
  /* 🔴 로그인 여부를 화면이 알아야 한다 (2026-08-23). 종전엔 이 판정이 없어서
     **로그아웃한 사람과 책이 0권인 사람이 같은 문장**("진행 중인 이야기가 없어요")을 봤다.
     `chatEntryGate.ts`가 "저장되는 것은 로그인한 사람만"으로 설계돼 있는데 책장만 그 사실을
     말하지 않았다 — 결제한 부모가 다른 기기에서 이 화면을 보면 "내 책이 사라졌다"로 읽고,
     그 다음 행동은 환불 문의다.
     ⚠️ `loading` 동안은 판정하지 않는다 — `useAuth`는 세션 해석 중 `isLoggedIn`을 false로
     계산하므로, 그 false를 믿으면 **이미 로그인한 사용자에게 로그인 안내가 깜빡인다**
     (chatEntryGate가 `wait`를 두는 것과 같은 사유). */
  const { isLoggedIn, loading: authLoading } = useAuth();
  /* dev 전용 `?_shelf=` 하네스는 로그인 없이도 책장을 그린다(프로덕션 번들에선 DEV 가드로 늘 false). */
  const devShelf = import.meta.env.DEV && new URLSearchParams(window.location.search).has('_shelf');
  const signedOut = !authLoading && !isLoggedIn && !devShelf;
  const [stories, setStories] = useState<SavedStory[]>([]);
  const [completedStorybooks, setCompletedStorybooks] = useState<{ id: string; title: string; pages: number; coverUrl: string | null }[]>([]);
  const [activeTab, setActiveTab] = useState<'in-progress' | 'completed'>('in-progress');
  /** [감사 P0-3] 결제했는데 아직 완성 전인 책 — 두 탭 쿼리 어디에도 안 걸리던 사각지대.
      ⚠️ `completedStorybooks`와 **분리**해서 담는다. 합치면 S18 입고 연출 후보(newlyArrivedBookIds)와
      "봤음" 기록(markBooksSeen) 대상이 되어, 진짜 완성됐을 때 축하가 이미 소비된 상태가 된다. */
  const [paidInProgress, setPaidInProgress] = useState<{ id: string; title: string }[]>([]);
  /** [S18] 이번 방문에 새로 입고된 책 id — 표지에 1회 반짝+슬라이드 인 */
  const [arrivedIds, setArrivedIds] = useState<Set<string>>(new Set());
  /** [S18] 표지 로드 실패 id — 해당 책만 아이콘 폴백(다른 책은 계속 표지) */
  const [failedCovers, setFailedCovers] = useState<Set<string>>(new Set());
  /**
   * [S20 · 감사 P2] 첫 조회 진행 중 — true인 동안 "없어요"를 말하지 않는다.
   * 로딩 플래그가 없어 조회 전에 빈 상태가 노출됐고, 결제 직후 방문자에게
   * "내 책이 사라졌다"로 읽혔다. 실패해도 반드시 false로 내려간다(각 finally).
   * ⚠️ 탭별로 나눈다 — 두 조회는 독립인데 한 플래그로 묶으면 한쪽이 다른 쪽의
   * 지연을 그대로 흡수한다(리뷰 실증: 스켈레톤이 2배로 길어짐).
   */
  const [isLoadingInProgress, setIsLoadingInProgress] = useState(true);
  const [isLoadingCompleted, setIsLoadingCompleted] = useState(true);
  /**
   * [전환] DB에만 있는 진행분 (다른 기기·로컬 소실·10개 캡 축출) — 이어하기 시 로컬로
   * "채택(adopt)"해 기존 이어하기 경로를 그대로 탄다. 로컬 기록이 이미 그 row를
   * 가리키면(dbStoryId 매핑) 제안하지 않는다. 매핑 규칙·fail-closed = src/lib/dbResume.ts.
   */
  /**
   * 진행중 탭의 **단일 목록**. 소스는 DB 하나다(ADR-0031 §4).
   * `kind`는 `libraryCardKind` 판정 결과 — 미리보기 준비됨 / 챗 이어하기 둘뿐이다
   * (completed·paid는 그 판정이 걸러 완성 탭 소관으로 보낸다).
   */
  const [inProgressCards, setInProgressCards] = useState<Array<{
    id: string;
    kind: 'preview-ready' | 'chat-in-progress';
    title: string;
    savedAtMs: number;
    art: LibraryCardArt;
    who?: string;
    answersCount: number;
    resume: AdoptableStory | null;
  }>>([]);

  useEffect(() => {
    // [S18] dev 전용 `?_shelf=1` — DB 없이 표지 그리드·입고 연출을 실컴포넌트로 검수.
    //   devPopupPreview와 같은 원칙(프로덕션 번들에선 DEV 가드로 죽은 가지).
    const shelfMode = import.meta.env.DEV
      ? new URLSearchParams(window.location.search).get('_shelf')
      : null;
    if (shelfMode) {
      const sample = [
        { id: 'shelf-a', title: '루비와 길 잃은 아기 여우', pages: 20, coverUrl: '/assets/covers/book-cover-4.webp' },
        { id: 'shelf-b', title: '숲속에서 만난 작은 친구', pages: 20, coverUrl: '/assets/covers/book-cover-2.webp' },
        { id: 'shelf-c', title: '표지 없는 책(아이콘 폴백)', pages: 20, coverUrl: null },
      ];
      setCompletedStorybooks(sample);
      // [감사 P0-3] 슬롯도 하네스에 태운다 — DB 없이 "결제 완료·만드는 중" 카드를 검수한다.
      //   `?_shelf=slot` = 슬롯만(완성책 0) — 슬롯 단독일 때 빈 상태 문구가 뜨지 않는지 확인용.
      setPaidInProgress([{ id: 'shelf-paid', title: '방금 결제한 이야기' }]);
      if (shelfMode === 'slot') setCompletedStorybooks([]);
      // 탭은 기본값('진행 중') 그대로 둔다 — 완성 탭을 직접 눌러야 연출이 뜨는
      // 실사용 순서를 하네스에서도 재현(리뷰 지적: 강제 전환은 레이스를 가린다).
      // 기준선을 매번 같은 값으로 덮어써 재현성 확보 — 병합(markBooksSeen)만 쓰면
      // 이전 실행에서 기록된 신규 책이 남아 두 번째 로드부터 연출이 안 뜬다(실측).
      // `?_shelf=first` = **첫 방문**(기록 없음) 재현 — 첫 책 축하 규칙 검수용.
      try {
        const store = safeLocalStorage();
        if (shelfMode === 'first') store?.removeItem(LIBRARY_SEEN_KEY);
        else store?.setItem(LIBRARY_SEEN_KEY, JSON.stringify(['shelf-a', 'shelf-c']));
      } catch { /* 하네스 전용 — 실패해도 무시 */ }
      setArrivedIds(new Set(newlyArrivedBookIds(sample.map((s) => s.id), safeLocalStorage())));
      // [2026-08-04] 진행 중 탭도 하네스에 태운다 — 진행바는 answersCount에만 반응하므로
      //   눈으로 보려면 서로 다른 진척도의 카드가 동시에 필요하다(초반/중반/끝·미리보기 준비됨).
      //   resume=null이면 탭해도 아무 일이 없는데, 하네스의 목적은 **보이는가**이지 이동이 아니다.
      setInProgressCards([
        { id: 'wip-a', title: '첫 질문에 막 답한 이야기', savedAtMs: Date.now() - 5 * 60_000, kind: 'chat-in-progress', art: { kind: 'glyph' }, who: '토토', answersCount: 0, resume: null },
        { id: 'wip-b', title: '절반쯤 온 이야기', savedAtMs: Date.now() - 3 * 3600_000, kind: 'chat-in-progress', art: { kind: 'illustration', url: '/assets/covers/book-cover-2.webp' }, who: '루비', answersCount: 4, resume: null },
        { id: 'wip-c', title: '거의 다 온 이야기', savedAtMs: Date.now() - 26 * 3600_000, kind: 'chat-in-progress', art: { kind: 'illustration', url: '/assets/covers/book-cover-4.webp' }, who: '별이', answersCount: 8, resume: null },
        { id: 'wip-d', title: '미리보기가 준비된 이야기', savedAtMs: Date.now() - 2 * 3600_000, kind: 'preview-ready', art: { kind: 'illustration', url: '/assets/covers/book-cover-2.webp' }, who: '초코', answersCount: 10, resume: null },
      ]);
      setIsLoadingInProgress(false); setIsLoadingCompleted(false); // 하네스는 즉시 완료
      return;
    }
    void loadStories();
  }, []);

  // [S18] "봤음" 기록은 **완성 탭이 실제로 렌더된 뒤에만** — 데이터 도착 시점에 기록하면
  //   탭을 열지 않은 사용자에게 연출이 소멸한다(리뷰 실증). 이 effect가 노출의 증거다.
  useEffect(() => {
    if (activeTab !== 'completed' || completedStorybooks.length === 0) return;
    markBooksSeen(completedStorybooks.map((b) => b.id), safeLocalStorage());
  }, [activeTab, completedStorybooks]);

  const loadStories = async () => {
    /**
     * [지연 SLI 2026-08-15] 책장이 **보이는 탭**을 그릴 수 있게 되기까지의 시간.
     *
     * 왜 `allSettled`(둘 다 완료)가 아니라 진행중 조회 하나인가: 기본 탭이 '진행 중'이고
     * 두 조회의 로딩 플래그를 일부러 갈라 뒀다(위 §S20 주석 — 한 플래그로 묶으면 스켈레톤이
     * 2배가 된다). 둘 다 기다린 값을 재면 **사용자가 겪지 않는 지연**을 지표로 삼게 된다.
     *
     * 왜 여기가 t0인가: 이 함수는 마운트 effect가 곧바로 부르므로(:143) 라우트 전이 후
     * 첫 프레임에 근접한다. 번들 다운로드는 포함되지 않는다 — 그건 이 구간의 책임이 아니고
     * 재방문에는 존재하지도 않아 섞으면 웜/콜드 비교가 무의미해진다.
     */
    const t0 = perfNow();

    const saved = getSavedStories();
    setStories(saved);

    /**
     * [S20 · 리뷰] 두 조회는 **서로 독립**이므로 병렬로 띄우고, 로딩 해제도 탭별로 따로 한다.
     * 순차 await + 단일 플래그였을 때는 진행 중 탭이 자기와 무관한 완성책 조회까지
     * 기다려 스켈레톤이 2배로 길어졌다(실측). 각 조회의 finally가 자기 탭만 연다.
     */
    /**
     * [2026-08-04] 프로필 id는 **한 번만** 구해서 두 탭이 나눠 쓴다.
     * 전엔 각 탭이 따로 `waitForValue`로 localStorage 키를 폴링했다 — 실측에서
     * `/auth/v1/user` 3회·`child_profiles` 2회 중복 왕복이 관측됐고, 키가 끝내 안 오는
     * 경우엔 **Supabase 요청 0건인 채로 8.4초**를 태웠다(근거·수치는 childProfile.ts).
     */
    const profileIdPromise = resolveChildProfileId();

    const inProgressTask = (async () => {
      // 실패해도 책장은 정상 동작해야 하므로 조용히 넘긴다.
      try {
        // 프로필 적재를 **직접 기다린다**(폴링 아님). 이미 있으면 지연 0, 로그아웃이면 즉시 null.
        const pid = await profileIdPromise;
        if (!pid) { setInProgressCards([]); return; }

        // 🔴 [ADR-0031 §4] 진행중 목록의 소스는 **DB 하나**다.
        // 전엔 localStorage 배열이 목록이고 DB는 `.limit(1)`로 한 권만 봤다. 그래서 로컬에
        // 없고 DB에만 있는 책을 "다른 기기에서 만들던 이야기"라는 **별도 카드**로 불렀고,
        // 이어하려면 로컬로 복사하는 "채택" 단계를 거쳐야 했다. 로그인이 전제인 지금
        // 그 구분은 의미가 없다 — 계정에 붙은 책은 어느 기기에서 만들었든 내 책이다.
        const rows = await loadAllInProgress(pid);
        // [ADR-0030] 한 row = 정확히 한 카드. paid는 여기서 걸러져 완성 탭 슬롯으로 간다 —
        // 즉 **이 목록엔 미결제만 남는다**(아래 삭제가 DB까지 지워도 안전한 구조적 근거).
        const cards = rows.flatMap((r) => {
          const kind = libraryCardKind({
            status: 'in-progress',
            payment_status: r.payment_status,
            /**
             * [2026-08-15] `pagesLengthOf(r.row.pages)`였다 — 길이 하나를 얻으려고 본문
             * JSONB를 통째로 받고 있었다(완성 탭이 2026-08-04에 고친 것과 같은 낭비).
             * 이제 PostgREST 계산 필드가 길이만 준다(migration 20260815000000 형제격인
             * 20260804110000). 숫자가 아니면 0 — 옛 `Array.isArray(...) ? length : 0`과
             * 같은 의미다.
             *
             * ⚠️ 이 0 폴백은 **값 처리**일 뿐 스키마 부재의 대비책이 아니다. 계산 필드가
             *    DB에 없으면 여기까지 오지도 못한다 — 쿼리가 통째로 400이라 목록이 빈다
             *    (근거·순서 = storyPersistence.ts의 IN_PROGRESS_LIST_COLUMNS 주석).
             */
            pagesLength: typeof r.row.page_count === 'number' ? r.row.page_count : 0,
            /**
             * 🔴 **결제했어도 챗이 안 끝났으면 이 목록에 남는다** (2026-10-06 · 편집장 실사고).
             *
             * 위 주석("paid는 여기서 걸러져 완성 탭 슬롯으로 간다 — 이 목록엔 미결제만 남는다")은
             * 결제가 **챗이 끝난 뒤** 일어난다는 전제였다. ADR-0049가 결제를 **챗 중간**(첫 유료
             * 질문 Q4)으로 옮겨 그 전제가 깨졌다 — 편집장이 결제하고 Q4에서 나가니
             * `paid`가 이어하기 카드를 삼켜 **자기 이야기로 돌아갈 길이 0개**가 됐다.
             *
             * `current_question`은 `IN_PROGRESS_LIST_COLUMNS`가 이미 받아 온다(새 왕복 0).
             * 판정은 `chatUnfinishedBy` — 증명될 때만 참이라 애매한 자리는 종전대로 간다.
             */
            chatUnfinished: chatUnfinishedBy(r.row.current_question, SPROUT_QUESTIONS),
          });
          if (kind !== 'preview-ready' && kind !== 'chat-in-progress') return [];
          const raw = r.row as { final_title?: unknown; title?: unknown; character_data?: { name?: unknown } | null };
          const title =
            (typeof raw.final_title === 'string' && raw.final_title) ||
            (typeof raw.title === 'string' && raw.title !== '새 이야기' && raw.title) ||
            (kind === 'preview-ready' ? '나만의 동화책' : '이야기');
          // 챗 이어하기 카드는 복원 가능한 형태를 실제로 만들 수 있을 때만 띄운다(fail-closed) —
          // 못 만들면 눌러도 빈 스튜디오가 열린다.
          const resume = kind === 'chat-in-progress' ? dbRowToSavedStory(r) : null;
          if (kind === 'chat-in-progress' && !resume) return [];
          return [{
            id: r.id,
            kind,
            title,
            savedAtMs: r.dbUpdatedAt,
            art: resolveLibraryCardArt({
              // [2026-08-15] `firstPageImageUrlOf(r.row.pages)`였다 — 위 page_count와 같은 이유로
              // 계산 필드가 URL 하나만 준다(migration 20260815000000). 문자열이 아니면 undefined →
              // 초상·글리프 폴백으로 자연히 내려간다(resolveLibraryCardArt의 기존 순서 그대로).
              firstPageImageUrl:
                typeof r.row.first_page_image_url === 'string' ? r.row.first_page_image_url : undefined,
              storyBible: r.row.story_bible,
            }),
            who: typeof raw.character_data?.name === 'string' ? raw.character_data.name : undefined,
            answersCount: Array.isArray(r.row.answers) ? r.row.answers.length : 0,
            resume,
          }];
        });
        setInProgressCards(cards);
      } catch {
        setInProgressCards([]);
      } finally {
        setIsLoadingInProgress(false);
        // 성공·실패 어느 경로든 잰다 — 실패만 빠르면 지표가 좋아 보이는 역설을 막는다.
        // (스켈레톤이 걷히는 바로 그 지점이라 화면이 바뀌는 시각과 어긋나지 않는다.)
        trackLatency('library', t0);
      }
    })();

    // Phase 3C: 완성책을 DB에서 조회 (계정 책장 — 저장된 이미지 URL 포함)
    const completedTask = (async () => {
      try {
        /**
         * [감사 §B P0-5 — 규칙은 그대로, 수단만 바뀜] 프로필 키를 **한 번만** 읽으면 안 된다.
         * 적재가 비동기 2왕복이라 `/my-library`에 직접 착지하면 키가 없는 상태로 조회가 끝나
         * "완성된 동화책이 없어요"로 **확정**된다(재조회 트리거 0 → 수동 새로고침 전까지 회복 불가).
         *
         * 🔴 그 규칙을 **폴링으로** 지키던 것이 2026-08-04의 8초 정체였다. 이제는 적재를
         * 직접 실행하고 그 결과를 기다린다 — 준비돼 있으면 지연 0, 로그아웃이면 즉시 판정.
         * null은 "없다"가 아니라 "모르겠다"이므로 여기서 books를 비우지 않고 그냥 빠진다.
         */
        const profileId = await profileIdPromise;
        if (!profileId) return; // 판정 불가 — finally가 로딩을 연다

        /**
         * 🔴 [2026-08-04 실측] 이 탭의 스켈레톤 길이를 정하는 것은 **바이트가 아니라 왕복 횟수**다.
         * 프로덕션 PostgREST 왕복 = median 185ms · p90 452ms (n=20, 커넥션 재사용).
         * 아래 두 조회는 **서로의 결과를 전혀 쓰지 않는데** 순차 await로 묶여 있었다 —
         * 완성 목록은 첫 조회만으로 그릴 수 있는데도 두 번째 왕복까지 스켈레톤을 세웠다.
         * 병렬로 띄우면 이 탭의 대기가 2왕복 → 1왕복이 된다(≈185ms, p90 ≈452ms 단축).
         *
         * ⚠️ 그래도 **로딩 플래그는 하나로 둔다**(먼저 온 쪽을 먼저 열지 않는다).
         *    빈 상태 판정이 두 결과를 함께 본다(`completed 0 && paid 0`, 아래 렌더 :633).
         *    완성 조회만 열어버리면 "완성 0 + paid 아직 미도착"인 순간에
         *    **"완성된 동화책이 없어요"가 번쩍인 뒤 결제한 책이 나타난다** — 이 파일이
         *    반복해서 막아온 P0-5/P0-3 "가짜 빈 상태"의 재발이다.
         *
         * 🔴 완성 조회에서 `pages`를 뺐다. 20장 본문 JSONB(약 25KB/권)를 통째로 받아
         *    **길이 하나**만 쓰고 버리고 있었다 — 응답 25,674 B → 435 B(59배, SQL 실측).
         *    개수는 PostgREST 계산 필드 `page_count`로 받는다
         *    (migration 20260804110000 — 배열이 아니면 0, 옛 `Array.isArray` 분기와 동의).
         */
        const [completedRes, paidRes] = await Promise.all([
          supabase
            .from('stories')
            .select('id, final_title, title, page_count, cover_image_url, last_saved_at')
            .eq('child_profile_id', profileId)
            .eq('status', 'completed')
            .order('last_saved_at', { ascending: false }),
          // [감사 P0-3] 결제 완료 + 아직 완성 전. Toss 결제는 이 상태를 **정상적으로** 만든다
          // (결제 직후 본문·삽화가 채워지는 동안이 전부 이 구간). 그런데 완성 탭은
          // status='completed'만 보고, 이어하기 카드는 paid면 null을 돌려주므로
          // 어디에도 안 나타났다 — 그래서 "책이 안 보여서 다시 결제"가 실제로 발생했다(#651 원장).
          // 기존 두 필터는 각각 이유가 있어(입고 연출 / 챗 회귀 방지) **건드리지 않고** 슬롯만 더한다.
          /**
           * 🔴 `current_question`을 같이 받는다 (2026-10-06). 결제가 챗 **중간**에 일어나므로
           *    (ADR-0049 · 첫 유료 질문 Q4) 「paid + in-progress」가 더는 「그림 굽는 중」과
           *    같은 뜻이 아니다. 챗이 안 끝난 책은 **이어하기 탭이 가져가야 한다** —
           *    여기 남겨 두면 ①한 책이 두 탭에 동시에 뜨고(ADR-0030 분할 위반)
           *    ②이 카드는 `/preview/:id`로만 보내 **빈 책**이 열린다(편집장 실사고).
           */
          supabase
            .from('stories')
            /* `page_count`는 PostgREST 계산 필드다 — 본문 JSONB를 받지 않는다
               (migration 20260804110000, 위 완성 조회가 쓰는 것과 같은 것).
               아래 `libraryCardKind`가 「보여줄 것이 있는가」를 이 값으로 판정한다. */
            .select('id, final_title, title, last_saved_at, current_question, page_count')
            .eq('child_profile_id', profileId)
            .eq('status', 'in-progress')
            .eq('payment_status', 'paid')
            .order('last_saved_at', { ascending: false }),
        ]);

        const books = (completedRes.data || []).map((s) => ({
          id: s.id,
          title: s.final_title || s.title || '나만의 동화책',
          // 계산 필드가 아직 안 붙은 배포본(스키마 캐시 갱신 직전)에서도 화면이 죽지 않도록
          // 숫자가 아니면 0으로 떨어뜨린다 — 옛 `Array.isArray(...) ? length : 0`과 같은 fail-soft.
          pages: typeof s.page_count === 'number' ? s.page_count : 0,
          coverUrl: s.cover_image_url,
        }));
        setCompletedStorybooks(books);

        /**
         * 🔴 **판정을 손수 재현하지 않는다 — 주인에게 묻는다** (2026-10-07).
         *
         * 여기 `!chatUnfinishedBy(r.current_question, SPROUT_QUESTIONS)` 한 줄이 있었다.
         * 2026-10-06에 「챗이 안 끝난 책은 이 슬롯이 가져가지 않는다」를 고치면서 **같은
         * 판정의 사본**을 여기 만든 것인데, 그 사본질이 바로 그 날 사고의 원인이었다 —
         * `libraryCardKind`와 `dbRowToSavedStory`가 같은 전제의 사본을 각자 들고 있다가
         * 한쪽만 고쳐져 **책이 두 목록 어디에도 없이 사라졌다**(2026-10-07 · 사본 셋째).
         *
         * 그래서 두 목록이 **같은 함수에 같은 입력**을 넣고, 이 슬롯은 그 결과가
         * `paid-in-progress`인 것만 받는다. 판정이 늘어나도(오늘 `pagesLength`가 늘었다)
         * 두 쪽이 자동으로 함께 움직인다 — 사본을 고칠 자리가 없기 때문이다.
         *
         * ⚠️ `status`·`payment_status`는 **조회가 이미 고정**했다(`.eq` 두 개) — 그래서
         *    리터럴로 넘긴다. 그 둘을 조회에서 풀면 여기도 같이 풀어야 한다.
         *
         * 🔴 **이 변경이 새로 연 레이스 — 알고 수용한다**(검수 지적 2026-10-07).
         *    이 판정이 `page_count`에 의존하게 되면서, **두 조회가 같은 row의 page_count를
         *    각자 읽는다**(위 `inProgressTask`와 이 `completedTask`는 서로 다른 왕복이다).
         *    생성 중 0 → 1 전환이 그 둘 사이에 떨어지면 한쪽은 0, 한쪽은 1을 본다:
         *      · 이어하기가 0, 슬롯이 1 → 같은 책이 **두 탭에 동시**
         *      · 이어하기가 1, 슬롯이 0 → **카드 0장** (오늘 고친 그 증상의 순간판)
         *    창은 두 조회의 간격(`Promise.all` 동시 발사 — 수백 ms)이고, **다음 로드에서
         *    저절로 회복된다**(양쪽이 같은 값을 본다). 종전엔 paid 분기가 `page_count`를
         *    안 봐서 이 레이스가 없었다 — 즉 **내가 만든 창**이다.
         *
         *    왜 그래도 수용하나: 고치기 전의 결함은 **영구적**이었다(조건이 안 변하므로
         *    영원히 막다른 길). 영구 결함 ↔ 새로고침 한 번에 사라지는 수백 ms 창의 교환이다.
         *    근본해결은 **조회를 하나로 합치는 것**이고(첫 조회가 이미 paid row를 전부
         *    들고 온다 — `IN_PROGRESS_LIST_COLUMNS`에 `payment_status`·`page_count`가 있다),
         *    그건 두 탭의 **로딩 플래그 분리**(위 §S20)를 되돌려야 해서 이 파일이 반복해서
         *    막아 온 「가짜 빈 상태」를 다시 건드린다. 그래서 별개 작업으로 남긴다(BACKLOG).
         *    🔴 **합칠 때 지울 것**: 이 `completedTask`의 paid 조회 전체.
         */
        setPaidInProgress((paidRes.data || [])
          .filter((r) => libraryCardKind({
            status: 'in-progress',
            payment_status: 'paid',
            pagesLength: typeof r.page_count === 'number' ? r.page_count : 0,
            chatUnfinished: chatUnfinishedBy(r.current_question, SPROUT_QUESTIONS),
          }) === 'paid-in-progress')
          .map((r) => ({
            id: r.id,
            title: r.final_title || r.title || '나만의 동화책',
          })));
      // [S18 · 감사 E-1] 입고 연출 후보 계산만 여기서 — 지난 방문 이후 새로 들어온 책.
      //   첫 방문은 기준선만 세우고 연출 0(전 권 동시 반짝 방지 — libraryArrival).
      //   ⚠️ markBooksSeen("봤음" 기록)은 여기서 하지 않는다. 기본 탭이 '진행 중'이라
      //   완성 탭을 열지 않은 채 기록해버리면, 결제 후 "나중에 봐도 돼요" 안내를 따라
      //   나갔다 돌아온 사용자에게 연출이 **한 번도 안 보인 채 소멸**한다(리뷰 실증).
      //   기록은 완성 탭이 실제로 렌더된 뒤에 한다(아래 노출 effect).
        setArrivedIds(new Set(newlyArrivedBookIds(books.map((b) => b.id), safeLocalStorage())));
      } finally {
        // [S20] 성공·실패·프로필 없음 어느 경로든 로딩은 반드시 끝난다 — 안 내리면
        //   스켈레톤이 영구 고착돼 빈 상태보다 더 나쁜 화면이 된다.
        setIsLoadingCompleted(false);
      }
    })();

    await Promise.allSettled([inProgressTask, completedTask]);
  };

  /**
   * 삭제 확인 대상. 되돌릴 수 없는 작업이라 반드시 확인을 거친다.
   * - `localStoryId`: 진행중(localStorage) 기록
   * - `dbStoryId`: DB stories row (완성책은 항상 있고, 진행중은 매핑이 있을 때만)
   */
  const [pendingDelete, setPendingDelete] = useState<
    { title: string; localStoryId?: string; dbStoryId?: string } | null
    // dev 전용 `?_popup=delete` — 실제 삭제 확인 팝업을 그대로 연다(devPopupPreview.ts)
  >(devPopup() === 'delete' ? { title: DEV_POPUP_SAMPLE.storyTitle } : null);
  const [isDeleting, setIsDeleting] = useState(false);

  const confirmDelete = async () => {
    if (!pendingDelete || isDeleting) return;
    setIsDeleting(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const result = await deleteStoryEverywhere({
        dbStoryId: pendingDelete.dbStoryId,
        userId: user?.id ?? null,
      });

      // 조용한 성공 표시가 이 버그의 원인이었다 — 실패하면 목록에서 지우지 않는다.
      // 목록에서 지워버리면 사용자가 재시도할 유일한 핸들을 잃는다.
      // 서버 몫으로 미룬 대상(story-tts 음성)은 실패가 아니지만, 운영 중 잔여량을
      // 알 수 있어야 하므로 항상 로깅한다.
      if (result.deferredToServer.length > 0) {
        console.info('[delete] 서버 정리 대기:', result.deferredToServer);
      }
      if (result.errors.length > 0) {
        console.error('[delete] 실패/부분 실패', {
          errors: result.errors,
          dbRowDeleted: result.dbRowDeleted,
          storageObjectsDeleted: result.storageObjectsDeleted,
          deferredToServer: result.deferredToServer,
        });
        toast({
          title: '삭제하지 못했어요',
          description: '다시 시도해 주세요. 계속 안 되면 문의해 주세요.',
          variant: 'destructive',
        });
        return;
      }

      // 성공했을 때만 목록에서 제거
      if (pendingDelete.localStoryId) {
        deleteSavedStory(pendingDelete.localStoryId);
        setStories((prev) => prev.filter((s) => s.id !== pendingDelete.localStoryId));
      }
      if (pendingDelete.dbStoryId) {
        setCompletedStorybooks((prev) => prev.filter((b) => b.id !== pendingDelete.dbStoryId));
        /**
         * 🔴 [2026-08-05] 진행중 목록에서 빼는 이 줄이 없었다 — **화면에 보이는 목록**은
         * `stories`(로컬)가 아니라 `inProgressCards`(DB 소스)인데, 위 두 줄이 지우는 것은
         * 로컬 배열과 완성 목록뿐이었다. 그래서 진행중 카드를 지우면 "삭제되었습니다"
         * 토스트만 뜨고 **카드는 그 자리에 남았고**, 새로고침해야 사라졌다(편집장 보고).
         *
         * 왜 이 자리인가: `inProgressCards`는 ADR-0031 §4로 목록의 소스가 DB 한 곳이 되면서
         * 신설된 state인데, 삭제 경로는 그 이전의 두 배열만 손보던 코드 그대로였다 —
         * producer(새 state)는 늘었는데 consumer(삭제)가 따라오지 않은 자리다.
         *
         * 재조회(loadStories)를 부르지 않는 이유: 한 왕복(≈185ms) 동안 카드가 남아 있고,
         * 지운 것이 사라지는 데 네트워크가 필요하면 오프라인에서 되살아난 것처럼 보인다.
         * 지운 사실은 이미 서버에서 확정됐으므로(위 errors 게이트 통과) 화면만 맞춘다.
         */
        setInProgressCards((prev) => prev.filter((c) => c.id !== pendingDelete.dbStoryId));
      }
      toast({ title: '삭제되었습니다' });
    } catch (e) {
      console.error('[delete] 실패', e);
      toast({ title: '삭제하지 못했어요', description: '잠시 후 다시 시도해 주세요.', variant: 'destructive' });
    } finally {
      setIsDeleting(false);
      setPendingDelete(null);
    }
  };

  /**
   * 이 DB row에 대응하는 **로컬 캐시** 기록 id. 삭제 시 캐시까지 함께 지우려고 찾는다 —
   * 안 지우면 보이지 않는 고아 레코드가 남아 10건 캡을 갉아먹는다.
   * 없으면 undefined(다른 기기에서 만든 책 등) — 그것도 정상이다.
   */
  const localIdForDbStory = (dbStoryId: string): string | undefined =>
    stories.find((s) => s.dbStoryId === dbStoryId)?.id;

  const handleContinue = (story: AdoptableStory & { id?: string; dbStoryId?: string }) => {
    // 클릭 제스처에서 오디오 언락 — HomePage.handleStartStory와 동일 패턴(SPA라 플래그가
    // 라우트 전환을 넘어 유지). 없으면 재개 첫 질문이 무음(첫 제스처 전 자동재생 차단).
    unlockAudioOnGesture();
    // [②-0] 이어하기도 새 스튜디오 마운트다 — 직전 책의 hasPaid·표지·dbStoryId를 물려받으면
    // 미결제 책이 결제본으로 열린다(newStorySession.ts P0-5의 책장 진입점 판 — 주석은 진입점이
    // 둘이라 선언했는데 호출이 여기만 빠져 있었다). 이 책이 실제 결제본이면 StoryStudio 복원이
    // DB payment_status에서 되살린다.
    clearPerStorySession(typeof sessionStorage !== 'undefined' ? sessionStorage : undefined);
    navigate('/story-studio/new', {
      state: {
        character: story.customCharacter || story.character,
        title: story.storyTitle,
        theme: story.storyTheme,
        language: story.storyLanguage,
        resumeStory: story,
      }
    });
  };

  /**
   * 🔴 여기 `handleContinueDb`(채택)가 있었다 — 2026-08-03 제거(ADR-0031 §4).
   *
   * DB row를 이어하려면 `saveStory()`로 로컬 레코드를 먼저 만들어 id를 얻어야 했다.
   * `restoreFromSavedStory`가 `SavedStory.id`(로컬 캐시의 산물)를 필수로 요구했기 때문이다.
   * 그 요구를 선택으로 바꾸자(StoryStudio) 왕복 자체가 필요 없어졌다 — 이제 DB에서 만든
   * 복원 형태를 `handleContinue`에 그대로 넘긴다. 로컬 캐시는 첫 자동저장이 사후에 만든다.
   */

  const getRelativeTime = (timestamp: number) => {
    const diff = Date.now() - timestamp;
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return '방금 전';
    if (minutes < 60) return `${minutes}분 전`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}시간 전`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}일 전`;
    return new Date(timestamp).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' });
  };

  // 캐릭터 만들기 화면과 **같은 일러스트**를 쓴다 — 아이가 고른 그림이 책장에서도 그대로 보이도록.
  // (구 이모지 맵은 DESIGN.md §9 이모지 전면 금지로 제거)
  /**
   * 이 이야기의 총 문항 수. 구 코드는 GUIDED_STORY_QUESTION_COUNT(=STRONG=15)를 썼는데
   * 제품은 sprout 단일 10문항이라(ADR-0013) **10문항을 다 끝낸 이야기가 "10/15 · 67%"**로
   * 보였다(2026-07-26 실사고). 레벨 기준으로 계산하고, 없으면 sprout.
   * (절대룰 #5 — strong 분기가 되살아나도 올바르게 동작하도록 상수를 하드코딩하지 않는다)
   */
  const totalQuestions = (story: SavedStory) =>
    getQuestionCountForLevel(story.storyLevel ?? 'sprout');

  const characterArt = (story: SavedStory) =>
    characterGlyphName(story.customCharacter?.type || '');

  /**
   * 🔴 여기 `completedIds` / `inProgressStories`(=`excludeCompleted`) 계산이 있었다
   * — 2026-08-03 제거(ADR-0031 §4).
   *
   * 진행중 목록이 localStorage였을 때, 완성된 책의 로컬 기록이 안 지워져 **같은 책이 두 탭에
   * 동시에 뜨는** 문제를 필터로 막던 자리다. 목록이 DB 소스가 된 지금은 `status='in-progress'`
   * 조회 자체가 완성본을 배제하므로 필터할 대상이 없다 — 겹침이 **구조적으로 불가능**해졌다.
   *
   * ⚠️ 로컬 `stories`는 남는다. 완성 탭 삭제가 대응 로컬 기록을 함께 지우려고 찾고
   * (`stories.find`), 진행중 삭제도 `localIdForDbStory`로 같은 일을 한다.
   */
  /**
   * 🔴 여기 `completedIds` / `inProgressStories`(=`excludeCompleted`) 계산이 있었다
   * — 2026-08-03 제거(ADR-0031 §4).
   *
   * 진행중 목록이 localStorage였을 때 **같은 책이 두 카드로 뜨는 것**을 필터로 막던 자리다.
   * 세 종류를 걸렀다: 완성본(②-2) · preview-ready(②-2) · **결제 완료본(②-5, PR#841)**.
   *
   * 목록이 DB 소스가 된 지금 그 셋이 전부 **소스에서** 걸러진다:
   * · 완성본 — 조회 자체가 `status='in-progress'`라 애초에 안 온다
   * · preview-ready·paid — `libraryCardKind` 판정이 `paid-in-progress`를 진행중 목록에서
   *   제외한다(위 `inProgressTask`의 `flatMap`이 그 종류를 버린다)
   * 즉 겹침이 **구조적으로 불가능**해졌다 — PR#841이 필터로 고친 결함을 구조가 대신 막는다.
   *
   * ⚠️ 로컬 `stories`는 남는다. 완성 탭 삭제가 대응 로컬 기록을 함께 지우려고 찾고
   * (`stories.find`), 진행중 삭제도 `localIdForDbStory`로 같은 일을 한다.
   */
  const inProgressCount = inProgressCards.length;
  // [②-5 · PR#841 유지] 완성 탭 뱃지·CTA 판정은 그 탭에 실제 렌더되는 카드 수와 같아야 한다 —
  // paidInProgress를 빼면 "그림 만드는 중" 카드만 있는 탭이 뱃지 0 + 하단 CTA 숨김이 된다
  // (빈 상태 CTA도 없어 새 동화책 진입로가 통째로 사라진다). 이 탭은 이번 변경 대상이 아니다.
  const completedCount = completedStorybooks.length + paidInProgress.length;
  /** 보이는 탭이 비었나 — 비었으면 빈 상태 CTA가 유일한 1차 행동이 되도록 하단 고정 CTA를 숨긴다. */
  const currentTabEmpty = activeTab === 'in-progress' ? inProgressCount === 0 : completedCount === 0;

  return (
    <div className="theme-night min-h-screen bg-background">
      {/* [2026-10-11] 새 랜딩과 같은 상단바 — 로고·색이 화면마다 달라지지 않게. 오른쪽 = 이용권 숫자(있을 때만). */}
      <SiteTopBar right={creditBadgeCount(creditBalance) !== null ? <CreditBadge count={creditBadgeCount(creditBalance)!} className="px-2.5 py-1 text-sm" /> : undefined} />

      {/* 본문 랜드마크 — App.tsx "본문으로 건너뛰기"의 착지점(2026-08-23). 상단바는 밖. */}
      <main id="main" className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {/* Page Header */}
        {/* [2026-10-11 편집장 «책장도 토스처럼 편하게»] 머리는 큰 제목 하나 — «만들기»는 화면 아래 고정 버튼으로 옮겼다. */}
        <div className="mb-5 sm:mb-7">
          <div>
            <h1 className="font-jua text-3xl font-normal text-foreground sm:text-4xl">내 동화책</h1>
            {/* 🔴 **0·모름이면 줄 자체가 없다**(`creditBalanceLine` 이 null 을 돌려준다).
                「남은 이야기 0권」은 가진 적 없는 사람에게 «잃었다»는 인상을 준다.
                ⚠️ 설명 줄을 **대체**한다 — 둘을 같이 세우면 머리가 세 줄이 되고,
                   잔량이 있는 날만 레이아웃이 밀린다. 있을 때 더 쓸모 있는 쪽을 남긴다. */}
            <p className="text-sm text-muted-foreground mt-0.5">만들고 있거나 완성된 이야기들</p>
          </div>
        </div>

        {/* [2026-10-11 편집장 «이용권이 책장에 명확하게»] 이용권 카드 — 1장 이상일 때만(0·모름이면 카드 자체가 없다).
            결제 창의 «이용권 N장이 남아 있어요»와 같은 말이다(문장은 `creditBalanceLine` 한 곳). */}
        {creditBalanceLine(creditBalance) && (
          <div className="mb-5 flex items-center gap-3.5 rounded-2xl border border-[#f6c45f]/35 bg-[#f6c45f]/10 p-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#f6c45f] text-[#1d1a2c]">
              <Ticket className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-base font-bold text-foreground break-keep">{creditBalanceLine(creditBalance)}</p>
              <p className="mt-0.5 text-xs text-muted-foreground break-keep">새 책을 만든 뒤 결제 없이 이용권 1장으로 열 수 있어요.</p>
            </div>
            <Button onClick={() => navigate('/')} variant="hero" size="sm" className="shrink-0 rounded-xl">만들기</Button>
          </div>
        )}

        {/* Tabs */}
        <div className="mb-5 flex gap-1 rounded-full bg-white/[0.06] p-1">
          <button
            onClick={() => setActiveTab('in-progress')}
            className={cn(
              "flex-1 flex items-center justify-center gap-2 rounded-full py-2.5 text-[15px] font-bold transition-all touch-target",
              activeTab === 'in-progress'
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Clock className="w-4 h-4" />
            진행 중
            {inProgressCount > 0 && (
              <span className="rounded-md bg-black/15 px-1.5 py-0.5 text-xs font-bold text-current">{inProgressCount}</span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('completed')}
            className={cn(
              "flex-1 flex items-center justify-center gap-2 rounded-full py-2.5 text-[15px] font-bold transition-all touch-target",
              activeTab === 'completed'
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <CheckCircle2 className="w-4 h-4" />
            완성됨
            {completedCount > 0 && (
              <span className="rounded-md bg-black/15 px-1.5 py-0.5 text-xs font-bold text-current">{completedCount}</span>
            )}
          </button>
        </div>

        {/* In-Progress Stories */}
        {activeTab === 'in-progress' && (
          <div className="space-y-3">
            {/* [정사각 카드 그리드 — 편집장 확정 2026-08-02] 시안 A: 풀블리드 그림 + 하단 스크림.
                그림은 이탈 시점을 따라간다(삽화>초상>글리프 — libraryCardArt, 새 생성 0장).
                밀도: 모바일 2열 · 태블릿 3열 · 데스크탑 4열. 행 카드(파일 목록 느낌)의 대체.
                기존 계약 유지: preview-ready는 /preview/:id(FROM_LIBRARY), 로컬은 handleContinue
                (세션 정리 포함), 삭제는 로컬 카드에만(ADR-0012 §2 — DB row 공유). */}
            {signedOut ? (
              <SignedOutState onAction={() => navigate('/login?returnTo=%2Fmy-library')} />
            ) : isLoadingInProgress ? (
              <LibrarySkeleton variant="in-progress" />
            ) : inProgressCards.length === 0 ? (
              <EmptyState
                title="진행 중인 이야기가 없어요"
                description="새 동화책을 만들어보세요!"
                onAction={() => navigate('/')}
                actionLabel="동화책 만들기"
              />
            ) : (
              <div className="grid grid-cols-1 gap-2 lg:grid-cols-2 lg:gap-3">
                {/* 🔴 [ADR-0031 §4] 카드 블록이 셋이었다 — 미리보기 준비됨 / "다른 기기" / 로컬 진행중.
                    셋으로 갈린 이유는 소스가 둘(localStorage 배열 + DB 단일행)이었기 때문이지
                    사용자에게 의미가 있어서가 아니었다. 소스가 DB 하나가 되어 목록도 하나다.
                    종류(미리보기 준비 vs 챗 진행중)는 `libraryCardKind`가 이미 판정해 뒀다. */}
                {inProgressCards.map((card) => {
                  /* 지금 몇 번째 질문인가 — 바·라벨·aria가 **모두 이 값 하나**를 쓴다.
                     answersCount(=답한 수)가 아니라 +1인 이유: 새로 시작한 카드가 0%·"0/10"으로
                     보이면 "아무것도 안 한 책"으로 읽힌다. 카드가 가리키는 건 이어서 할 자리다. */
                  const step = Math.min(card.answersCount + 1, SPROUT_QUESTIONS);
                  const isPreviewReady = card.kind === 'preview-ready';
                  return (
                  <StoryRow
                    key={card.id}
                    art={card.art}
                    glyphName={characterGlyphName('')}
                    who={card.who}
                    title={card.title}
                    ctaLabel={isPreviewReady ? '이어서 보기' : '이어 만들기'}
                    metaLine={
                      isPreviewReady
                        ? `무료 미리보기 준비됨${card.savedAtMs > 0 ? ` · ${getRelativeTime(card.savedAtMs)}` : ''}`
                        : card.savedAtMs > 0 ? getRelativeTime(card.savedAtMs) : '방금'
                    }
                    /* 미리보기 준비됨 카드엔 바를 그리지 않는다 — 전엔 100%로 꽉 채웠는데
                       "책을 다 만들었다"로 읽혔다(실제론 질문이 끝나 미리보기가 열린 상태).
                       진행바는 '이어 만들기'에만, 준비됨은 메타 문구가 상태를 진다. */
                    progressPct={isPreviewReady ? undefined : Math.round((step / SPROUT_QUESTIONS) * 100)}
                    progressLabel={isPreviewReady ? undefined : `질문 ${step}/${SPROUT_QUESTIONS}`}
                    ariaLabel={
                      isPreviewReady
                        ? `${card.title} 미리보기 이어서 보기`
                        : `${card.title} 이어 만들기, 질문 ${step}/${SPROUT_QUESTIONS}`
                    }
                    onOpen={() => {
                      // [사운드 팔레트 ⑩ · DESIGN §12] "팡파레 마중" — **재방문은 축제처럼**
                      // 맞이한다(편집장 확정). 기다리던 캐릭터를 다시 만나러 가는 순간이라
                      // 여정 전체에서 가장 화려한 축에 둔다. 탭(제스처) 안이라 오토플레이 통과.
                      sfxLibraryResume();
                      if (card.kind === 'preview-ready') {
                        navigate(`/preview/${card.id}`, { state: FROM_LIBRARY });
                      } else if (card.resume) {
                        handleContinue({ ...card.resume, dbStoryId: card.id });
                      }
                    }}
                    menu={
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="카드 메뉴"
                            className="h-9 w-9 rounded-full text-muted-foreground hover:bg-white/10 hover:text-foreground"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="rounded-xl">
                          {/* 🔴 이제 DB까지 지운다. 전엔 로컬 기록만 지웠는데(ADR-0012 §2),
                              근거는 "여러 로컬 기록이 한 DB row를 공유해 남의 책이 함께 죽는다"였다.
                              row 재사용을 폐기해(#835) 공유가 구조적으로 불가능해졌고,
                              목록이 DB 소스가 된 지금은 로컬만 지우면 **새로고침에 되살아난다**.
                              결제된 책은 `libraryCardKind`가 위에서 걸러 이 목록에 오지 않는다. */}
                          <DropdownMenuItem
                            onClick={() => setPendingDelete({
                              title: card.title,
                              dbStoryId: card.id,
                              localStoryId: localIdForDbStory(card.id),
                            })}
                            className="text-destructive focus:text-destructive gap-2"
                          >
                            <Trash2 className="w-4 h-4" />
                            삭제
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    }
                  />
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Completed Stories */}
        {activeTab === 'completed' && (
          <div className="space-y-3">
            {/* [S20 · 감사 P2 "가짜 빈 상태"] 조회 전에는 "없어요"를 말하지 않는다 —
                결제 직후 책장에 들어온 사람에게 "완성된 동화책이 없어요"가 먼저 뜨면
                신뢰가 깨진다(내 책이 사라진 것처럼 보임). 로딩 중엔 스켈레톤. */}
            {/* [감사 P0-3] 결제했는데 아직 만들어지는 중인 책 — 완성 목록보다 **위**에 둔다.
                이 사람은 방금 돈을 냈고 자기 책을 찾으러 온 것이므로 가장 먼저 보여야 한다.
                ⚠️ completedStorybooks에 합치지 않는다(입고 연출·seen 기록 오염 — 위 state 주석). */}
            {!isLoadingCompleted && paidInProgress.map((b) => (
              <button
                key={b.id}
                onClick={() => navigate(`/preview/${b.id}`, { state: FROM_LIBRARY })}
                className="w-full text-left bg-card border border-primary/30 rounded-2xl p-4 shadow-sm hover:border-primary/50 transition-colors touch-target"
              >
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-ink truncate">{b.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      결제 완료 · 그림을 만들고 있어요 — 눌러서 이어보기
                    </p>
                  </div>
                </div>
              </button>
            ))}

            {signedOut ? (
              <SignedOutState onAction={() => navigate('/login?returnTo=%2Fmy-library')} />
            ) : isLoadingCompleted ? (
              <LibrarySkeleton variant="completed" />
            ) : completedStorybooks.length === 0 && paidInProgress.length === 0 ? (
              <EmptyState
                title="완성된 동화책이 없어요"
                description="이야기를 끝까지 완성하면 여기에 나타나요"
                onAction={() => navigate('/')}
                actionLabel="동화책 만들기"
              />
            ) : (
              /* [완성 그리드 — 편집장 확정 2026-08-04] 완성책이 56px 썸네일 + 한 줄짜리
                 **파일 목록**이었다. 같은 화면의 '진행 중'(정사각 그리드)보다 작고 밋밋해서,
                 돈을 낸 결과물이 초안보다 초라해 보였다. 그래서 밀도를 뒤집는다:
                 진행 중 = 모바일 2 / 데스크탑 4(밀도) ↔ 완성 = 모바일 1 / 태블릿+ 2(전시).
                 (2026-10-11: 후광·금테·빛 훑기 전시는 아래 2열 표지로 바꾸며 걷었다.)
                 ⚠️ 표지 자산은 1:1 정사각(imageGenerationConfig) — aspect-square를 지킨다.
                    3:4 틀에 object-cover로 넣으면 좌우가 잘린다(book-cover-*.webp 1024×1024). */
              /* [2026-10-11] 한 화면에 한 권만 보이던 1열 전시를 **2열 표지 + 아래 제목**으로(토스 갤러리처럼 훑어보기 쉽게). */
              <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
                {completedStorybooks.map((book, idx) => {
                  const arrived = arrivedIds.has(book.id);
                  const openBook = () => navigate(`/preview/${book.id}`, { state: FROM_LIBRARY });
                  return (
                    /* [S18 · 감사 E-1] 입고 연출 — 지난 방문 이후 새로 들어온 책만 1회
                       슬라이드 인(arrivedIds). 기존 책은 진입 애니메이션 0(무연출 유지).
                       ⚠️ 예전엔 arrived만 반짝였는데(animate-shim), 이제 빛 훑기는 **모든**
                       완성본의 상시 연출이라 역할이 겹친다 — arrived는 등장 + 금빛 링만 진다. */
                    <m.div
                      key={book.id}
                      {...(arrived
                        ? {
                            initial: { opacity: 0, y: 18, scale: 0.94 },
                            animate: { opacity: 1, y: 0, scale: 1 },
                            transition: { type: 'spring' as const, stiffness: 280, damping: 20, delay: idx * 0.06 },
                          }
                        : {})}
                      className="group relative"
                    >
                      <button
                        type="button"
                        onClick={openBook}
                        aria-label={`${book.title} 읽기, ${book.pages}페이지 완성됨`}
                        className={cn(
                          'relative block w-full text-left',
                          'transition-transform duration-300 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/50 motion-reduce:transition-none motion-reduce:hover:translate-y-0',
                        )}
                      >
                        <div className={cn('relative aspect-square overflow-hidden rounded-2xl bg-white/[0.05] shadow-lg', arrived && 'ring-4 ring-gold/45')}>
                          {/* [S18] 표지 렌더 — coverUrl은 이미 로드되고 있었는데 아이콘만 보여
                              완성책이 파일 목록처럼 읽혔다(감사 E-1). 미보유·실패 시 아이콘 폴백. */}
                          {book.coverUrl && !failedCovers.has(book.id) ? (
                            <img
                              src={book.coverUrl}
                              alt=""
                              className="absolute inset-0 h-full w-full object-cover"
                              loading="lazy"
                              onError={() => setFailedCovers((prev) => new Set(prev).add(book.id))}
                            />
                          ) : (
                            <div className="absolute inset-0 grid place-items-center">
                              <BookOpen className="h-12 w-12 text-secondary-foreground/70" />
                            </div>
                          )}
                        </div>
                        {/* 제목은 그림 **아래** — 그림 위 글씨는 표지를 가리고 읽기도 어려웠다. */}
                        <span className="block px-0.5 pt-2.5">
                          <span className="block text-[15px] font-bold leading-snug text-foreground line-clamp-2 break-keep">{book.title}</span>
                          <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                            {book.pages}페이지 · <span className="font-bold text-primary">읽기 ›</span>
                          </span>
                        </span>
                      </button>
                      {/* 카드 전체가 탭 타깃이므로 메뉴·주문은 그 **위에** 띄우고 전파를 끊는다
                          (중첩 <button>은 무효 마크업이라 카드 안에 넣을 수 없다). */}
                      <div
                        className="absolute right-2 top-2 flex items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      >
                        {/* 실물책 주문(v2)은 MVP 비노출 (절대룰 #1). ENABLE_PHYSICAL_GOODS로 게이트 */}
                        {ENABLE_PHYSICAL_GOODS && (
                          <Button
                            size="sm"
                            onClick={() => navigate('/book-shop')}
                            variant="hero" className="h-9 rounded-xl shadow-sm gap-1.5"
                          >
                            <Package className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">주문하기</span>
                          </Button>
                        )}
                        {/* 완성책 삭제 — 이 탭엔 삭제 수단이 아예 없었다(2026-07-18 신설).
                            이용자가 자신의 저작물을 지울 수 있어야 처리방침 문구가 참이 된다. */}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="책 메뉴"
                              className="h-9 w-9 rounded-full bg-ink/35 text-white hover:bg-ink/50 hover:text-white"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="rounded-xl">
                            <DropdownMenuItem
                              onClick={() => setPendingDelete({
                                title: book.title,
                                dbStoryId: book.id,
                                // 대응하는 로컬 기록도 같이 지운다 — 안 지우면
                                // 진행중 탭에 삭제된 row를 가리키는 유령 항목이 남는다.
                                localStoryId: stories.find((s) => s.dbStoryId === book.id)?.id,
                              })}
                              className="text-destructive focus:text-destructive gap-2"
                            >
                              <Trash2 className="w-4 h-4" />
                              삭제
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </m.div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* 삭제 확인 — 되돌릴 수 없으므로 반드시 거친다 */}
      <Dialog open={!!pendingDelete} onOpenChange={(open) => { if (!open && !isDeleting) setPendingDelete(null); }}>
        <DialogContent className="rounded-2xl">
          <DialogHeader>
            <DialogTitle>정말 삭제할까요?</DialogTitle>
            <DialogDescription>
              <span className="font-semibold text-foreground">{pendingDelete?.title}</span>
              {/* 실제로 지우는 범위만 약속한다 — 진행중(로컬 전용)과 완성책(완전 삭제)이 다르다. */}
              {pendingDelete?.dbStoryId ? (
                <>
                  {' '}이야기와 그림이 지워져요. <strong>되돌릴 수 없어요.</strong>
                  {/* 읽어주기 음성(story-tts)은 클라 권한으로 못 지운다 */}
                  <span className="mt-2 block text-xs text-muted-foreground">
                    읽어주기 음성 파일은 바로 지워지지 않고 나중에 정리돼요.
                  </span>
                </>
              ) : (
                <>
                  {' '}기록이 <strong>이 기기에서만</strong> 지워져요. <strong>되돌릴 수 없어요.</strong>
                  <span className="mt-2 block text-xs text-muted-foreground">
                    만들던 이야기는 계정에 남아 있다가, 다음 이야기를 시작하면 대체돼요.
                  </span>
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          {/* [버튼 계층] 이탈·저장 팝업과 같은 배치를 쓴다 — 위=채워진 버튼=안전한 선택.
              shadcn DialogFooter 기본값이 모바일에서 flex-col-reverse라, 그냥 두면 JSX 순서와
              반대로 삭제가 위로 올라온다. 앱 안에서 학습한 위치가 뒤집히면 되돌릴 수 없는
              동작을 오탭하게 되므로 flex-col로 덮어쓴다. */}
          <DialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
            <Button
              onClick={() => setPendingDelete(null)}
              disabled={isDeleting}
              size="lg"
              variant="hero"
              className="w-full font-bold"
            >
              취소
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void confirmDelete()}
              disabled={isDeleting}
              className="w-full text-destructive hover:text-destructive hover:bg-destructive/10"
            >
              {isDeleting ? '삭제 중…' : '삭제'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* [푸터 없음 · 의도적] 빈 책장에서 푸터가 세로 1740px 중 590px(34%)를 먹고 시선을
          아래로 끌었다(390px 실측). 사업자 정보 고지는 랜딩(HomePage)·로그인·약관·개인정보
          페이지가 계속 담당한다 — 이 페이지에서만 뺀다. 상태별로 붙였다 뗐다 하면 같은
          페이지가 달라 보이므로 조건부로 두지 않았다. */}

      {/* ⚠️ 위의 "푸터 없음"을 되돌리는 게 아니다 — 사업자 정보 블록이 아니라 **링크 한 줄**이다.
          책을 산 부모가 돌아오는 곳은 여기인데, 푸터가 없어서 이 페이지에서는 약관으로도
          문의처로도 가는 길이 없었다(2026-08-05). 약관 8조 ③이 환불 신청 경로로 지정한
          주소이므로 닿는 길이 최소 하나는 있어야 한다.
          🔒 조건부로 두지 않는다 — 위 주석의 이유(상태별로 붙였다 뗐다 하면 같은 페이지가
             달라 보인다)가 이 줄에도 그대로 적용된다. */}
      {/* [TRU-P0-001] 신고를 결제 문의와 **나란히** 둔다 — 두 축은 성격이 다르고, 신고를
          "문의" 안에 숨기면 부모가 그게 신고 창구인 줄 모른다. 책장은 부모가 오는 화면이라
          여기서는 뷰어보다 직접적인 말("이상한 내용")을 써도 된다. */}
      {/* [2026-10-11] 계정 칸 — 로그아웃·문의·신고를 한 목록으로(토스 «설정» 목록처럼). 로그아웃은 드물게 쓰니 맨 위 바가 아니라 여기.
          약관 8조 ③의 환불 신청 경로(결제·환불 문의)는 그대로 남는다 — 조건 없이 늘 보인다. */}
      <section aria-label="계정" className="mx-auto max-w-4xl px-4 pb-4 pt-8 sm:px-6">
        <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl bg-white/[0.04] text-[15px]">
          <a href={supportMailtoUrl({ topic: "general" })} className="flex items-center justify-between px-4 py-3.5 text-foreground hover:bg-white/[0.05]">
            결제·환불 문의 <span className="text-muted-foreground" aria-hidden>›</span>
          </a>
          <a href={supportMailtoUrl({ topic: "content" })} className="flex items-center justify-between px-4 py-3.5 text-foreground hover:bg-white/[0.05]">
            이상한 내용 알리기 <span className="text-muted-foreground" aria-hidden>›</span>
          </a>
          {!signedOut && (
            <button
              type="button"
              onClick={async () => {
                await signOut();
                // 전체 리로드 — 로그아웃 전 계정의 React 상태(책장 목록·프로필 키)가 다음 사람에게 남지 않게(TopNav와 같은 이유).
                window.location.href = '/';
              }}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left text-muted-foreground hover:bg-white/[0.05]"
            >
              로그아웃 <span aria-hidden>›</span>
            </button>
          )}
        </div>
      </section>

      {/* [2026-10-11] «새 동화책 만들기»는 화면 아래 고정(토스식 하단 버튼) — 빈 책장일 땐 빈 안내의 버튼이 같은 일을 한다. */}
      {!signedOut && !currentTabEmpty && (
        <div className="sticky bottom-0 z-20 bg-gradient-to-t from-background via-background/95 to-transparent px-4 pb-[calc(14px+env(safe-area-inset-bottom))] pt-6">
          <div className="mx-auto max-w-4xl sm:max-w-sm">
            <Button onClick={() => navigate('/')} variant="hero" size="lg" className="h-14 w-full rounded-2xl text-[17px] font-bold">
              <Plus className="mr-1.5 h-5 w-5" />
              새 동화책 만들기
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * [정사각 카드 — 편집장 확정 2026-08-02, 시안 A] 풀블리드 그림 + 하단 스크림 + 캐릭터 호명.
 * 그림은 이탈 시점을 따라간다(삽화>초상>글리프 — 근거는 libraryCardArt.ts 주석).
 * 카드 전체가 탭 타깃(button)이고, 삭제 메뉴는 그 위에 떠서 전파를 끊는다 —
 * 메뉴를 누르려다 이어하기가 열리면 되돌릴 수 없는 삭제 흐름의 반대라 더 위험하다.
 */
const StoryRow = ({
  art, glyphName, who, title, ctaLabel, metaLine, ariaLabel, onOpen, badge, menu, progressPct, progressLabel,
}: {
  art: LibraryCardArt; glyphName: ReturnType<typeof characterGlyphName>; who?: string; title: string;
  ctaLabel: string; metaLine: string; ariaLabel: string; onOpen: () => void;
  badge?: React.ReactNode; menu?: React.ReactNode; progressPct?: number; progressLabel?: string;
}) => (
  <div className="relative flex items-center gap-3.5 rounded-2xl bg-white/[0.05] p-3 pr-12 transition-colors hover:bg-white/[0.08]">
    <div className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-primary/15 to-lilac/20">
      {art.url ? (
        <img
          src={art.url}
          alt=""
          loading="lazy"
          className={cn(
            'h-full w-full object-cover',
            // 초상은 3:4라 정사각에 넣으면 상하가 잘린다 — 얼굴이 사는 위쪽을 남긴다
            art.kind === 'portrait' && 'object-top',
          )}
        />
      ) : (
        <div className="grid h-full w-full place-items-center">
          <CharacterGlyph name={glyphName} className="h-3/4 w-3/4 opacity-80" />
        </div>
      )}
      {badge && <div className="pointer-events-none absolute left-1 top-1">{badge}</div>}
    </div>
    {/* 행 전체가 탭 타깃 — 버튼의 ::after가 행을 덮는다(중첩 <button> 없이). 메뉴는 그 위(z-10)에 뜬다. */}
    <button
      type="button"
      onClick={onOpen}
      aria-label={ariaLabel}
      className="min-w-0 flex-1 text-left after:absolute after:inset-0 after:rounded-2xl after:content-['']"
    >
      {who && (
        <span className="block truncate text-xs text-muted-foreground">
          {withSubjectParticle(who)} 기다리고 있어요
        </span>
      )}
      <span className="block truncate text-base font-bold text-foreground">{title}</span>
      {/* 진행 숫자와 채움은 **같은 값**(호출부의 step)에서 나온다. */}
      {typeof progressPct === 'number' && (
        <span className="mt-1.5 flex items-center gap-2">
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.12]">
            <span
              className="block h-full rounded-full bg-gradient-to-r from-hero-from to-hero-to"
              style={{ width: `${progressPct}%` }}
            />
          </span>
          {progressLabel && (
            <span className="shrink-0 text-[11px] font-bold tabular-nums text-primary">{progressLabel}</span>
          )}
        </span>
      )}
      <span className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-bold text-primary">
          <PenLine className="h-3 w-3" aria-hidden />
          {ctaLabel} ›
        </span>
        <span aria-hidden>·</span>
        <span className="truncate">{metaLine}</span>
      </span>
    </button>
    {menu && (
      // 메뉴 탭이 행 열기로 새지 않게 전파 차단 (키보드 이벤트 포함)
      <div
        className="absolute right-1.5 top-1/2 z-10 -translate-y-1/2"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        {menu}
      </div>
    )}
  </div>
);

/**
 * [S20 · 감사 P2 "가짜 빈 상태"] 조회 중 자리표시 — "없어요"와 "아직 모르겠어요"를
 * 시각적으로 구분한다. 골격만(문구 없음) — 로딩 문구는 곧 사라질 텍스트라 읽히기 전에
 * 없어지고, 골격은 "여기 무언가 온다"를 말없이 알린다.
 *
 * 🔴 [2026-08-04] 모양이 **실제 목록과 같아야** 한다. 이 자리표시는 두 탭이 그리드가 된
 * 뒤에도 가로 행 3개였다 — 로딩이 아니라 "다른 화면이 잘못 떴다"로 읽혀서, 편집장이
 * 실제로 에러로 신고했다. 자리표시가 결과와 다른 모양이면 그건 위로가 아니라 오해다.
 */
const LibrarySkeleton = ({ variant }: { variant: 'in-progress' | 'completed' }) => {
  const inProgress = variant === 'in-progress';
  return (
    <div
      className={cn(
        'grid',
        inProgress
          ? 'grid-cols-1 gap-2 lg:grid-cols-2 lg:gap-3'
          : 'grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-4',
      )}
      aria-hidden
      data-library-skeleton
    >
      {(inProgress ? [0, 1, 2, 3] : [0, 1]).map((i) => (
        <div
          key={i}
          className={cn(
            'animate-pulse rounded-2xl bg-white/[0.06]',
            inProgress ? 'h-[96px]' : 'aspect-square',
          )}
        />
      ))}
    </div>
  );
};

/**
 * 빈 책장 안내. 이모지(📝·📖 48px)를 쓰던 것을 토큰 글리프로 교체(DESIGN.md §9).
 * 빈 화면은 사과할 자리가 아니라 **브랜드를 보여줄 기회**이므로 그림을 비우지 않는다.
 */
const EmptyState = ({
  title, description, onAction, actionLabel,
}: {
  title: string; description: string;
  onAction: () => void; actionLabel: string;
}) => (
  <div className="flex flex-col items-center text-center py-14 sm:py-20">
    <BrandFace size={76} className="mb-5" />
    <h3 className="text-lg font-bold text-foreground mb-1.5">{title}</h3>
    <p className="text-sm text-muted-foreground mb-6">{description}</p>
    {/* 헤더 CTA와 같은 행동이므로 같은 생김새(variant="hero")를 쓴다 — 한 화면에 같은 일이 두 얼굴로 보이지 않게. */}
    <Button onClick={onAction} variant="hero" className="shadow-sm">
      <Plus className="w-4 h-4 mr-1.5" />
      {actionLabel}
    </Button>
  </div>
);

/**
 * 로그아웃 상태의 책장 [신설 2026-08-23].
 *
 * `EmptyState`와 **문장이 달라야 한다**: 저쪽은 "당신은 아직 안 만들었다", 이쪽은
 * "당신 것은 여기 있는데 지금 못 보여준다"이다. 결제한 부모가 다른 기기에서 이 화면을 만나는
 * 것이 실제 시나리오이므로, 첫 문장이 "없어요"면 그건 사실과 다르고 환불 문의로 이어진다.
 * CTA도 다르다 — 새로 만들기가 아니라 **로그인**이고, `returnTo`로 책장에 되돌려 놓는다.
 */
const SignedOutState = ({ onAction }: { onAction: () => void }) => (
  <div className="flex flex-col items-center text-center py-14 sm:py-20">
    <BrandFace size={76} className="mb-5" />
    <h3 className="text-lg font-bold text-foreground mb-1.5">로그인하면 책장이 열려요</h3>
    <p className="text-sm text-muted-foreground mb-6 break-keep">
      만든 동화책은 계정에 저장돼요.
      <br />
      전에 만든 책도 로그인하면 그대로 있어요.
    </p>
    <Button onClick={onAction} variant="hero" className="shadow-sm">
      로그인하기
    </Button>
  </div>
);

export default MyLibrary;
