/**
 * My Library — 내 동화책 목록
 * 저장된 진행 중/완성된 이야기 관리
 */

import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { FROM_LIBRARY } from '@/lib/previewEntry';
import { TopNav } from '@/components/TopNav';
import { CharacterGlyph } from '@/components/CharacterGlyph';
import { Mascot } from '@/components/ui/Mascot';
import { characterGlyphName } from '@/lib/characterGlyphs';
import { Button } from '@/components/ui/button';
import { useAppNavigation } from '@/hooks/useNavigation';
import { getSavedStories, deleteSavedStory, saveStory, getSavedStory, SavedStory } from '@/lib/storyStorage';
import { clearPerStorySession } from '@/lib/newStorySession';
import { libraryCardKind, pagesLengthOf } from '@/lib/libraryCardKind';
import { deleteStoryEverywhere, loadInProgress } from '@/lib/storyPersistence';
import { dbRowToSavedStory, shouldOfferDbResume, excludeCompleted, type AdoptableStory } from '@/lib/dbResume';
import { waitForValue } from '@/lib/waitForValue';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog, DialogContent, DialogHeader,
  DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { getQuestionCountForLevel, ENABLE_PHYSICAL_GOODS } from '@/lib/storyConstants';
import { unlockAudioOnGesture } from '@/lib/audioUnlock';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  BookOpen, Plus, Trash2, Clock, CheckCircle2,
  MoreVertical, PenLine, Package, CloudDownload, Sparkles,
} from 'lucide-react';
import {
  DropdownMenu, DropdownMenuContent,
  DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { devPopup, DEV_POPUP_SAMPLE } from '@/lib/devPopupPreview';
import { m } from 'motion/react';
import { newlyArrivedBookIds, markBooksSeen, LIBRARY_SEEN_KEY } from '@/lib/libraryArrival';

/** [S18] localStorage 접근 안전 래퍼 — 프라이빗 모드·차단 환경에서 throw하지 않는다 */
const safeLocalStorage = (): Storage | undefined => {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : undefined;
  } catch {
    return undefined;
  }
};

const MyLibrary = () => {
  const navigate = useNavigate();
  const { navigateTo } = useAppNavigation();
  const { toast } = useToast();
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
  const [dbResume, setDbResume] = useState<{ rowId: string; story: AdoptableStory; savedAtMs: number } | null>(null);
  /**
   * [②-2 · ADR-0030] 미리보기까지 간 미결제 책 — `/preview/:id` 재진입 카드.
   * 판정은 libraryCardKind(pages ≥ 1) — 이 상태는 지금까지 어떤 카드도 없어서
   * "무료 4장까지 봤는데 책장에 없다"(감사 촉발 증상)가 났다.
   */
  const [previewReady, setPreviewReady] = useState<{ id: string; title: string; savedAtMs: number } | null>(null);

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
    const saved = getSavedStories();
    setStories(saved);

    /**
     * [S20 · 리뷰] 두 조회는 **서로 독립**이므로 병렬로 띄우고, 로딩 해제도 탭별로 따로 한다.
     * 순차 await + 단일 플래그였을 때는 진행 중 탭이 자기와 무관한 완성책 조회까지
     * 기다려 스켈레톤이 2배로 길어졌다(실측). 각 조회의 finally가 자기 탭만 연다.
     */
    const inProgressTask = (async () => {
      // 실패해도 책장은 정상 동작해야 하므로 조용히 넘긴다
      // (loadInProgress는 내부에서 프로필 없음/에러 시 null).
      try {
        // [②-2 · 설계검토 경고 8] 완성 탭과 같은 프로필 키 대기 — 안 기다리면 /my-library 직접
        // 착지에서 DB 카드(preview-ready·dbResume)가 "없음"으로 확정된다(재조회 트리거 0).
        // 정상 경로(키 이미 준비)는 지연 0. storage 차단 환경은 waitForValue에 들어가지 않고
        // 즉시 포기한다(완성 탭 주석의 근거 그대로). 구 코드가 대기를 뺀 이유(로컬 목록 지연)는
        // preview-ready 카드가 전환 직결이 되면서 트레이드오프가 뒤집혔다.
        const profileStore = safeLocalStorage();
        if (profileStore) await waitForValue(() => profileStore.getItem('anon_child_profile_id'));
        const inprog = await loadInProgress();
        // [ADR-0030] 한 row = 정확히 한 카드(libraryCardKind 분할). paid는 완성 탭 슬롯 소관
        // (dbResume도 기존부터 paid를 거부), pages≥1 = 미리보기 재진입, 그 외 = 챗 이어하기 제안.
        const kind = inprog
          ? libraryCardKind({
              status: 'in-progress',
              payment_status: inprog.payment_status,
              pagesLength: pagesLengthOf(inprog.row.pages),
            })
          : null;
        if (inprog && kind === 'preview-ready') {
          const r = inprog.row as { final_title?: unknown; title?: unknown };
          setPreviewReady({
            id: inprog.id,
            title:
              (typeof r.final_title === 'string' && r.final_title) ||
              (typeof r.title === 'string' && r.title !== '새 이야기' && r.title) ||
              '나만의 동화책',
            savedAtMs: inprog.dbUpdatedAt,
          });
          setDbResume(null); // 같은 책이 챗 카드로도 뜨면 분할 위반(한 책 두 카드)
        } else {
          setPreviewReady(null);
          if (inprog && shouldOfferDbResume(inprog.id, saved)) {
            const mapped = dbRowToSavedStory(inprog);
            setDbResume(mapped ? { rowId: inprog.id, story: mapped, savedAtMs: inprog.dbUpdatedAt } : null);
          } else {
            setDbResume(null);
          }
        }
      } catch {
        setDbResume(null);
        setPreviewReady(null);
      } finally {
        setIsLoadingInProgress(false);
      }
    })();

    // Phase 3C: 완성책을 DB에서 조회 (계정 책장 — 저장된 이미지 URL 포함)
    const completedTask = (async () => {
      try {
        /**
         * [감사 §B P0-5] 프로필 키를 **한 번만** 읽으면 안 된다. 적재는 `useAnonAuth`가
         * 비동기 2왕복으로 하므로, `/my-library`에 직접 착지하면 키가 없는 상태로 조회가
         * 끝나 "완성된 동화책이 없어요"로 **확정**된다(재조회 트리거 0 → 수동 새로고침 전까지 회복 불가).
         * 준비될 때까지 기다리되 무한은 아니다 — 타임아웃(8s)이면 그냥 빈 상태로 간다
         * (스켈레톤이 조금 더 보이는 쪽이 "책이 없어요" 거짓말보다 가볍다). 이미 준비된 정상 경로는 지연 0.
         * ⚠️ 진행 중 탭에는 같은 대기를 붙이지 않는다 — 그쪽 스켈레톤은 **로컬 이야기 목록까지**
         * 가리므로(:438) 대기가 흔한 경우의 첫 렌더를 늦춘다.
         */
        const store = safeLocalStorage();
        // storage가 통째로 막힌 환경(프라이빗 모드 등)은 **기다려도 절대 안 채워진다** —
        // 4초를 버리지 말고 즉시 빈 상태로 간다(검수 지적 2026-07-31).
        const profileId = store
          ? await waitForValue(() => store.getItem('anon_child_profile_id'))
          : null;
        if (!profileId) return; // 시간 내 준비 안 됨 — finally가 로딩을 연다
        const { data } = await supabase
          .from('stories')
          .select('id, final_title, title, pages, cover_image_url, last_saved_at')
          .eq('child_profile_id', profileId)
          .eq('status', 'completed')
          .order('last_saved_at', { ascending: false });
        const books = (data || []).map((s) => ({
          id: s.id,
          title: s.final_title || s.title || '나만의 동화책',
          pages: Array.isArray(s.pages) ? (s.pages as unknown[]).length : 0,
          coverUrl: s.cover_image_url,
        }));
        setCompletedStorybooks(books);

        // [감사 P0-3] 결제 완료 + 아직 완성 전. Toss 결제는 이 상태를 **정상적으로** 만든다
        // (결제 직후 본문·삽화가 채워지는 동안이 전부 이 구간). 그런데 완성 탭은
        // status='completed'만 보고, 이어하기 카드는 paid면 null을 돌려주므로
        // 어디에도 안 나타났다 — 그래서 "책이 안 보여서 다시 결제"가 실제로 발생했다(#651 원장).
        // 기존 두 필터는 각각 이유가 있어(입고 연출 / 챗 회귀 방지) **건드리지 않고** 슬롯만 더한다.
        const { data: paidRows } = await supabase
          .from('stories')
          .select('id, final_title, title, last_saved_at')
          .eq('child_profile_id', profileId)
          .eq('status', 'in-progress')
          .eq('payment_status', 'paid')
          .order('last_saved_at', { ascending: false });
        setPaidInProgress((paidRows || []).map((r) => ({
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

  const handleContinue = (story: SavedStory) => {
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
   * DB 진행분 이어하기 — 로컬로 채택 후 기존 경로 재사용.
   * saveStory가 실패(쿼터 등)하면 채택 없이 멈추고 알린다 — 반쯤 채택된 상태로
   * 스튜디오에 들어가면 자동저장이 어느 기록을 갱신할지 모호해진다.
   */
  const handleContinueDb = () => {
    if (!dbResume) return;
    try {
      const localId = saveStory(dbResume.story);
      const adopted = getSavedStory(localId);
      if (!adopted) throw new Error('adopted story not found');
      setDbResume(null);
      handleContinue(adopted);
    } catch (e) {
      console.error('DB 진행분 채택 실패', e);
      toast({
        title: '이어하기를 준비하지 못했어요',
        description: '잠시 후 다시 시도해 주세요.',
        variant: 'destructive',
      });
    }
  };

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
   * [T7] 진행 중 탭에 보일 로컬 기록 — 완성된 책은 뺀다.
   * 완성돼도 로컬 SavedStory를 지우는 코드가 없어 같은 책이 두 탭에 동시에 떴다(CEO 실측).
   * 근거·왜 삭제가 아니라 필터인지는 excludeCompleted 주석.
   * ⚠️ 아래 완성됨 탭의 삭제 흐름(`stories.find(...)`)은 **원본 stories를 그대로 써야 한다** —
   *    거기서 찾는 대상이 바로 여기서 걸러낸 그 기록이다(로컬 기록까지 지워야 완전 삭제).
   */
  const completedIds = useMemo(
    // [②-2] preview-ready 카드가 뜬 책의 로컬 기록도 함께 거른다 — 안 거르면 같은 책이
    // "10/10 이어하기"(죽은 챗행)와 "미리보기 준비됨" 두 카드로 동시에 뜬다(분할 위반).
    () => new Set([
      ...completedStorybooks.map((b) => b.id),
      ...(previewReady ? [previewReady.id] : []),
    ]),
    [completedStorybooks, previewReady],
  );
  const inProgressStories = useMemo(
    () => excludeCompleted(stories, completedIds),
    [stories, completedIds],
  );

  const inProgressCount = inProgressStories.length + (dbResume ? 1 : 0) + (previewReady ? 1 : 0);
  const completedCount = completedStorybooks.length;
  /** 보이는 탭이 비었나 — 비었으면 빈 상태 CTA가 유일한 1차 행동이 되도록 헤더 CTA를 숨긴다. */
  const currentTabEmpty = activeTab === 'in-progress' ? inProgressCount === 0 : completedCount === 0;

  return (
    <div className="min-h-screen bg-background">
      <TopNav onNavigate={navigateTo} />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {/* Page Header */}
        <div className="flex items-center justify-between mb-6 sm:mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground">내 동화책</h1>
            <p className="text-sm text-muted-foreground mt-0.5">만들고 있거나 완성된 이야기들</p>
          </div>
          {!currentTabEmpty && (
            <Button
              onClick={() => navigate('/')}
              variant="hero" className="shadow-sm"
            >
              <Plus className="w-4 h-4 mr-1.5" />
              <span className="hidden sm:inline">새 동화책</span>
              <span className="sm:hidden">만들기</span>
            </Button>
          )}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-muted/40 rounded-xl p-1 mb-6">
          <button
            onClick={() => setActiveTab('in-progress')}
            className={cn(
              "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all touch-target",
              activeTab === 'in-progress'
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Clock className="w-4 h-4" />
            진행 중
            {inProgressCount > 0 && (
              <span className="bg-primary/10 text-primary text-xs font-bold px-1.5 py-0.5 rounded-md">{inProgressCount}</span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('completed')}
            className={cn(
              "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all touch-target",
              activeTab === 'completed'
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <CheckCircle2 className="w-4 h-4" />
            완성됨
            {completedCount > 0 && (
              <span className="bg-secondary/20 text-secondary-foreground text-xs font-bold px-1.5 py-0.5 rounded-md">{completedCount}</span>
            )}
          </button>
        </div>

        {/* In-Progress Stories */}
        {activeTab === 'in-progress' && (
          <div className="space-y-3">
            {/* [②-2 · ADR-0030] 미리보기까지 간 미결제 책 — 재진입 카드. 이 상태는 지금까지
                어떤 카드도 없어 "무료 4장 보고 나가면 책이 사라진 것처럼" 보였다(감사 촉발 증상).
                챗으로 되돌리지 않는다 — 완주 챗 복원은 입력 수단이 없는 죽은 화면이다(P0-3).
                삭제 메뉴는 일부러 없다 — dbResume 카드와 같은 이유(ADR-0012 §2 row 공유). */}
            {!isLoadingInProgress && previewReady && (
              <button
                onClick={() => navigate(`/preview/${previewReady.id}`, { state: FROM_LIBRARY })}
                className="w-full text-left bg-card border border-primary/30 rounded-2xl p-4 shadow-sm hover:border-primary/50 transition-colors touch-target"
              >
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                    <BookOpen className="w-5 h-5 text-primary" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-ink truncate">{previewReady.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      무료 미리보기가 준비됐어요 — 눌러서 이어보기
                    </p>
                  </div>
                  {previewReady.savedAtMs > 0 && (
                    <span className="text-xs text-muted-foreground whitespace-nowrap shrink-0">
                      {getRelativeTime(previewReady.savedAtMs)}
                    </span>
                  )}
                </div>
              </button>
            )}
            {/* [전환] DB에만 있는 진행분 — 다른 기기·로컬 소실분 이어하기.
                삭제 메뉴는 일부러 없다: 이 카드엔 로컬 기록이 없고, DB row는 여러 로컬
                기록이 공유할 수 있어(ADR-0012 §2) 여기서 지우면 남의 진행분이 죽는다. */}
            {dbResume && (
              <div className="bg-card rounded-xl border border-primary/30 transition-all overflow-hidden">
                <div className="flex items-center gap-1.5 px-4 sm:px-5 pt-3 text-xs text-primary font-medium">
                  <CloudDownload className="w-3.5 h-3.5" aria-hidden />
                  다른 기기에서 만들던 이야기
                </div>
                <div className="flex items-center gap-3.5 p-4 sm:p-5 pt-2.5">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-gradient-to-br from-primary/10 to-lilac/10 flex items-center justify-center flex-shrink-0">
                    <CharacterGlyph
                      name={characterGlyphName(dbResume.story.customCharacter?.type || '')}
                      className="w-9 h-9 sm:w-11 sm:h-11"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-foreground text-sm sm:text-base truncate">
                      {String(dbResume.story.storyTitle || '만드는 중인 이야기')}
                    </h3>
                    <div className="flex items-center gap-1.5 mt-0.5 flex-nowrap overflow-hidden">
                      <span className="text-xs text-muted-foreground whitespace-nowrap truncate min-w-0">
                        {String(dbResume.story.customCharacter?.name ?? '')}
                      </span>
                      <span className="text-muted-foreground/30 shrink-0">•</span>
                      <span className="text-xs text-muted-foreground whitespace-nowrap shrink-0">
                        {Math.min(dbResume.story.currentQuestion, getQuestionCountForLevel(dbResume.story.storyLevel ?? 'sprout'))}
                        /{getQuestionCountForLevel(dbResume.story.storyLevel ?? 'sprout')}
                      </span>
                      {dbResume.savedAtMs > 0 && (
                        <>
                          <span className="text-muted-foreground/30 shrink-0">•</span>
                          <span className="text-xs text-muted-foreground whitespace-nowrap shrink-0">
                            {getRelativeTime(dbResume.savedAtMs)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <Button
                      size="sm"
                      onClick={handleContinueDb}
                      className="h-11 px-3 rounded-xl bg-primary text-primary-foreground shadow-sm gap-1 text-xs sm:text-sm"
                    >
                      <PenLine className="w-4 h-4" aria-hidden />
                      <span>이어하기</span>
                    </Button>
                  </div>
                </div>
                <div
                  className="h-1.5 bg-muted/40"
                  role="progressbar"
                  aria-valuenow={Math.min(dbResume.story.currentQuestion, getQuestionCountForLevel(dbResume.story.storyLevel ?? 'sprout'))}
                  aria-valuemin={0}
                  aria-valuemax={getQuestionCountForLevel(dbResume.story.storyLevel ?? 'sprout')}
                  aria-label={`${dbResume.story.storyTitle || '만드는 중인 이야기'} 진행도`}
                >
                  <div
                    className="h-full bg-gradient-to-r from-hero-from to-hero-to transition-all"
                    style={{ width: `${Math.min(100, Math.round((dbResume.story.currentQuestion / getQuestionCountForLevel(dbResume.story.storyLevel ?? 'sprout')) * 100))}%` }}
                  />
                </div>
              </div>
            )}
            {/* [S20] 진행 중 탭도 같은 규칙 — DB 진행분(dbResume) 조회가 끝나기 전엔
                "없어요"를 말하지 않는다(타기기 진행분이 있는데 없다고 하는 것 방지). */}
            {isLoadingInProgress ? (
              <LibrarySkeleton />
            ) : inProgressStories.length === 0 && !dbResume && !previewReady ? (
              <EmptyState
                title="진행 중인 이야기가 없어요"
                description="새 동화책을 만들어보세요!"
                onAction={() => navigate('/')}
                actionLabel="동화책 만들기"
              />
            ) : (
              inProgressStories.map((story) => (
                <div
                  key={story.id}
                  className="bg-card rounded-xl border border-border/60  hover: transition-all overflow-hidden"
                >
                  <div className="flex items-center gap-3.5 p-4 sm:p-5">
                    {/* Character Avatar */}
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-gradient-to-br from-primary/10 to-lilac/10 flex items-center justify-center flex-shrink-0">
                      <CharacterGlyph name={characterArt(story)} className="w-9 h-9 sm:w-11 sm:h-11" />
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      {/* 제목이 아직 없으면 캐릭터명으로 채우던 구 로직은 아래 부제(캐릭터명)와
                          겹쳐 **같은 이름이 위아래로 두 번** 나왔다(2026-07-26 감사 B·2).
                          제목이 없으면 "만드는 중인 이야기"로 — 부제가 누구 이야기인지 말해 준다. */}
                      <h3 className="font-bold text-foreground text-sm sm:text-base truncate">
                        {String(story.storyTitle || '만드는 중인 이야기')}
                      </h3>
                      {/* 한 줄 고정 — 좁은 칸에서 항목이 단어 중간에 끊기면 카드가 부서져 보인다.
                          넘치면 줄을 늘리지 않고 조용히 잘린다(카드 높이를 지킨다). */}
                      <div className="flex items-center gap-1.5 mt-0.5 flex-nowrap overflow-hidden">
                        <span className="text-xs text-muted-foreground whitespace-nowrap truncate min-w-0">
                          {String(story.character?.name ?? '')}
                        </span>
                        <span className="text-muted-foreground/30 shrink-0">•</span>
                        <span className="text-xs text-muted-foreground whitespace-nowrap shrink-0">
                          {Math.min(story.currentQuestion, totalQuestions(story))}/{totalQuestions(story)}
                        </span>
                        <span className="text-muted-foreground/30 shrink-0">•</span>
                        <span className="text-xs text-muted-foreground whitespace-nowrap shrink-0">
                          {getRelativeTime(story.savedAt)}
                        </span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <Button
                        size="sm"
                        onClick={() => handleContinue(story)}
                        /* 44px — 이전 h-9(36px)는 터치 타깃 최소치 미달이었다. */
                        className="h-11 px-3 rounded-xl bg-primary text-primary-foreground shadow-sm gap-1 text-xs sm:text-sm"
                      >
                        {/* Play(▶)는 미리보기 하단의 "읽어줄게"(ReadAloudPlayer)와 같은 그림이라
                            한 제품에서 ▶가 "소리내 읽기"와 "이어 만들기" 두 뜻으로 쓰였다.
                            이어하기는 재생이 아니라 **계속 쓰는** 일이므로 연필로 분리한다. */}
                        <PenLine className="w-4 h-4" aria-hidden />
                        {/* 라벨을 항상 보인다 — 이전 `hidden sm:inline`은 모바일에서 라벨을 없애
                            아이콘만 남겼다(라벨 없는 아이콘 버튼 = 접근성 안티패턴). */}
                        <span>이어하기</span>
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-11 w-11 rounded-xl">
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="rounded-xl">
                          <DropdownMenuItem
                            onClick={() => setPendingDelete({
                              title: story.storyTitle || '이야기',
                              localStoryId: story.id,
                              // ⚠️ dbStoryId를 **일부러 넘기지 않는다** (ADR-0012 개정).
                              // getOrCreateInProgressStory가 프로필의 최신 in-progress
                              // row를 무조건 재사용해, 여러 로컬 기록이 같은 row를
                              // 가리킬 수 있다. 그 상태로 DB row를 지우면 다른 이야기의
                              // 내용·그림이 함께 소멸한다. 진행중은 로컬 기록만 지운다.
                            })}
                            className="text-destructive focus:text-destructive gap-2"
                          >
                            <Trash2 className="w-4 h-4" />
                            삭제
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  {/*
                    진행바 — 카드 **폭 전체**를 쓴다.
                    글 칸 안(166px = 카드 폭의 46%)에 있을 땐 어중간하게 끊겨 보였고,
                    이 자리엔 "N월 N일 저장됨" 한 줄을 담은 41px 밴드(카드 높이의 30%)가 있었다.
                    가장 안 중요한 정보가 가장 큰 면적을 먹던 셈 — 날짜는 위 메타 줄로 옮겼다.
                    4~8세는 "7/10"을 못 읽어도 길이는 읽는다: 책이 자란 만큼이 그대로 보인다.
                  */}
                  <div
                    className="h-1.5 bg-muted/40"
                    role="progressbar"
                    aria-valuenow={Math.min(story.currentQuestion, totalQuestions(story))}
                    aria-valuemin={0}
                    aria-valuemax={totalQuestions(story)}
                    aria-label={`${story.storyTitle || '만드는 중인 이야기'} 진행도`}
                  >
                    <div
                      className="h-full bg-gradient-to-r from-hero-from to-hero-to transition-all"
                      style={{ width: `${Math.min(100, Math.round((story.currentQuestion / totalQuestions(story)) * 100))}%` }}
                    />
                  </div>
                </div>
              ))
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

            {isLoadingCompleted ? (
              <LibrarySkeleton />
            ) : completedStorybooks.length === 0 && paidInProgress.length === 0 ? (
              <EmptyState
                title="완성된 동화책이 없어요"
                description="이야기를 끝까지 완성하면 여기에 나타나요"
                onAction={() => navigate('/')}
                actionLabel="동화책 만들기"
              />
            ) : (
              completedStorybooks.map((book, idx) => (
                /* [S18 · 감사 E-1] 입고 연출 — 지난 방문 이후 새로 들어온 책만 1회
                   슬라이드 인 + 반짝(arrivedIds). 기존 책은 애니메이션 0(무연출 유지). */
                <m.div
                  key={book.id}
                  {...(arrivedIds.has(book.id)
                    ? {
                        initial: { opacity: 0, y: 18, scale: 0.94 },
                        animate: { opacity: 1, y: 0, scale: 1 },
                        transition: { type: 'spring' as const, stiffness: 280, damping: 20, delay: idx * 0.06 },
                      }
                    : {})}
                  className={cn(
                    'bg-card rounded-xl border border-border/60 transition-all',
                    arrivedIds.has(book.id) && 'ring-2 ring-primary/30',
                  )}
                >
                  <div className="flex items-center gap-3.5 p-4 sm:p-5">
                    {/* [S18] 표지 렌더 — coverUrl은 이미 로드되고 있었는데 아이콘만 보여
                        완성책이 파일 목록처럼 읽혔다(감사 E-1). 미보유·실패 시 기존 아이콘 폴백. */}
                    {/* 표지 자산은 1:1 정사각(imageGenerationConfig — "All storybook page/cover
                        images are 1:1 square"). 3:4 틀에 object-cover로 넣으면 좌우가 잘린다
                        (리뷰 실측: book-cover-*.webp 1024×1024) → aspect-square 유지. */}
                    <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-lg overflow-hidden bg-gradient-to-br from-secondary/15 to-mint/15 flex items-center justify-center flex-shrink-0 border border-border/50">
                      {book.coverUrl && !failedCovers.has(book.id) ? (
                        <img
                          src={book.coverUrl}
                          alt=""
                          className="h-full w-full object-cover"
                          loading="lazy"
                          onError={() => setFailedCovers((prev) => new Set(prev).add(book.id))}
                        />
                      ) : (
                        <BookOpen className="w-6 h-6 text-secondary-foreground" />
                      )}
                      {arrivedIds.has(book.id) && (
                        <span className="absolute inset-0 animate-shim bg-gradient-to-r from-transparent via-white/45 to-transparent bg-[length:200%_100%] motion-reduce:hidden" aria-hidden />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-foreground text-sm sm:text-base truncate">{book.title}</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">{book.pages}페이지 • 완성됨</p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(`/preview/${book.id}`, { state: FROM_LIBRARY })}
                        className="h-9 rounded-xl gap-1.5"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">읽기</span>
                      </Button>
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
                          <Button variant="ghost" size="icon" className="h-11 w-11 rounded-xl">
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
                  </div>
                </m.div>
              ))
            )}
          </div>
        )}
      </div>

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
    </div>
  );
};

/**
 * [S20 · 감사 P2 "가짜 빈 상태"] 조회 중 자리표시 — "없어요"와 "아직 모르겠어요"를
 * 시각적으로 구분한다. 카드 3장 골격만(문구 없음) — 로딩 문구는 곧 사라질 텍스트라
 * 읽히기 전에 없어지고, 골격은 "여기 무언가 온다"를 말없이 알린다.
 */
const LibrarySkeleton = () => (
  <div className="space-y-3" aria-hidden data-library-skeleton>
    {[0, 1, 2].map((i) => (
      <div key={i} className="bg-card rounded-xl border border-border/60 p-4 sm:p-5">
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-lg bg-muted/50 animate-pulse flex-shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-2/5 rounded bg-muted/50 animate-pulse" />
            <div className="h-3 w-1/4 rounded bg-muted/40 animate-pulse" />
          </div>
        </div>
      </div>
    ))}
  </div>
);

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
    <Mascot size={76} tone="warm" className="mb-5" />
    <h3 className="text-lg font-bold text-foreground mb-1.5">{title}</h3>
    <p className="text-sm text-muted-foreground mb-6">{description}</p>
    {/* 헤더 CTA와 같은 행동이므로 같은 생김새(variant="hero")를 쓴다 — 한 화면에 같은 일이 두 얼굴로 보이지 않게. */}
    <Button onClick={onAction} variant="hero" className="shadow-sm">
      <Plus className="w-4 h-4 mr-1.5" />
      {actionLabel}
    </Button>
  </div>
);

export default MyLibrary;
