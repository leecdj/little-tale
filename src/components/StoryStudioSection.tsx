import { useState } from 'react';
import { Character } from '@/lib/bookTypes';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Wand2, BookOpen as BookIcon } from 'lucide-react';

interface StoryStudioSectionProps {
  character: Character | null;
  title: string;
  storyPrompt: string;
  setStoryPrompt: (prompt: string) => void;
  generatedStory: string | null;
  setGeneratedStory: (story: string) => void;
}

// Mock story generation function
const generateStoryPreview = async (
  character: Character,
  title: string,
  prompt: string
): Promise<string> => {
  // Simulate API delay
  await new Promise((resolve) => setTimeout(resolve, 1500));

  return `**${title}**

옛날 옛적에, ${character.name}라는 ${character.traits[0]} ${
    character.type === 'child' ? '어린이' : 
    character.type === 'rabbit' ? '토끼' :
    character.type === 'cat' ? '고양이' :
    character.type === 'dog' ? '강아지' :
    character.type === 'fox' ? '여우' :
    character.type === 'bear' ? '곰' :
    character.type === 'lion' ? '사자' :
    character.type === 'dinosaur' ? '공룡' : 
    character.type === 'fairy' ? '요정' : '마법사'
  }가 살았어요.

${character.name}는 ${character.traits.slice(0, 2).join('하고 ')}했답니다.
${character.ability ? `그리고 ${character.ability}라는 특별한 능력이 있었어요!` : ''}

어느 날, ${character.name}는 ${prompt || '신나는 모험'}을 떠나게 되었어요...

*(이것은 미리보기 텍스트입니다. 실제로는 AI가 완전한 20페이지 분량의 이야기를 생성할 거예요!)*

---

**다음 페이지 미리보기:**

페이지 2: ${character.name}가 길을 나서다
페이지 3: 새로운 친구를 만나다
페이지 4: 첫 번째 도전에 맞닥뜨리다
...
페이지 20: 행복한 결말

---

*곧 전체 스토리 생성 기능이 추가될 예정입니다!*`;
};

export const StoryStudioSection = ({
  character,
  title,
  storyPrompt,
  setStoryPrompt,
  generatedStory,
  setGeneratedStory,
}: StoryStudioSectionProps) => {
  const [isGenerating, setIsGenerating] = useState(false);

  const handleGenerate = async () => {
    if (!character) return;

    setIsGenerating(true);
    try {
      const story = await generateStoryPreview(character, title, storyPrompt);
      setGeneratedStory(story);
    } catch (error) {
      console.error('Story generation failed:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  if (!character) return null;

  return (
    <section
      id="story-studio"
      className="py-16 px-4 bg-gradient-to-b from-background to-muted/20"
    >
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="text-center space-y-4">
          <h2 className="text-4xl font-bold flex items-center justify-center gap-2">
            <Wand2 className="w-8 h-8 text-primary" />
            이제 {character.name}의 이야기를 만들어봐요!
          </h2>
          <p className="text-lg text-muted-foreground">
            어떤 모험을 떠나볼까요?
          </p>
        </div>

        {/* Character Summary Card */}
        <Card className="bg-card/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle className="text-2xl">{title}</CardTitle>
            <CardDescription>주인공: {character.name}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <span className="font-medium text-muted-foreground">종류:</span>{' '}
                {character.type}
              </div>
              <div>
                <span className="font-medium text-muted-foreground">성격:</span>{' '}
                {character.traits.join(', ')}
              </div>
              {character.ability && (
                <div className="md:col-span-2">
                  <span className="font-medium text-muted-foreground">특별한 능력:</span>{' '}
                  {character.ability}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Story Prompt Input */}
        <Card>
          <CardHeader>
            <CardTitle>이야기의 시작</CardTitle>
            <CardDescription>
              어떤 이야기를 만들고 싶은지 알려주세요 (선택사항)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              placeholder="예: 마법의 숲에서 잃어버린 보물을 찾는 모험..."
              value={storyPrompt}
              onChange={(e) => setStoryPrompt(e.target.value)}
              rows={4}
              className="text-base resize-none"
            />
            <Button
              onClick={handleGenerate}
              disabled={isGenerating}
              size="lg"
              className="w-full text-lg h-14"
            >
              {isGenerating ? (
                <>
                  <div className="animate-spin mr-2">⏳</div>
                  이야기를 만들고 있어요...
                </>
              ) : (
                <>
                  <Wand2 className="mr-2 w-5 h-5" />
                  첫 페이지 만들기
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Generated Story Preview */}
        {generatedStory && (
          <Card className="bg-gradient-to-br from-primary/5 to-secondary/5 border-primary/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookIcon className="w-6 h-6 text-primary" />
                이야기 미리보기
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="prose prose-lg max-w-none whitespace-pre-wrap">
                {generatedStory}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </section>
  );
};
