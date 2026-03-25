import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Settings as SettingsIcon, LogOut } from 'lucide-react';
import { ProfileSelector } from '@/components/ProfileSelector';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAuth } from '@/hooks/useAuth';
import { useChildProfile } from '@/contexts/ChildProfileContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { BookOpen, Check, GripVertical, ChevronLeft, ChevronRight } from 'lucide-react';
import { EMOTION_CONFIG, EmotionType } from '@/lib/emotionTypes';
import { DndContext, closestCenter, DragEndEvent, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, useSortable, arrayMove, rectSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import useEmblaCarousel from 'embla-carousel-react';

interface EmotionJournal {
  id: string;
  title: string;
  emotion: string;
  weather: string;
  content: string;
  journal_date: string;
  created_at: string;
  is_published: boolean;
}

const COVER_DESIGNS = [
  { id: 1, name: '파스텔 드림', gradient: 'from-peach/30 via-lilac/20 to-mint/20', color: 'bg-gradient-to-br' },
  { id: 2, name: '햇살 가득', gradient: 'from-peach/40 via-peach/20 to-sky/20', color: 'bg-gradient-to-br' },
  { id: 3, name: '숲속 나들이', gradient: 'from-mint/40 via-mint/20 to-lilac/20', color: 'bg-gradient-to-br' },
  { id: 4, name: '바다 이야기', gradient: 'from-sky/40 via-sky/20 to-peach/20', color: 'bg-gradient-to-br' },
];

interface SortableJournalCardProps {
  journal: EmotionJournal;
  isSelected: boolean;
  selectedIndex: number;
  onToggle: (journalId: string) => void;
}

const SortableJournalCard = ({ journal, isSelected, selectedIndex, onToggle }: SortableJournalCardProps) => {
  const emotionConfig = EMOTION_CONFIG[journal.emotion as EmotionType];
  
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ 
    id: journal.id,
    disabled: !isSelected,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`
        relative text-left transition-all rounded-lg overflow-hidden
        ${isSelected 
          ? 'ring-2 ring-peach shadow-lg' 
          : 'ring-1 ring-border/30 hover:ring-peach/50 hover:scale-102'}
      `}
    >
      <button
        onClick={() => onToggle(journal.id)}
        className="w-full"
      >
        <div className="absolute top-2 left-2 z-10">
          <Checkbox
            checked={isSelected}
            className="bg-background h-4 w-4"
          />
        </div>
        {isSelected && (
          <>
            <div className="absolute top-2 right-2 z-10">
              <div className="bg-peach text-white rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold">
                {selectedIndex + 1}
              </div>
            </div>
            <div 
              className="absolute top-8 right-2 z-10 cursor-grab active:cursor-grabbing bg-background/80 rounded p-1"
              {...attributes}
              {...listeners}
            >
              <GripVertical className="w-4 h-4 text-muted-foreground" />
            </div>
          </>
        )}
        <div className={`p-3 bg-gradient-to-br ${emotionConfig?.color || 'from-background to-background'}`}>
          <div className="flex items-center justify-between mb-2 mt-4">
            <span className="text-xl">{emotionConfig?.emoji}</span>
          </div>
          <h3 className="font-semibold text-xs mb-1 line-clamp-1">{journal.title}</h3>
          <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">{journal.content}</p>
          <p className="text-xs text-muted-foreground/70 mt-1.5">
            {new Date(journal.journal_date).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' })}
          </p>
        </div>
      </button>
    </div>
  );
};


type FilterType = 'unpublished' | 'published' | 'all';

const CreateJournalBook = () => {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { activeProfile } = useChildProfile();
  const [allJournals, setAllJournals] = useState<EmotionJournal[]>([]);
  const [selectedJournals, setSelectedJournals] = useState<string[]>([]);
  const [selectedCover, setSelectedCover] = useState<number>(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [filter, setFilter] = useState<FilterType>('unpublished');
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  useEffect(() => {
    if (!emblaApi) return;

    const onSelect = () => {
      const index = emblaApi.selectedScrollSnap();
      setSelectedCover(COVER_DESIGNS[index].id);
    };

    emblaApi.on('select', onSelect);
    onSelect();

    return () => {
      emblaApi.off('select', onSelect);
    };
  }, [emblaApi]);

  const scrollPrev = () => emblaApi?.scrollPrev();
  const scrollNext = () => emblaApi?.scrollNext();

  // Filter journals based on selected filter
  const journals = allJournals.filter(journal => {
    if (filter === 'unpublished') return !journal.is_published;
    if (filter === 'published') return journal.is_published;
    return true; // 'all'
  });

  useEffect(() => {
    if (user && activeProfile) {
      loadUnpublishedJournals();
    }
  }, [user, activeProfile]);

  const loadUnpublishedJournals = async () => {
    if (!activeProfile) return;

    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('emotion_journals')
        .select('*')
        .eq('child_profile_id', activeProfile.id)
        .order('journal_date', { ascending: false });

      if (error) throw error;

      setAllJournals(data || []);
    } catch (error) {
      console.error('Error loading journals:', error);
      toast.error('그림일기를 불러오는데 실패했습니다');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    setLogoutDialogOpen(false);
    navigate('/');
  };

  const toggleJournalSelection = (journalId: string) => {
    // Check if journal is already published
    const journal = allJournals.find(j => j.id === journalId);
    if (journal?.is_published) {
      toast.error('이미 제작된 일기는 선택할 수 없습니다');
      return;
    }

    setSelectedJournals(prev => {
      if (prev.includes(journalId)) {
        return prev.filter(id => id !== journalId);
      } else {
        if (prev.length >= 10) {
          toast.error('최대 10개까지만 선택할 수 있습니다');
          return prev;
        }
        return [...prev, journalId];
      }
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setSelectedJournals((items) => {
        const oldIndex = items.indexOf(active.id as string);
        const newIndex = items.indexOf(over.id as string);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const handleCreateBook = async () => {
    if (selectedJournals.length !== 10) {
      toast.error('정확히 10개의 그림일기를 선택해주세요');
      return;
    }

    setIsCreating(true);
    try {
      // Update selected journals to mark as published
      const { error } = await supabase
        .from('emotion_journals')
        .update({ is_published: true })
        .in('id', selectedJournals);

      if (error) throw error;

      toast.success('✨ 실물 일기장 제작이 완료되었습니다!');
      
      // Navigate back to emotion page
      navigate('/emotion');
    } catch (error) {
      console.error('Error creating book:', error);
      toast.error('일기장 제작에 실패했습니다. 다시 시도해주세요.');
    } finally {
      setIsCreating(false);
    }
  };

  if (!user || !activeProfile) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-lilac/10 via-background to-mint/10 flex items-center justify-center p-4">
        <Card className="p-8 text-center max-w-md">
          <h2 className="text-2xl font-bold mb-4">로그인이 필요합니다</h2>
          <p className="text-muted-foreground mb-6">
            실물 일기장을 만들려면 먼저 로그인해주세요.
          </p>
          <Button onClick={() => navigate('/login')}>로그인하기</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-lilac/10 via-background to-mint/10">
      {/* Dashboard Navigation */}
      <nav className="sticky top-0 z-50 bg-card/95 backdrop-blur-md border-b border-border shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* Logo */}
            <button
              onClick={() => navigate('/')}
              className="flex items-center gap-2 group"
            >
              <BookOpen className="w-8 h-8 text-primary group-hover:scale-110 transition-transform" />
              <span className="text-2xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                Little Tale
              </span>
            </button>

            {/* Dashboard Nav Items */}
            <div className="hidden md:flex items-center gap-3">
              <ProfileSelector />
              
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSettingsOpen(true)}
                className="gap-2 rounded-full hover:bg-primary/10"
              >
                <SettingsIcon className="w-4 h-4" />
                <span>설정</span>
              </Button>

              <Button
                variant="ghost"
                size="sm"
                onClick={() => setLogoutDialogOpen(true)}
                className="rounded-full hover:bg-destructive/10"
              >
                <LogOut className="w-4 h-4" />
              </Button>
            </div>

            {/* Mobile Menu */}
            <div className="flex md:hidden items-center gap-2">
              <ProfileSelector />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSettingsOpen(true)}
              >
                <SettingsIcon className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </nav>

      <main className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="mb-6">
          <h1 className="text-2xl font-bold mb-2">실물 일기장 제작</h1>
          <p className="text-sm text-muted-foreground">
            소중한 그림일기를 실물 책으로 만들어보세요. 10개의 일기와 표지를 선택해주세요.
          </p>
        </div>

        <div className="grid lg:grid-cols-[320px_1fr] gap-6 mb-6">
          {/* Left: Cover Design Selection */}
          <Card className="p-5 border-border/30 h-fit">
            <Label className="text-base font-bold mb-4 block">표지 디자인</Label>
            <div className="relative">
              <div className="overflow-hidden rounded-xl shadow-sm" ref={emblaRef}>
                <div className="flex">
                  {COVER_DESIGNS.map((design) => (
                    <div key={design.id} className="flex-[0_0_100%] px-3">
                      <button
                        onClick={() => setSelectedCover(design.id)}
                        className={`
                          relative w-full aspect-[2/3] rounded-xl transition-all duration-300
                          ${design.color} ${design.gradient}
                          ${selectedCover === design.id 
                            ? 'ring-3 ring-peach shadow-2xl scale-[1.02]' 
                            : 'ring-1 ring-border/30 hover:ring-2 hover:ring-peach/50 hover:scale-[1.01]'}
                        `}
                      >
                        {selectedCover === design.id && (
                          <div className="absolute top-3 right-3 bg-peach text-white rounded-full p-2 shadow-lg animate-scale-in">
                            <Check className="w-5 h-5" strokeWidth={3} />
                          </div>
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
              
              {/* Carousel Navigation - Improved */}
              <Button
                variant="outline"
                size="icon"
                className="absolute -left-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-background shadow-lg border-2 hover:bg-background hover:scale-110 transition-all z-10"
                onClick={scrollPrev}
              >
                <ChevronLeft className="h-5 w-5" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="absolute -right-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-background shadow-lg border-2 hover:bg-background hover:scale-110 transition-all z-10"
                onClick={scrollNext}
              >
                <ChevronRight className="h-5 w-5" />
              </Button>
            </div>

            {/* Carousel Indicators - Improved */}
            <div className="flex justify-center gap-2 mt-5">
              {COVER_DESIGNS.map((design) => (
                <button
                  key={design.id}
                  onClick={() => {
                    setSelectedCover(design.id);
                    emblaApi?.scrollTo(design.id - 1);
                  }}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    selectedCover === design.id 
                      ? 'w-8 bg-peach shadow-md' 
                      : 'w-2 bg-border hover:bg-peach/50 hover:w-4'
                  }`}
                  aria-label={`표지 디자인 ${design.id}`}
                />
              ))}
            </div>
          </Card>

          {/* Right: Journal Selection */}
          <Card className="p-4 border-border/30">
            <div className="mb-4">
              <div className="flex items-center justify-between mb-3">
                <Label className="text-base font-bold">
                  그림일기 선택 ({selectedJournals.length}/10)
                </Label>
                {filter === 'unpublished' && allJournals.filter(j => !j.is_published).length < 10 && (
                  <p className="text-xs text-destructive">
                    미제작 일기 {10 - allJournals.filter(j => !j.is_published).length}개 더 필요해요
                  </p>
                )}
              </div>

              {/* Filter Buttons */}
              <div className="flex gap-2 mb-3">
                <Button
                  variant={filter === 'unpublished' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setFilter('unpublished')}
                  className={`h-8 ${filter === 'unpublished' ? 'bg-peach hover:bg-peach/90' : ''}`}
                >
                  미제작 ({allJournals.filter(j => !j.is_published).length})
                </Button>
                <Button
                  variant={filter === 'published' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setFilter('published')}
                  className={`h-8 ${filter === 'published' ? 'bg-peach hover:bg-peach/90' : ''}`}
                >
                  제작완료 ({allJournals.filter(j => j.is_published).length})
                </Button>
                <Button
                  variant={filter === 'all' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setFilter('all')}
                  className={`h-8 ${filter === 'all' ? 'bg-peach hover:bg-peach/90' : ''}`}
                >
                  전체 ({allJournals.length})
                </Button>
              </div>

              {selectedJournals.length > 0 && filter === 'unpublished' && (
                <p className="text-xs text-peach">
                  <GripVertical className="w-3 h-3 inline mr-1" />
                  드래그하여 일기 순서를 바꿀 수 있어요
                </p>
              )}
            </div>

          {isLoading ? (
            <div className="text-center py-8">
              <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">그림일기를 불러오는 중...</p>
            </div>
          ) : journals.length === 0 ? (
            <div className="text-center py-8">
              <BookOpen className="w-12 h-12 mx-auto mb-3 text-muted-foreground/50" />
              <h3 className="text-base font-bold mb-1.5">미제작 그림일기가 없어요</h3>
              <p className="text-sm text-muted-foreground mb-3">
                그림일기 페이지에서 새로운 일기를 작성해주세요!
              </p>
              <Button onClick={() => navigate('/emotion')} size="sm" className="bg-peach hover:bg-peach/90">그림일기 작성하기</Button>
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext items={selectedJournals} strategy={rectSortingStrategy}>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                  {journals.map((journal) => {
                    const isSelected = selectedJournals.includes(journal.id);
                    const selectedIndex = selectedJournals.indexOf(journal.id);
                    const isPublished = journal.is_published;

                    return (
                      <div key={journal.id} className="relative">
                        <SortableJournalCard
                          journal={journal}
                          isSelected={isSelected}
                          selectedIndex={selectedIndex}
                          onToggle={toggleJournalSelection}
                        />
                        {isPublished && (
                          <div className="absolute inset-0 bg-background/50 backdrop-blur-[1px] rounded-lg flex items-center justify-center pointer-events-none">
                            <div className="bg-background/90 px-3 py-1.5 rounded-full border border-border">
                              <p className="text-xs font-medium">제작완료</p>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </SortableContext>
            </DndContext>
          )}
          </Card>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3 justify-end">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/dashboard?tab=journals')}
            disabled={isCreating}
            className="rounded-lg h-9"
          >
            취소
          </Button>
          <Button
            size="sm"
            onClick={handleCreateBook}
            disabled={selectedJournals.length !== 10 || isCreating}
            className="gap-2 rounded-lg h-9 bg-peach hover:bg-peach/90"
          >
            <BookOpen className="w-4 h-4" />
            {isCreating ? '제작 중...' : '일기장 제작하기'}
          </Button>
        </div>
      </main>

      {/* Logout Dialog */}
      <AlertDialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>로그아웃</AlertDialogTitle>
            <AlertDialogDescription>
              정말 로그아웃하시겠습니까?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction onClick={handleLogout}>확인</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default CreateJournalBook;
