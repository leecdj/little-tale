import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Cloud, CloudRain, Sun, CloudDrizzle, Snowflake, CloudLightning, Heart, BookOpen, Calendar, Lock } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useChildProfile } from '@/contexts/ChildProfileContext';
import { ProfileSelector } from '@/components/ProfileSelector';
import { TopNav } from '@/components/TopNav';
import { EmotionType, EMOTION_CONFIG } from '@/lib/emotionTypes';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useAppNavigation } from '@/hooks/useNavigation';

interface EmotionJournal {
  id: string;
  title: string;
  emotion: string;
  weather: string;
  content: string;
  journal_date: string;
  image_url?: string;
  created_at: string;
  is_published?: boolean;
}

const EmotionPage = () => {
  const navigate = useNavigate();
  const { navigateTo } = useAppNavigation();
  const { user } = useAuth();
  const { activeProfile } = useChildProfile();
  const [selectedEmotion, setSelectedEmotion] = useState<EmotionType | null>(null);
  const [selectedWeather, setSelectedWeather] = useState<string | null>(null);
  const [content, setContent] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [journals, setJournals] = useState<EmotionJournal[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const weatherOptions = [
    { id: 'sunny', label: '맑음', icon: Sun, color: 'text-yellow-500' },
    { id: 'cloudy', label: '흐림', icon: Cloud, color: 'text-gray-500' },
    { id: 'rainy', label: '비', icon: CloudRain, color: 'text-blue-500' },
    { id: 'drizzle', label: '이슬비', icon: CloudDrizzle, color: 'text-cyan-500' },
    { id: 'snowy', label: '눈', icon: Snowflake, color: 'text-sky-300' },
    { id: 'stormy', label: '폭풍', icon: CloudLightning, color: 'text-purple-500' },
  ];

  useEffect(() => {
    if (user && activeProfile) {
      loadJournals();
    }
  }, [user, activeProfile]);

  const loadJournals = async () => {
    if (!activeProfile) return;

    try {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('emotion_journals')
        .select('*')
        .eq('child_profile_id', activeProfile.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      setJournals(data || []);
    } catch (error) {
      console.error('Error loading journals:', error);
      toast.error('그림일기를 불러오는데 실패했습니다');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    if (!user) {
      toast.error('로그인이 필요합니다');
      navigate('/login');
      return;
    }

    if (!activeProfile) {
      toast.error('작가 프로필을 선택해주세요');
      return;
    }

    if (!selectedEmotion || !selectedWeather || !content.trim()) {
      toast.error('날씨, 기분, 일기 내용을 모두 작성해주세요');
      return;
    }

    setIsSaving(true);
    try {
      const { error } = await supabase.from('emotion_journals').insert({
        child_profile_id: activeProfile.id,
        title: `${new Date().toLocaleDateString('ko-KR')} 그림일기`,
        emotion: selectedEmotion,
        weather: selectedWeather,
        content: content,
        journal_date: new Date().toISOString().split('T')[0],
      });

      if (error) throw error;

      toast.success('✨ 그림일기가 저장되었습니다!');
      
      // Reset form
      setSelectedEmotion(null);
      setSelectedWeather(null);
      setContent('');

      // Reload journals
      loadJournals();
    } catch (error) {
      console.error('Error saving journal:', error);
      toast.error('저장에 실패했습니다. 다시 시도해주세요.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleNavigate = (section: string) => {
    navigateTo(section);
  };

  const handleCreateBook = () => {
    if (!user || !activeProfile) {
      toast.error('로그인이 필요합니다');
      navigate('/login');
      return;
    }
    
    const unpublishedJournals = journals.filter(j => !j.is_published);
    if (unpublishedJournals.length < 10) {
      toast.error(`미제작 그림일기가 ${10 - unpublishedJournals.length}개 더 필요합니다`);
      return;
    }
    navigate('/emotion/create-book');
  };

  const isFormEnabled = user && activeProfile;

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-peach/8 to-lilac/8">
      {/* Top Navigation */}
      <TopNav onNavigate={handleNavigate} />

      <main className="container mx-auto px-4 pt-16 pb-10 max-w-5xl">
        {/* Journal Creation Card */}
        <Card className="w-full mx-auto bg-card/98 backdrop-blur-sm shadow-lg border border-border/50">
          <CardHeader className="pb-3 px-6 border-b border-border/30">
            <div className="flex items-center gap-2 mb-1">
              <Heart className="w-4 h-4 text-primary" />
            </div>
            <CardTitle className="text-2xl font-bold">
              오늘의 그림일기
            </CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              오늘 마음에 남은 순간을 그림으로 담아볼까요?
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4 px-6 py-4">
            {/* Login Required Message */}
            {!isFormEnabled && (
              <div className="bg-peach/10 border border-peach/30 rounded-lg p-4 mb-4">
                <div className="flex items-start gap-3">
                  <Lock className="w-5 h-5 text-peach mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-semibold text-foreground mb-1">
                      로그인이 필요해요
                    </p>
                    <p className="text-sm text-muted-foreground mb-3">
                      그림일기를 작성하려면 로그인이 필요합니다
                    </p>
                    <Button 
                      onClick={() => navigate('/login')} 
                      size="sm"
                      className="h-8"
                    >
                      로그인하러 가기
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Profile Selection */}
            {isFormEnabled && (
              <div className="flex items-center gap-3">
                <Label className="text-base font-semibold text-foreground whitespace-nowrap">작가 선택</Label>
                <ProfileSelector />
              </div>
            )}

            {/* Weather Selection */}
            <div className="space-y-2">
              <Label className="text-base font-semibold text-foreground">날씨</Label>
              <div className="flex gap-2">
                {weatherOptions.map((weather) => (
                  <button
                    key={weather.id}
                    onClick={() => isFormEnabled && setSelectedWeather(weather.id)}
                    disabled={!isFormEnabled}
                    className={`
                      flex-1 flex flex-col items-center justify-center p-2 rounded-lg transition-all border-2
                      ${!isFormEnabled ? 'opacity-50 cursor-not-allowed' : ''}
                      ${selectedWeather === weather.id 
                        ? 'bg-primary/10 border-primary shadow-md' 
                        : 'bg-muted/30 border-transparent hover:bg-muted/50'}
                    `}
                  >
                    <weather.icon className={`w-5 h-5 mb-1 ${weather.color}`} />
                    <span className="text-xs font-medium">{weather.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Emotion Selection */}
            <div className="space-y-2">
              <Label className="text-base font-semibold text-foreground">오늘의 기분은 어떠셨나요?</Label>
              <div className="flex gap-2">
                {(Object.keys(EMOTION_CONFIG) as EmotionType[]).map((emotion) => {
                  const config = EMOTION_CONFIG[emotion];
                  return (
                    <button
                      key={emotion}
                      onClick={() => isFormEnabled && setSelectedEmotion(emotion)}
                      disabled={!isFormEnabled}
                      className={`
                        flex-1 flex flex-col items-center justify-center p-2 rounded-lg transition-all border-2
                        ${!isFormEnabled ? 'opacity-50 cursor-not-allowed' : ''}
                        ${selectedEmotion === emotion 
                          ? 'bg-primary/10 border-primary shadow-md' 
                          : 'bg-muted/30 border-transparent hover:bg-muted/50'}
                      `}
                    >
                      <span className="text-xl mb-1">{config.emoji}</span>
                      <span className="text-xs font-medium">{config.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Text Input Area */}
            <div className="space-y-2">
              <Label htmlFor="journal-content" className="text-base font-semibold text-foreground">
                오늘 있었던 일을 자유롭게 적어보세요
              </Label>
              <Textarea
                id="journal-content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                disabled={!isFormEnabled}
                placeholder={isFormEnabled ? "오늘 학교에서 친구들과 재미있게 놀았어요..." : "로그인 후 작성할 수 있습니다"}
                className={`min-h-[140px] rounded-xl resize-none text-sm ${!isFormEnabled ? 'opacity-50 cursor-not-allowed' : ''}`}
              />
            </div>

            {/* Save Button */}
            <div className="flex justify-end pt-2">
              <Button
                onClick={handleSave}
                disabled={!isFormEnabled || isSaving || !selectedEmotion || !selectedWeather || !content.trim()}
                className="px-6 gap-2 h-9 text-sm"
                size="sm"
              >
                {!isFormEnabled ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    로그인 필요
                  </>
                ) : (
                  <>
                    <Heart className="w-3.5 h-3.5" />
                    {isSaving ? '저장 중...' : '그림 일기 만들기'}
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default EmotionPage;
