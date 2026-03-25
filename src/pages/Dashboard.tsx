/**
 * Dashboard Page - Enhanced with Child Profile Management
 * User's story collection with child profile management
 */

import { useState, useEffect, useMemo, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Plus, BookOpen, Home, Settings as SettingsIcon, User, Sparkles, Heart, Edit2, LogOut, ArrowUpDown, ChevronDown } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useChildProfile } from "@/contexts/ChildProfileContext";
import { ProfileSelector } from "@/components/ProfileSelector";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EMOTION_CONFIG } from "@/lib/emotionTypes";

const Dashboard = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, loading: authLoading, signOut } = useAuth();
  const { profiles, activeProfile, setActiveProfile, updateProfile, loading: profileLoading } = useChildProfile();
  const { toast } = useToast();
  
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<any>(null);
  const [editName, setEditName] = useState('');
  const [showAllStories, setShowAllStories] = useState(false);
  const [showAllJournals, setShowAllJournals] = useState(false);
  const [storySortBy, setStorySortBy] = useState<'latest' | 'oldest' | 'title'>('latest');
  const [journalSortBy, setJournalSortBy] = useState<'latest' | 'oldest'>('latest');
  
  const defaultTab = searchParams.get('tab') === 'journals' ? 'journals' : 'stories';

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/login');
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  if (authLoading || profileLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Sparkles className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const handleEditProfile = useCallback((profile: any) => {
    setEditingProfile(profile);
    setEditName(profile.name);
  }, []);

  const handleSaveEdit = useCallback(async () => {
    if (!editingProfile) return;

    try {
      await updateProfile(editingProfile.id, editName);
      toast({
        title: '프로필이 수정되었습니다',
        description: `${editName}님의 정보가 업데이트되었습니다.`
      });
      setEditingProfile(null);
    } catch (error) {
      toast({
        title: '수정 실패',
        variant: 'destructive'
      });
    }
  }, [editingProfile, editName, updateProfile, toast]);

  const handleLogout = useCallback(async () => {
    await signOut();
    setLogoutDialogOpen(false);
    navigate('/');
  }, [signOut, navigate]);

  // Sort stories based on selected sort option - moved data inside useMemo for stability
  const sortedStories = useMemo(() => {
    if (!activeProfile) return [];
    
    const stories = [
      {
        id: '1',
        title: `${activeProfile.name}의 우주 모험`,
        author: activeProfile.name,
        coverImage: '/characters/character-coco.png',
        status: 'completed' as const,
        date: '2024-01-15'
      },
      {
        id: '2',
        title: '마법의 숲 탐험',
        author: activeProfile.name,
        coverImage: '/characters/character-liri.png',
        status: 'in-progress' as const,
        date: '2024-01-14'
      },
      {
        id: '3',
        title: '바다 속 친구들',
        author: activeProfile.name,
        coverImage: '/characters/character-loony.png',
        status: 'completed' as const,
        date: '2024-01-13'
      },
      {
        id: '4',
        title: '하늘을 나는 꿈',
        author: activeProfile.name,
        coverImage: '/characters/character-milly.png',
        status: 'in-progress' as const,
        date: '2024-01-12'
      },
      {
        id: '5',
        title: '숲 속의 비밀',
        author: activeProfile.name,
        coverImage: '/characters/character-popo.png',
        status: 'completed' as const,
        date: '2024-01-11'
      },
      {
        id: '6',
        title: '별빛 여행',
        author: activeProfile.name,
        coverImage: '/characters/character-tubi.png',
        status: 'completed' as const,
        date: '2024-01-10'
      }
    ];
    
    switch (storySortBy) {
      case 'latest':
        return stories.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      case 'oldest':
        return stories.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      case 'title':
        return stories.sort((a, b) => a.title.localeCompare(b.title, 'ko'));
      default:
        return stories;
    }
  }, [activeProfile, storySortBy]);

  // Sort journals based on selected sort option - moved data inside useMemo for stability
  const sortedJournals = useMemo(() => {
    if (!activeProfile) return [];
    
    const journals = [
      {
        id: '1',
        author: activeProfile.name,
        title: '즐거운 소풍날',
        emotion: 'happy' as const,
        weather: 'sunny',
        image: '/characters/character-coco.png',
        content: '오늘은 정말 즐거운 하루였어요!',
        date: '2024-01-15'
      },
      {
        id: '2',
        author: activeProfile.name,
        title: '새로운 친구',
        emotion: 'excited' as const,
        weather: 'cloudy',
        image: '/characters/character-liri.png',
        content: '새로운 친구를 만났어요',
        date: '2024-01-14'
      },
      {
        id: '3',
        author: activeProfile.name,
        title: '비오는 날',
        emotion: 'sad' as const,
        weather: 'rainy',
        image: '/characters/character-loony.png',
        content: '비가 와서 밖에 못 나갔어요',
        date: '2024-01-13'
      },
      {
        id: '4',
        author: activeProfile.name,
        title: '생일 파티',
        emotion: 'loved' as const,
        weather: 'sunny',
        image: '/characters/character-milly.png',
        content: '친구들이 와서 즐거웠어요',
        date: '2024-01-12'
      },
      {
        id: '5',
        author: activeProfile.name,
        title: '학교 발표',
        emotion: 'proud' as const,
        weather: 'sunny',
        image: '/characters/character-popo.png',
        content: '발표를 잘해서 뿌듯해요',
        date: '2024-01-11'
      },
      {
        id: '6',
        author: activeProfile.name,
        title: '조용한 하루',
        emotion: 'tired' as const,
        weather: 'cloudy',
        image: '/characters/character-tubi.png',
        content: '오늘은 좀 피곤했어요',
        date: '2024-01-10'
      }
    ];
    
    switch (journalSortBy) {
      case 'latest':
        return journals.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      case 'oldest':
        return journals.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      default:
        return journals;
    }
  }, [activeProfile, journalSortBy]);

  const displayedStories = showAllStories ? sortedStories : sortedStories.slice(0, 4);
  const displayedJournals = showAllJournals ? sortedJournals : sortedJournals.slice(0, 4);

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

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Section */}
        <div className="mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold mb-2">
            안녕하세요, {activeProfile?.name || '작가'} 작가님!
          </h1>
          <p className="text-muted-foreground">
            오늘은 어떤 이야기를 만들어볼까요?
          </p>
        </div>

        {/* Quick Actions */}
        <div className="grid sm:grid-cols-2 gap-4 mb-8">
          <Card className="p-4 cursor-pointer hover:shadow-lg transition-shadow" onClick={() => navigate('/')}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-lilac flex items-center justify-center">
                <BookOpen className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="font-bold text-base">새 동화책 만들기</h3>
                <p className="text-xs text-muted-foreground">AI와 함께 이야기 만들기</p>
              </div>
            </div>
          </Card>

          <Card className="p-4 cursor-pointer hover:shadow-lg transition-shadow" onClick={() => navigate('/emotion')}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-lilac flex items-center justify-center">
                <Heart className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="font-bold text-base">그림일기 쓰기</h3>
                <p className="text-xs text-muted-foreground">오늘의 감정 기록하기</p>
              </div>
            </div>
          </Card>
        </div>

        {/* Content Tabs */}
        <Tabs defaultValue={defaultTab} className="space-y-6">
          <TabsList className="grid w-full max-w-md grid-cols-2 bg-peach/20">
            <TabsTrigger value="stories" className="gap-2">
              <BookOpen className="w-4 h-4" />
              동화책
            </TabsTrigger>
            <TabsTrigger value="journals" className="gap-2">
              <Heart className="w-4 h-4" />
              그림일기
            </TabsTrigger>
          </TabsList>

          <TabsContent value="stories" className="space-y-6">
            {sortedStories.length > 0 ? (
              <>
                {/* Sort Controls */}
                <div className="flex items-center justify-between">
                  <p className="text-sm text-muted-foreground">
                    총 {sortedStories.length}개의 동화책
                  </p>
                  <Select value={storySortBy} onValueChange={(value: 'latest' | 'oldest' | 'title') => setStorySortBy(value)}>
                    <SelectTrigger className="w-[140px] h-8 text-xs">
                      <div className="flex items-center gap-2">
                        <ArrowUpDown className="w-3.5 h-3.5" />
                        <SelectValue />
                      </div>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="latest">최신순</SelectItem>
                      <SelectItem value="oldest">오래된순</SelectItem>
                      <SelectItem value="title">제목순</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                  {displayedStories.map((story) => (
                    <Card 
                      key={story.id} 
                      className="group overflow-hidden hover:shadow-xl transition-all duration-300 cursor-pointer"
                      onClick={() => navigate(`/story/${story.id}`)}
                    >
                      <div className="aspect-square relative overflow-hidden bg-gradient-to-br from-primary/5 to-lilac/10">
                        <img
                          src={story.coverImage}
                          alt={story.title}
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                        />
                        <div className="absolute top-2 right-2">
                          <Badge 
                            variant={story.status === 'completed' ? 'default' : 'secondary'}
                            className={`text-xs font-semibold shadow-md ${story.status === 'completed' ? 'bg-peach/70 hover:bg-peach/80 text-white' : 'bg-secondary/70 hover:bg-secondary/80'}`}
                          >
                            {story.status === 'completed' ? '완성' : '작성중'}
                          </Badge>
                        </div>
                      </div>
                      <div className="p-4 space-y-2">
                        <h3 className="font-bold text-sm sm:text-base line-clamp-2 group-hover:text-primary transition-colors">
                          {story.title}
                        </h3>
                        <p className="text-xs text-muted-foreground">{story.date}</p>
                        {story.status === 'in-progress' ? (
                          <Button 
                            size="sm" 
                            variant="secondary" 
                            className="w-full h-7 text-xs bg-secondary/70 hover:bg-secondary/80"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/story/${story.id}`);
                            }}
                          >
                            이어쓰기
                          </Button>
                        ) : (
                          <Button 
                            size="sm" 
                            variant="default" 
                            className="w-full h-7 text-xs bg-peach/70 hover:bg-peach/80 text-white"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/story/${story.id}`);
                            }}
                          >
                            읽기
                          </Button>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
                
                {sortedStories.length > 4 && (
                  <div className="flex justify-center">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowAllStories(!showAllStories)}
                      className="gap-1.5 text-xs h-8"
                    >
                      {showAllStories ? '접기' : `더보기 (${sortedStories.length - 4}개 더)`}
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <Card className="p-12 text-center">
                <BookOpen className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground mb-4">아직 작성한 동화책이 없어요</p>
                <Button onClick={() => navigate('/')}>
                  <Plus className="w-4 h-4 mr-2" />
                  첫 동화책 만들기
                </Button>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="journals" className="space-y-6">
            {sortedJournals.length > 0 ? (
              <>
                {/* Sort Controls and Create Book Button */}
                <div className="flex items-center justify-between">
                  <p className="text-sm text-muted-foreground">
                    총 {sortedJournals.length}개의 그림일기
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      onClick={() => navigate('/emotion/create-book')}
                      size="sm"
                      className="gap-1.5 h-8 px-3 text-xs bg-peach/70 hover:bg-peach/80 text-white"
                    >
                      <Heart className="w-3.5 h-3.5" />
                      일기장 제작
                    </Button>
                    <Select value={journalSortBy} onValueChange={(value: 'latest' | 'oldest') => setJournalSortBy(value)}>
                      <SelectTrigger className="w-[140px] h-8 text-xs">
                        <div className="flex items-center gap-2">
                          <ArrowUpDown className="w-3.5 h-3.5" />
                          <SelectValue />
                        </div>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="latest">최신순</SelectItem>
                        <SelectItem value="oldest">오래된순</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                  {displayedJournals.map((journal) => {
                    const emotionConfig = EMOTION_CONFIG[journal.emotion];
                    const weatherEmoji = journal.weather === 'sunny' ? '☀️' : journal.weather === 'rainy' ? '🌧️' : '☁️';
                    
                    return (
                      <Card key={journal.id} className="group overflow-hidden hover:shadow-xl transition-all duration-300 cursor-pointer">
                        <div className="aspect-square relative overflow-hidden bg-gradient-to-br from-primary/5 to-lilac/10">
                          <img
                            src={journal.image}
                            alt={journal.title}
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                          />
                        </div>
                        <div className="p-4 space-y-2">
                          <h3 className="font-bold text-sm sm:text-base line-clamp-1 group-hover:text-primary transition-colors">
                            {journal.title}
                          </h3>
                          <p className="text-xs text-muted-foreground">{journal.date}</p>
                          <div className="flex items-center gap-2 text-xs">
                            <span className="flex items-center gap-1">
                              {weatherEmoji} {journal.weather === 'sunny' ? '맑음' : journal.weather === 'rainy' ? '비' : '흐림'}
                            </span>
                            <span className="text-muted-foreground">•</span>
                            <span className="flex items-center gap-1">
                              {emotionConfig.emoji} {emotionConfig.label}
                            </span>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
                
                {sortedJournals.length > 4 && (
                  <div className="flex justify-center">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowAllJournals(!showAllJournals)}
                      className="gap-1.5 text-xs h-8"
                    >
                      {showAllJournals ? '접기' : `더보기 (${sortedJournals.length - 4}개 더)`}
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <Card className="p-12 text-center">
                <Heart className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground mb-4">아직 작성한 그림일기가 없어요</p>
                <Button onClick={() => navigate('/emotion')}>
                  <Plus className="w-4 h-4 mr-2" />
                  첫 그림일기 쓰기
                </Button>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>


      {/* Edit Profile Dialog */}
      <Dialog open={!!editingProfile} onOpenChange={() => setEditingProfile(null)}>
        <DialogContent className="bg-card">
          <DialogHeader>
            <DialogTitle>프로필 수정</DialogTitle>
            <DialogDescription>
              아이의 정보를 수정해주세요
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
          <div>
            <Label htmlFor="edit-name">작가명</Label>
            <Input
              id="edit-name"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
            />
          </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingProfile(null)}>
              취소
            </Button>
            <Button onClick={handleSaveEdit}>
              저장
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Settings Sheet */}
      <Sheet open={settingsOpen} onOpenChange={setSettingsOpen}>
        <SheetContent side="right" className="w-full sm:max-w-xl overflow-y-auto bg-background">
          <SheetHeader className="border-b border-border pb-4 mb-6">
            <SheetTitle className="text-2xl font-bold text-foreground">설정</SheetTitle>
            <SheetDescription className="text-muted-foreground">
              리틀테일 앱 설정을 관리하세요
            </SheetDescription>
          </SheetHeader>

          <Tabs defaultValue="subscription" className="w-full">
            <TabsList className="grid w-full grid-cols-4 mb-4 h-9 bg-peach/10">
              <TabsTrigger value="subscription" className="text-xs data-[state=active]:bg-peach/20">구독</TabsTrigger>
              <TabsTrigger value="profile" className="text-xs data-[state=active]:bg-peach/20">프로필</TabsTrigger>
              <TabsTrigger value="content" className="text-xs data-[state=active]:bg-peach/20">콘텐츠</TabsTrigger>
              <TabsTrigger value="account" className="text-xs data-[state=active]:bg-peach/20">계정</TabsTrigger>
            </TabsList>

            {/* 구독 관리 */}
            <TabsContent value="subscription" className="space-y-3">
              <Card className="bg-card border-border/30">
                <div className="p-4">
                  <h3 className="font-bold mb-2 text-base text-card-foreground">현재 플랜</h3>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm text-card-foreground">무료 체험</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        더 많은 기능을 이용하려면 구독하세요
                      </p>
                    </div>
                    <Button onClick={() => navigate('/checkout')} size="sm" className="rounded-lg h-8 bg-peach hover:bg-peach/90">
                      업그레이드
                    </Button>
                  </div>
                </div>
              </Card>

              <Card className="bg-card border-border/30">
                <div className="p-4">
                  <h3 className="font-bold mb-3 text-base text-card-foreground">사용량</h3>
                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-sm mb-2">
                        <span className="font-medium text-card-foreground">이번 달 동화책</span>
                        <span className="text-muted-foreground">0 / 무제한</span>
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-sm mb-2">
                        <span className="font-medium text-card-foreground">이번 달 그림일기</span>
                        <span className="text-muted-foreground">0 / 무제한</span>
                      </div>
                    </div>
                  </div>
                </div>
              </Card>
            </TabsContent>

            {/* 프로필 관리 */}
            <TabsContent value="profile" className="space-y-3">
              <Card className="bg-card border-border/30">
                <div className="p-4">
                  <h3 className="font-bold mb-2 text-base text-card-foreground">작가 프로필 관리</h3>
                  <p className="text-xs text-muted-foreground mb-3">
                    작가의 이름을 수정할 수 있습니다. 이름은 언제든지 바꿀 수 있어요.
                  </p>
                  <div className="space-y-2">
                    {profiles.map((profile) => (
                      <Card key={profile.id} className="bg-background border-border/30">
                        <div className="p-3">
                          <div className="flex items-center justify-between">
                            <div>
                              <h4 className="font-semibold text-sm text-foreground">{profile.name}</h4>
                              {profile.is_active && (
                                <Badge variant="secondary" className="mt-1 text-xs h-5">
                                  현재 선택됨
                                </Badge>
                              )}
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 hover:bg-primary/10"
                              onClick={() => handleEditProfile(profile)}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                </div>
              </Card>
            </TabsContent>

            {/* 콘텐츠 설정 */}
            <TabsContent value="content" className="space-y-3">
              <Card className="bg-card border-border/30">
                <div className="p-4">
                  <h3 className="font-bold mb-3 text-base text-card-foreground">콘텐츠 필터</h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-xs text-card-foreground">연령 적합성 필터</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          아이 연령에 맞는 콘텐츠만 표시
                        </p>
                      </div>
                      <Select defaultValue="all">
                        <SelectTrigger className="w-24 h-8 text-xs rounded-lg">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">전체</SelectItem>
                          <SelectItem value="3-5">3-5세</SelectItem>
                          <SelectItem value="6-8">6-8세</SelectItem>
                          <SelectItem value="9-12">9-12세</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              </Card>

              <Card className="bg-card border-border/30">
                <div className="p-4">
                  <h3 className="font-bold mb-3 text-base text-card-foreground">알림 설정</h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-xs text-card-foreground">새 콘텐츠 알림</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          새로운 테마와 캐릭터 업데이트 알림
                        </p>
                      </div>
                      <input type="checkbox" defaultChecked className="w-4 h-4 accent-primary" />
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-xs text-card-foreground">일일 창작 리마인더</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          매일 동화책/일기 작성 알림
                        </p>
                      </div>
                      <input type="checkbox" defaultChecked className="w-4 h-4 accent-primary" />
                    </div>
                  </div>
                </div>
              </Card>

              <Card className="bg-card border-border/30">
                <div className="p-4">
                  <h3 className="font-bold mb-3 text-base text-card-foreground">작품 저장</h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-xs text-card-foreground">자동 저장</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          작품 자동 저장 기능
                        </p>
                      </div>
                      <input type="checkbox" defaultChecked className="w-4 h-4 accent-primary" />
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-xs text-card-foreground">클라우드 백업</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          모든 작품 클라우드에 자동 백업
                        </p>
                      </div>
                      <input type="checkbox" defaultChecked className="w-4 h-4 accent-primary" />
                    </div>
                  </div>
                </div>
              </Card>
            </TabsContent>

            {/* 계정 설정 */}
            <TabsContent value="account" className="space-y-3">
              <Card className="bg-card border-border/30">
                <div className="p-4">
                  <h3 className="font-bold mb-3 text-base text-card-foreground">계정 정보</h3>
                  <div className="space-y-1.5">
                    <div>
                      <p className="text-xs text-muted-foreground mb-0.5">이메일</p>
                      <p className="font-medium text-sm text-card-foreground">{user?.email}</p>
                    </div>
                  </div>
                </div>
              </Card>

              <Card className="bg-card border-border/30">
                <div className="p-4">
                  <h3 className="font-bold mb-2 text-base text-card-foreground">개인정보 설정</h3>
                  <div className="space-y-1.5">
                    <Button variant="outline" size="sm" className="w-full justify-start rounded-lg text-xs">
                      비밀번호 변경
                    </Button>
                    <Button variant="outline" size="sm" className="w-full justify-start rounded-lg text-xs">
                      이메일 변경
                    </Button>
                  </div>
                </div>
              </Card>

              <Card className="bg-card border-border/30">
                <div className="p-4">
                  <h3 className="font-bold mb-2 text-base text-card-foreground">고객 지원</h3>
                  <div className="space-y-1.5">
                    <Button variant="outline" size="sm" className="w-full justify-start rounded-lg text-xs">
                      도움말 센터
                    </Button>
                    <Button variant="outline" size="sm" className="w-full justify-start rounded-lg text-xs">
                      문의하기
                    </Button>
                    <Button variant="outline" size="sm" className="w-full justify-start rounded-lg text-xs">
                      약관 및 정책
                    </Button>
                  </div>
                </div>
              </Card>

              <Card className="bg-peach/10 border-peach/30">
                <div className="p-4">
                  <h3 className="font-bold mb-2 text-base text-card-foreground">계정 관리</h3>
                  <Button 
                    variant="default"
                    size="sm"
                    className="w-full rounded-lg h-8 bg-peach hover:bg-peach/90"
                    onClick={() => setLogoutDialogOpen(true)}
                  >
                    로그아웃
                  </Button>
                </div>
              </Card>
            </TabsContent>
          </Tabs>
        </SheetContent>
      </Sheet>
      
      {/* Logout Confirmation Dialog */}
      <AlertDialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">로그아웃 하시겠어요?</AlertDialogTitle>
            <AlertDialogDescription className="text-sm">
              정말 로그아웃 하시겠습니까? 저장하지 않은 내용이 있다면 먼저 저장해주세요.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-lg h-9">취소</AlertDialogCancel>
            <AlertDialogAction onClick={handleLogout} className="rounded-lg h-9 bg-peach hover:bg-peach/90">로그아웃</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Dashboard;
