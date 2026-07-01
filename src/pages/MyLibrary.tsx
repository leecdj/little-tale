/**
 * My Library — 내 동화책 목록
 * 저장된 진행 중/완성된 이야기 관리
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { TopNav } from '@/components/TopNav';
import { Button } from '@/components/ui/button';
import { useAppNavigation } from '@/hooks/useNavigation';
import { getSavedStories, deleteSavedStory, SavedStory } from '@/lib/storyStorage';
import { supabase } from '@/integrations/supabase/client';
import { GUIDED_STORY_QUESTION_COUNT, ENABLE_PHYSICAL_GOODS } from '@/lib/storyConstants';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  BookOpen, Plus, Trash2, Clock, CheckCircle2,
  MoreVertical, Play, Package
} from 'lucide-react';
import {
  DropdownMenu, DropdownMenuContent,
  DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const MyLibrary = () => {
  const navigate = useNavigate();
  const { navigateTo } = useAppNavigation();
  const { toast } = useToast();
  const [stories, setStories] = useState<SavedStory[]>([]);
  const [completedStorybooks, setCompletedStorybooks] = useState<{ id: string; title: string; pages: number; coverUrl: string | null }[]>([]);
  const [activeTab, setActiveTab] = useState<'in-progress' | 'completed'>('in-progress');

  useEffect(() => {
    void loadStories();
  }, []);

  const loadStories = async () => {
    const saved = getSavedStories();
    setStories(saved);

    // Phase 3C: 완성책을 DB에서 조회 (계정 책장 — 저장된 이미지 URL 포함)
    const profileId = localStorage.getItem('anon_child_profile_id');
    if (profileId) {
      const { data } = await supabase
        .from('stories')
        .select('id, final_title, title, pages, cover_image_url, last_saved_at')
        .eq('child_profile_id', profileId)
        .eq('status', 'completed')
        .order('last_saved_at', { ascending: false });
      setCompletedStorybooks((data || []).map((s) => ({
        id: s.id,
        title: s.final_title || s.title || '나만의 동화책',
        pages: Array.isArray(s.pages) ? (s.pages as unknown[]).length : 0,
        coverUrl: s.cover_image_url,
      })));
    }
  };

  const handleDelete = (id: string) => {
    deleteSavedStory(id);
    setStories(prev => prev.filter(s => s.id !== id));
    toast({ title: '삭제되었습니다' });
  };

  const handleContinue = (story: SavedStory) => {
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

  const getCharacterEmoji = (story: SavedStory) => {
    const type = story.customCharacter?.type || '';
    const map: Record<string, string> = {
      child: '🧒', rabbit: '🐰', cat: '🐱', dog: '🐶',
      fox: '🦊', bear: '🐻', lion: '🦁', dinosaur: '🦖',
      fairy: '🧚', wizard: '🧙',
    };
    return map[type] || '✨';
  };

  const inProgressCount = stories.length;
  const completedCount = completedStorybooks.length;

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
          <Button
            onClick={() => navigate('/')}
            className="bg-gradient-to-r from-primary to-peach text-primary-foreground shadow-sm"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            <span className="hidden sm:inline">새 동화책</span>
            <span className="sm:hidden">만들기</span>
          </Button>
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
            {stories.length === 0 ? (
              <EmptyState
                emoji="📝"
                title="진행 중인 이야기가 없어요"
                description="새 동화책을 만들어보세요!"
                onAction={() => navigate('/')}
                actionLabel="동화책 만들기"
              />
            ) : (
              stories.map((story) => (
                <div
                  key={story.id}
                  className="bg-card rounded-xl border border-border/60  hover: transition-all overflow-hidden"
                >
                  <div className="flex items-center gap-3.5 p-4 sm:p-5">
                    {/* Character Avatar */}
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-gradient-to-br from-primary/10 to-lilac/10 flex items-center justify-center text-2xl sm:text-3xl flex-shrink-0">
                      {getCharacterEmoji(story)}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-foreground text-sm sm:text-base truncate">
                        {String(story.storyTitle || story.character?.name || '새 이야기')}
                      </h3>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs text-muted-foreground">
                          {String(story.character?.name ?? '')}
                        </span>
                        <span className="text-muted-foreground/30">•</span>
                        <span className="text-xs text-muted-foreground">
                          {story.currentQuestion}/{GUIDED_STORY_QUESTION_COUNT} 질문
                        </span>
                      </div>
                      {/* Progress bar */}
                      <div className="mt-2 h-1.5 bg-muted/40 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-primary to-peach rounded-full transition-all"
                          style={{ width: `${Math.round((story.currentQuestion / GUIDED_STORY_QUESTION_COUNT) * 100)}%` }}
                        />
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <Button
                        size="sm"
                        onClick={() => handleContinue(story)}
                        className="h-9 px-3 rounded-xl bg-primary text-primary-foreground shadow-sm gap-1"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">이어하기</span>
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-9 w-9 rounded-xl">
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="rounded-xl">
                          <DropdownMenuItem
                            onClick={() => handleDelete(story.id)}
                            className="text-destructive focus:text-destructive gap-2"
                          >
                            <Trash2 className="w-4 h-4" />
                            삭제
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="px-4 sm:px-5 py-2 bg-muted/20 border-t border-border/30">
                    <span className="text-[11px] text-muted-foreground">
                      {getRelativeTime(story.savedAt)} 저장됨
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Completed Stories */}
        {activeTab === 'completed' && (
          <div className="space-y-3">
            {completedStorybooks.length === 0 ? (
              <EmptyState
                emoji="📖"
                title="완성된 동화책이 없어요"
                description="이야기를 끝까지 완성하면 여기에 나타나요"
                onAction={() => navigate('/')}
                actionLabel="동화책 만들기"
              />
            ) : (
              completedStorybooks.map((book) => (
                <div
                  key={book.id}
                  className="bg-card rounded-xl border border-border/60  hover: transition-all"
                >
                  <div className="flex items-center gap-3.5 p-4 sm:p-5">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-gradient-to-br from-secondary/15 to-mint/15 flex items-center justify-center flex-shrink-0">
                      <BookOpen className="w-6 h-6 text-secondary-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-foreground text-sm sm:text-base truncate">{book.title}</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">{book.pages}페이지 • 완성됨</p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(`/preview/${book.id}`)}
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
                        className="h-9 rounded-xl bg-gradient-to-r from-primary to-peach text-primary-foreground shadow-sm gap-1.5"
                      >
                        <Package className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">주문하기</span>
                      </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const EmptyState = ({
  emoji, title, description, onAction, actionLabel,
}: {
  emoji: string; title: string; description: string;
  onAction: () => void; actionLabel: string;
}) => (
  <div className="text-center py-16 sm:py-20">
    <div className="text-5xl mb-4">{emoji}</div>
    <h3 className="text-lg font-bold text-foreground mb-1.5">{title}</h3>
    <p className="text-sm text-muted-foreground mb-6">{description}</p>
    <Button onClick={onAction} className="bg-primary text-primary-foreground shadow-sm">
      <Plus className="w-4 h-4 mr-1.5" />
      {actionLabel}
    </Button>
  </div>
);

export default MyLibrary;
