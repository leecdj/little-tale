import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EmotionType, EMOTION_CONFIG } from '@/lib/emotionTypes';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Save, Cloud, CloudRain, Sun, CloudDrizzle, Snowflake, CloudLightning } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { SaveWithProfileModal } from '@/components/SaveWithProfileModal';
import { supabase } from '@/integrations/supabase/client';

export const TodayEmotionSection = () => {
  const [selectedEmotion, setSelectedEmotion] = useState<EmotionType | null>(null);
  const [childText, setChildText] = useState('');
  const [journalTitle, setJournalTitle] = useState('');
  const [selectedWeather, setSelectedWeather] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();
  const navigate = useNavigate();

  const weatherOptions = [
    { id: 'sunny', label: '맑음', icon: Sun, color: 'text-yellow-500' },
    { id: 'cloudy', label: '흐림', icon: Cloud, color: 'text-gray-500' },
    { id: 'rainy', label: '비', icon: CloudRain, color: 'text-blue-500' },
    { id: 'drizzle', label: '이슬비', icon: CloudDrizzle, color: 'text-cyan-500' },
    { id: 'snowy', label: '눈', icon: Snowflake, color: 'text-sky-300' },
    { id: 'stormy', label: '폭풍', icon: CloudLightning, color: 'text-purple-500' },
  ];

  const handleSaveClick = () => {
    // Validation
    if (!selectedEmotion || !childText.trim() || !journalTitle.trim() || !selectedWeather) {
      toast({
        title: '모든 항목을 입력해주세요',
        description: '제목, 날씨, 감정, 일기 내용을 모두 작성해주세요.',
        variant: 'destructive',
      });
      return;
    }

    // Check login
    if (!user) {
      sessionStorage.setItem('returnAfterLogin', '/emotion');
      navigate('/login');
      return;
    }

    setShowSaveModal(true);
  };

  const handleSaveToDatabase = async (profileId: string) => {
    setIsSaving(true);
    try {
      const { error } = await supabase.from('emotion_journals').insert({
        child_profile_id: profileId,
        title: journalTitle,
        emotion: selectedEmotion!,
        weather: selectedWeather!,
        content: childText,
        journal_date: new Date().toISOString().split('T')[0],
      });

      if (error) throw error;

      toast({
        title: '✨ 그림일기가 저장되었습니다!',
        description: '대시보드에서 언제든지 다시 볼 수 있어요.',
      });

      // Reset form
      setSelectedEmotion(null);
      setChildText('');
      setJournalTitle('');
      setSelectedWeather(null);
      setShowSaveModal(false);

      // Navigate to dashboard after a short delay
      setTimeout(() => {
        navigate('/dashboard');
      }, 1500);
    } catch (error) {
      console.error("Error saving journal:", error);
      toast({
        title: '저장 실패',
        description: '다시 시도해주세요.',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <Card className="p-8 rounded-3xl shadow-lg border-border/50 bg-card/95 backdrop-blur-sm min-h-[600px] flex flex-col">
        <h2 className="text-xl font-bold mb-6 text-foreground">
          오늘의 그림일기 🌈
        </h2>

        {/* Journal Header Info */}
        <div className="grid sm:grid-cols-2 gap-4 mb-6">
          {/* Title Input */}
          <div>
            <Label htmlFor="journal-title" className="text-sm font-medium mb-2 block">
              일기 제목
            </Label>
            <Input
              id="journal-title"
              value={journalTitle}
              onChange={(e) => setJournalTitle(e.target.value)}
              placeholder="오늘의 일기 제목을 입력하세요"
              className="rounded-xl"
            />
          </div>

          {/* Weather Selection */}
          <div>
            <Label className="text-sm font-medium mb-2 block">
              날씨
            </Label>
            <div className="grid grid-cols-3 gap-2">
              {weatherOptions.map((weather) => (
                <button
                  key={weather.id}
                  onClick={() => setSelectedWeather(weather.id)}
                  className={`
                    flex flex-col items-center justify-center p-3 rounded-xl transition-all
                    ${selectedWeather === weather.id 
                      ? 'bg-primary/10 border-2 border-primary shadow-md' 
                      : 'bg-muted/30 border-2 border-transparent hover:bg-muted/50'}
                  `}
                >
                  <weather.icon className={`w-6 h-6 ${weather.color}`} />
                  <span className="text-xs mt-1 text-foreground/70">{weather.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Emotion Selection */}
        <div className="mb-6">
          <Label className="text-sm font-medium mb-3 block">
            오늘의 기분은 어떠셨나요?
          </Label>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
            {(Object.keys(EMOTION_CONFIG) as EmotionType[]).map((emotion) => {
              const config = EMOTION_CONFIG[emotion];
              return (
                <button
                  key={emotion}
                  onClick={() => setSelectedEmotion(emotion)}
                  className={`
                    flex flex-col items-center justify-center p-4 rounded-2xl transition-all
                    ${selectedEmotion === emotion 
                      ? 'bg-primary/10 border-2 border-primary shadow-lg scale-105' 
                      : 'bg-muted/30 border-2 border-transparent hover:bg-muted/50 hover:scale-102'}
                  `}
                >
                  <span className="text-3xl mb-2">{config.emoji}</span>
                  <span className="text-xs text-foreground/70">{config.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Text Input Area */}
        <div className="flex-1 mb-6">
          <Label htmlFor="journal-text" className="text-sm font-medium mb-2 block">
            오늘 있었던 일을 자유롭게 적어보세요
          </Label>
          <Textarea
            id="journal-text"
            value={childText}
            onChange={(e) => setChildText(e.target.value)}
            placeholder="오늘 학교에서..."
            className="min-h-[200px] rounded-xl resize-none text-base"
          />
        </div>

        {/* Save Button */}
        <Button
          onClick={handleSaveClick}
          disabled={isSaving || !selectedEmotion || !childText.trim() || !journalTitle.trim() || !selectedWeather}
          className="w-full sm:w-auto sm:self-end rounded-xl px-8 py-6 text-lg gap-2"
          size="lg"
        >
          <Save className="w-5 h-5" />
          {isSaving ? '저장 중...' : '저장하기'}
        </Button>
      </Card>

      {/* Save with Profile Modal */}
      <SaveWithProfileModal
        open={showSaveModal}
        onOpenChange={setShowSaveModal}
        onSave={handleSaveToDatabase}
        title="그림일기를 저장할 작가를 선택하세요"
        description="어떤 작가의 일기로 저장할까요?"
        isSaving={isSaving}
      />
    </div>
  );
};
