import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChatBubble } from "@/components/ChatBubble";
import { ChoiceButtons } from "@/components/ChoiceButtons";
import { LoadingAnimation } from "@/components/LoadingAnimation";
import { ArrowLeft, Send, Lightbulb, Save, BookOpen, FolderOpen, Mail, Package, CheckCircle2 } from "lucide-react";
import bookMockup from "@/assets/book-mockup.jpg";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import * as React from "react";
import { useToast } from "@/hooks/use-toast";
import { builtInCharacters, BuiltInCharacter } from "@/lib/characterModels";
import { Character } from "@/lib/bookTypes";
import { Progress } from "@/components/ui/progress";
import { Card } from "@/components/ui/card";
import { saveStory, updateSavedStory, SavedStory } from "@/lib/storyStorage";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

interface Message {
  text: string;
  isAI: boolean;
  showPraise?: boolean;
}

// Convert custom Character to BuiltInCharacter format
const convertToBuiltInCharacter = (character: Character, title: string, theme: string): BuiltInCharacter => {
  const typeDescriptions: Record<string, string> = {
    'child': '어린이',
    'animal': '동물',
    'dinosaur': '공룡',
    'fairy': '요정',
    'robot': '로봇',
    'wizard': '마법사',
  };

  return {
    id: 'custom' as any,
    name: character.name,
    description: `${typeDescriptions[character.type]} 친구`,
    color: 'from-primary to-secondary',
    emoji: '✨',
    imageUrl: character.avatarImageUrl,
    intro: `${character.name}는 ${character.traits.join(', ')} 성격을 가진 ${typeDescriptions[character.type]}이에요.${character.ability ? ` ${character.ability}라는 특별한 능력이 있어요!` : ''}`,
    personality: character.traits.join(', '),
    dream: `${theme} 이야기 속에서 멋진 모험을 하고 싶어요!`,
    likes: '새로운 모험, 친구들과 놀기, 재미있는 이야기',
  };
};

const StoryStudio = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const characterId = searchParams.get('character');
  
  // Get character from location state (custom) or builtInCharacters
  const customCharacter = location.state?.character as Character | undefined;
  const storyTitle = location.state?.title as string | undefined;
  const storyTheme = location.state?.theme as string | undefined;
  const storyLanguage = location.state?.language as string | undefined;
  const storyLevel = location.state?.level as string | undefined;
  
  // Check if returning from checkout with payment
  useEffect(() => {
    if (location.state?.hasPaid) {
      setHasPaid(true);
      sessionStorage.setItem('hasPaid', 'true');
      
      // Restore story state and continue conversation
      const saved = sessionStorage.getItem('storyInProgress');
      if (saved) {
        try {
          const data = JSON.parse(saved);
          if (data.messages) setMessages(data.messages);
          if (data.currentQuestion) setCurrentQuestion(data.currentQuestion);
          if (data.answers) setAnswers(data.answers);
          setIsLoading(false);
          
          // Resume: generate next question after payment
          setTimeout(() => {
            resumeAfterPayment(data);
          }, 500);
        } catch (e) {
          console.error('Failed to restore story:', e);
        }
      }
    }
  }, [location.state?.hasPaid]);
  
  const character: BuiltInCharacter | null = customCharacter 
    ? convertToBuiltInCharacter(customCharacter, storyTitle || '', storyTheme || '')
    : (characterId ? builtInCharacters.find(c => c.id === characterId) || null : null);
  
  const [messages, setMessages] = useState<Message[]>([]);
  const [userInput, setUserInput] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [currentQuestion, setCurrentQuestion] = useState(1);
  const [hints, setHints] = useState<string[]>([]);
  const [showHints, setShowHints] = useState(false);
  const [currentStoryId, setCurrentStoryId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Array<{ question: string; answer: string }>>([]);
  const [showTitleSelection, setShowTitleSelection] = useState(false);
  const [storySummary, setStorySummary] = useState('');
  const [titleSuggestions, setTitleSuggestions] = useState<string[]>([]);
  const [selectedTitle, setSelectedTitle] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  // v4.0: Enhanced summary data
  const [factPack, setFactPack] = useState<any>(null);
  const [outline20, setOutline20] = useState<any[]>([]);
  const [storyBible, setStoryBible] = useState<any>(null);
  const [consistencyChecks, setConsistencyChecks] = useState<any>(null);
  const [showPaymentPrompt, setShowPaymentPrompt] = useState(false);
  const [hasPaid, setHasPaid] = useState(() => sessionStorage.getItem('hasPaid') === 'true');
  const totalQuestions = 20;
  const freeQuestionLimit = 5;

  // Resume conversation after returning from payment
  const resumeAfterPayment = async (data: any) => {
    if (!character) return;
    const nextQ = (data.currentQuestion || freeQuestionLimit) + 1;
    setIsLoading(true);
    try {
      const previousAnswers = (data.messages || [])
        .filter((_: any, idx: number) => idx % 2 === 0)
        .map((aiMsg: any, idx: number) => ({
          question: aiMsg.text,
          answer: (data.messages || [])[idx * 2 + 1]?.text || '',
        }));

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/story-questions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            previousAnswers,
            currentQuestionNumber: nextQ,
            totalQuestions,
            character: {
              id: character.id,
              name: character.name,
              description: character.description,
              personality: character.personality,
              dream: character.dream,
            },
            storyLevel: storyLevel || 'sprout',
          }),
        }
      );

      if (response.ok) {
        const responseData = await response.json();
        setMessages(prev => [...prev, {
          text: `결제 감사합니다! 🎉 이야기를 계속 만들어볼까요?\n\n${responseData.question}`,
          isAI: true,
        }]);
        setCurrentQuestion(nextQ);
      }
    } catch (error) {
      console.error('Error resuming story:', error);
      setMessages(prev => [...prev, {
        text: '결제 감사합니다! 🎉 이야기를 계속 이어가볼까요? 다음 답변을 입력해주세요!',
        isAI: true,
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  // Generate first question on mount
  const generateFirstQuestion = async () => {
    if (!character) {
      toast({
        title: "캐릭터를 찾을 수 없습니다",
        description: "캐릭터를 먼저 선택해주세요.",
        variant: "destructive",
      });
      navigate('/');
      return;
    }

    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/story-questions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            previousAnswers: [],
            currentQuestionNumber: 1,
            totalQuestions,
            character: {
              id: character.id,
              name: character.name,
              description: character.description,
              personality: character.personality,
              dream: character.dream,
              traits: customCharacter?.traits,
              ability: customCharacter?.ability,
            },
            storyTitle: storyTitle,
            storyTheme: storyTheme,
            storyLevel: storyLevel || 'sprout',
          }),
        }
      );

      if (!response.ok) {
        if (response.status === 429) {
          toast({
            title: "잠시만 기다려주세요",
            description: "요청이 너무 많습니다. 잠시 후 다시 시도해주세요.",
            variant: "destructive",
          });
          setMessages([{
            text: `안녕! 나는 ${character.name}야! 🌟 ${character.description}인 나와 함께 멋진 모험을 만들어보자! 어떤 일이 일어났으면 좋겠니?`,
            isAI: true,
          }]);
          return;
        }
        
        if (response.status === 402) {
          toast({
            title: "AI 크레딧 부족",
            description: "AI 기능을 사용하려면 크레딧이 필요합니다. Settings → Workspace → Usage에서 크레딧을 충전해주세요.",
            variant: "destructive",
            duration: 7000,
          });
          setMessages([{
            text: `안녕! 나는 ${character.name}야! 🌟 ${character.description}인 나와 함께 멋진 모험을 만들어보자! 어떤 일이 일어났으면 좋겠니?`,
            isAI: true,
          }]);
          return;
        }
        
        throw new Error("Failed to generate first question");
      }

      const data = await response.json();
      setMessages([{ text: data.question, isAI: true }]);
    } catch (error) {
      console.error("Error generating first question:", error);
      setMessages([{
        text: `안녕! 나는 ${character.name}야! 🌟 ${character.description}인 나와 함께 멋진 모험을 만들어보자! 어떤 일이 일어났으면 좋겠니?`,
        isAI: true,
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  React.useEffect(() => {
    generateFirstQuestion();
  }, []);

  const handleChoiceSelect = (choice: string) => {
    setShowHints(false);
    handleSendMessage(choice);
  };

  const handleSendMessage = async (message?: string) => {
    const textToSend = message || userInput;
    if (!textToSend.trim()) return;


    // Get the current question text from last AI message
    const lastAIMessage = messages[messages.length - 1];
    if (lastAIMessage && lastAIMessage.isAI) {
      // Save the Q&A pair
      setAnswers(prev => [...prev, {
        question: lastAIMessage.text,
        answer: textToSend,
      }]);
    }

    // Add user message with praise effect
    const userMessage = { text: textToSend, isAI: false, showPraise: true };
    setMessages((prev) => [...prev, userMessage]);
    setUserInput("");
    setShowHints(false);
    setHints([]);
    setIsLoading(true);

    try {
      const nextQuestion = currentQuestion + 1;

      // Show payment prompt after 5th answer if not paid
      if (nextQuestion > freeQuestionLimit && !hasPaid) {
        setShowPaymentPrompt(true);
        setIsLoading(false);
        return;
      }
      
      if (nextQuestion > totalQuestions) {
        // All questions completed - show summary and title selection
        
        setMessages((prev) => [
          ...prev,
          {
            text: "와! 정말 멋진 이야기를 함께 만들었어! 이제 우리가 만든 이야기를 정리해볼게.",
            isAI: true,
          },
        ]);
        
        toast({
          title: "20개 질문 완료!",
          description: "이야기 요약과 제목을 만들고 있어요...",
        });

        // Build all Q&A pairs
        const allAnswers = [...messages, userMessage]
          .filter((_, idx) => idx % 2 === 0)
          .map((aiMsg, idx) => ({
            question: aiMsg.text,
            answer: [...messages, userMessage][idx * 2 + 1]?.text || ""
          }))
          .filter(qa => qa.answer);

        try {
          // Call chat-summary-titles to get summary and title suggestions
          const summaryResponse = await fetch(
            `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat-summary-titles`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
              },
              body: JSON.stringify({
                theme: storyTheme,
                bookLanguage: storyLanguage || 'ko',
                storyLevel: storyLevel || 'sprout',
                character: character ? {
                  id: character.id,
                  name: character.name,
                  description: character.description,
                  personality: character.personality,
                  dream: character.dream,
                  traits: customCharacter?.traits,
                  ability: customCharacter?.ability,
                } : null,
                allAnswers,
              }),
            }
          );

          if (!summaryResponse.ok) {
            throw new Error("Failed to generate summary and titles");
          }

          const summaryData = await summaryResponse.json();
          // Legacy fields
          setStorySummary(summaryData.summary || summaryData.summary_ko);
          setTitleSuggestions(summaryData.titleSuggestions || []);
          // v4.0: Enhanced fields
          setFactPack(summaryData.factPack || null);
          setOutline20(summaryData.outline20 || []);
          setStoryBible(summaryData.storyBible || null);
          setConsistencyChecks(summaryData.consistencyChecks || null);
          
          // Log consistency checks for debugging
          if (summaryData.consistencyChecks) {
            console.log('=== Story Consistency Checks ===', summaryData.consistencyChecks);
          }
          
          setShowTitleSelection(true);
          setAnswers(allAnswers);
        } catch (error) {
          console.error("Error generating summary:", error);
          toast({
            title: "요약 생성 실패",
            description: "제목을 직접 입력해주세요.",
            variant: "destructive",
          });
          setShowTitleSelection(true);
        } finally {
          setIsLoading(false);
        }
        return;
      }

      // Build conversation history for AI context
      const previousAnswers = messages
        .filter((_, idx) => idx % 2 === 0) // Get AI questions
        .map((aiMsg, idx) => ({
          question: aiMsg.text,
          answer: messages[idx * 2 + 1]?.text || textToSend
        }));

      // Call AI to generate next question
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/story-questions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            previousAnswers,
            currentQuestionNumber: nextQuestion,
            totalQuestions,
            character: character ? {
              id: character.id,
              name: character.name,
              description: character.description,
              personality: character.personality,
              dream: character.dream,
            } : undefined,
            storyLevel: storyLevel || 'sprout',
          }),
        }
      );

      if (!response.ok) {
        if (response.status === 429) {
          toast({
            title: "잠시만 기다려주세요",
            description: "요청이 너무 많습니다. 잠시 후 다시 시도해주세요.",
            variant: "destructive",
          });
          return;
        }
        
        if (response.status === 402) {
          toast({
            title: "AI 크레딧 부족",
            description: "AI 기능을 사용하려면 크레딧이 필요합니다. Settings → Workspace → Usage에서 크레딧을 충전해주세요.",
            variant: "destructive",
            duration: 7000,
          });
          return;
        }
        
        const errorData = await response.json();
        throw new Error(errorData.error || "질문을 생성할 수 없습니다.");
      }

      const data = await response.json();
      
      setMessages((prev) => [
        ...prev,
        {
          text: data.question,
          isAI: true,
        },
      ]);
      setCurrentQuestion(nextQuestion);
    } catch (error) {
      console.error("Error generating question:", error);
      toast({
        title: "오류 발생",
        description: error instanceof Error ? error.message : "질문 생성 중 문제가 발생했습니다.",
        variant: "destructive",
      });
      
      // Fallback to simple question
      // AI question will be added from the API response
      // No fallback message needed as API should always return
      setCurrentQuestion((prev) => prev + 1);
    } finally {
      setIsLoading(false);
    }
  };

  const handleHint = async () => {
    if (!character) return;
    
    toast({
      title: "힌트를 생성하고 있어요",
      description: "잠시만 기다려주세요...",
    });
    
    setIsLoading(true);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/story-hints`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            currentQuestion: messages[messages.length - 1]?.text || "",
            previousAnswers: messages
              .filter((_, i) => i < messages.length - 1)
              .reduce((acc: any[], msg, i, arr) => {
                if (i % 2 === 0 && i + 1 < arr.length) {
                  acc.push({
                    question: msg.text,
                    answer: arr[i + 1].text,
                  });
                }
                return acc;
              }, []),
            character: {
              id: character.id,
              name: character.name,
              description: character.description,
              personality: character.personality,
              dream: character.dream,
            },
          }),
        }
      );

      if (!response.ok) {
        if (response.status === 429) {
          toast({
            title: "잠시만 기다려주세요",
            description: "요청이 너무 많습니다. 잠시 후 다시 시도해주세요.",
            variant: "destructive",
          });
          return;
        }
        
        if (response.status === 402) {
          toast({
            title: "AI 크레딧 부족",
            description: "AI 기능을 사용하려면 크레딧이 필요합니다. Settings → Workspace → Usage에서 크레딧을 충전해주세요.",
            variant: "destructive",
            duration: 7000,
          });
          return;
        }
        
        throw new Error("Failed to generate hints");
      }

      const data = await response.json();
      
      // Parse hints from AI response (format: "1. hint1\n2. hint2\n3. hint3")
      const hintsText = data.hints;
      const parsedHints = hintsText
        .split('\n')
        .filter((line: string) => /^\d+\./.test(line.trim())) // Lines starting with number and dot
        .map((line: string) => line.replace(/^\d+\.\s*/, '').trim()) // Remove number prefix
        .filter((hint: string) => hint.length > 0);
      
      if (parsedHints.length >= 3) {
        setHints(parsedHints.slice(0, 3));
        setShowHints(true);
      } else {
        // Fallback if parsing fails
        toast({
          title: "힌트",
          description: hintsText,
          duration: 10000,
        });
      }
    } catch (error) {
      console.error("Error generating hints:", error);
      toast({
        title: "힌트",
        description: `${character.name}의 성격과 꿈을 생각하며 자유롭게 답변해보세요!`,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const progressPercentage = Math.round((currentQuestion / totalQuestions) * 100);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Save progress to localStorage
  const saveProgress = () => {
    if (!character) return;

    try {
      if (currentStoryId) {
        // Update existing story
        updateSavedStory(currentStoryId, {
          messages,
          currentQuestion,
          answers,
        });
      } else {
        // Create new saved story
        const id = saveStory({
          character,
          customCharacter,
          storyTitle,
          storyTheme,
          storyLanguage,
          messages,
          currentQuestion,
          answers,
        });
        setCurrentStoryId(id);
      }
      
      toast({
        title: "💾 저장 완료",
        description: "나중에 이어서 만들 수 있어요!",
      });
    } catch (error) {
      console.error('Failed to save story:', error);
      toast({
        title: "저장 실패",
        description: error instanceof Error ? error.message : "알 수 없는 오류가 발생했습니다.",
        variant: "destructive",
      });
    }
  };

  // Auto-save every answer
  useEffect(() => {
    if (messages.length > 1 && !isLoading) {
      const timeoutId = setTimeout(() => {
        saveProgress();
      }, 1000);
      
      return () => clearTimeout(timeoutId);
    }
  }, [messages, currentQuestion, answers]);

  // Restore saved story
  const restoreStory = (story: SavedStory) => {
    setMessages(story.messages);
    setCurrentQuestion(story.currentQuestion);
    setAnswers(story.answers);
    setCurrentStoryId(story.id);
    
    toast({
      title: "복원 완료",
      description: "저장된 스토리를 불러왔습니다.",
    });
  };

  // Get current stage for background
  const getCurrentStage = () => {
    if (currentQuestion <= 8) return 'intro'; // 도입
    if (currentQuestion <= 15) return 'adventure'; // 모험
    if (currentQuestion <= 22) return 'conflict'; // 갈등
    if (currentQuestion <= 27) return 'resolution'; // 해결
    return 'ending'; // 결말
  };

  const stage = getCurrentStage();
  const stageBackgrounds = {
    intro: 'from-lilac/20 via-background to-sky/10',
    adventure: 'from-mint/15 via-background to-peach/10',
    conflict: 'from-orange/10 via-background to-amber/15',
    resolution: 'from-primary/15 via-background to-lilac/10',
    ending: 'from-peach/20 via-lilac/15 to-primary/10',
  };

  return (
    <>

      {/* Payment Prompt Modal */}
      <Dialog open={showPaymentPrompt} onOpenChange={setShowPaymentPrompt}>
        <DialogContent className="max-w-sm mx-4 rounded-2xl p-0 overflow-hidden">
          {/* Book mockup image */}
          <div className="bg-gradient-to-br from-muted/40 to-muted/20 px-6 pt-6 pb-3 flex justify-center">
            <img
              src={bookMockup}
              alt="실물 동화책 예시"
              className="w-36 h-36 object-contain rounded-xl"
              loading="lazy"
              width={144}
              height={144}
            />
          </div>

          <div className="px-6 pb-6 space-y-4">
            <div className="text-center">
              <DialogHeader className="space-y-1.5">
                <DialogTitle className="text-lg font-bold text-foreground">
                  이 이야기가 실물 책이 돼요
                </DialogTitle>
                <DialogDescription className="text-sm text-muted-foreground leading-relaxed">
                  지금까지 만든 이야기를 멋진 동화책으로 완성하세요
                </DialogDescription>
              </DialogHeader>
            </div>

            {/* Book specs */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                { label: '하드커버', detail: '고급 양장본' },
                { label: '20페이지', detail: '풀컬러 인쇄' },
                { label: 'A5 사이즈', detail: '148×210mm' },
                { label: '무료 배송', detail: '3~5일 소요' },
              ].map((spec, i) => (
                <div key={i} className="flex items-center gap-2 p-2.5 rounded-lg bg-muted/30 border border-border/20">
                  <CheckCircle2 className="w-3.5 h-3.5 text-secondary flex-shrink-0" />
                  <div>
                    <span className="font-semibold text-foreground block">{spec.label}</span>
                    <span className="text-muted-foreground text-[11px]">{spec.detail}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* What's included */}
            <div className="space-y-1.5">
              {[
                { icon: BookOpen, text: '맞춤 실물 동화책 배송' },
                { icon: Mail, text: 'PDF 다운로드 링크 이메일 발송' },
              ].map((item, i) => {
                const Icon = item.icon;
                return (
                  <div key={i} className="flex items-center gap-2.5 py-1.5">
                    <Icon className="w-4 h-4 text-primary flex-shrink-0" />
                    <span className="text-sm text-foreground/80">{item.text}</span>
                  </div>
                );
              })}
            </div>

            <DialogFooter className="flex flex-col gap-2 sm:flex-col pt-1">
              <Button
                onClick={() => {
                  sessionStorage.setItem('storyInProgress', JSON.stringify({
                    character: customCharacter,
                    storyTitle, storyTheme, storyLanguage, storyLevel,
                    messages, currentQuestion, answers,
                  }));
                  navigate('/checkout', {
                    state: {
                      storyContext: {
                        character: customCharacter,
                        title: storyTitle, theme: storyTheme,
                        language: storyLanguage, level: storyLevel,
                      },
                    },
                  });
                }}
                size="lg"
                className="w-full bg-gradient-to-r from-primary to-peach text-primary-foreground font-bold shadow-md"
              >
                ₩29,900 주문하기
              </Button>
              <p className="text-[11px] text-center text-muted-foreground">
                결제 후 이야기를 이어서 완성할 수 있어요
              </p>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Title Selection Dialog */}
      <Dialog open={showTitleSelection} onOpenChange={setShowTitleSelection}>
        <DialogContent className="max-w-md mx-4 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">우리가 만든 이야기 📖</DialogTitle>
            {storySummary && (
              <DialogDescription className="text-sm mt-2 leading-relaxed">
                {storySummary}
              </DialogDescription>
            )}
          </DialogHeader>

          <div className="space-y-4 py-3">
            <div>
              <Label className="text-sm font-semibold mb-3 block">제목을 골라주세요</Label>
              
              {titleSuggestions.length > 0 && (
                <div className="space-y-2 mb-4">
                  {titleSuggestions.map((title, idx) => (
                    <button
                      key={idx}
                      onClick={() => { setSelectedTitle(title); setCustomTitle(''); }}
                      className={`w-full flex items-center gap-3 text-left py-3 px-4 rounded-xl border transition-all touch-target active:scale-[0.98] ${
                        selectedTitle === title
                          ? 'bg-primary/8 border-primary/40 ring-1 ring-primary/15'
                          : 'bg-card border-border hover:border-primary/30'
                      }`}
                    >
                      <BookOpen className="w-4 h-4 text-primary flex-shrink-0" />
                      <span className="flex-1 text-sm font-medium text-foreground">{title}</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="custom-title" className="text-xs text-muted-foreground">
                  또는 직접 입력
                </Label>
                <Input
                  id="custom-title"
                  placeholder="예: 루비의 숲속 모험"
                  value={customTitle}
                  onChange={(e) => { setCustomTitle(e.target.value); setSelectedTitle(''); }}
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              onClick={async () => {
                const finalTitle = customTitle.trim() || selectedTitle;
                if (!finalTitle) {
                  toast({ title: "제목을 선택해주세요", variant: "destructive" });
                  return;
                }

                setShowTitleSelection(false);
                setIsLoading(true);
                toast({ title: "동화책 생성 중", description: "20페이지 동화책을 만들고 있어요..." });

                try {
                  const response = await fetch(
                    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-story-pages`,
                    {
                      method: "POST",
                      headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
                      },
                      body: JSON.stringify({
                        finalTitle, allAnswers: answers,
                        character: character ? {
                          id: character.id, name: character.name,
                          description: character.description,
                          personality: character.personality, dream: character.dream,
                          traits: customCharacter?.traits, ability: customCharacter?.ability,
                        } : null,
                        theme: storyTheme, bookLanguage: storyLanguage || 'ko',
                        storyLevel: storyLevel || 'sprout',
                        factPack, outline20, storyBible,
                      }),
                    }
                  );

                  if (!response.ok) {
                    if (response.status === 429) {
                      toast({ title: "잠시만 기다려주세요", description: "요청이 너무 많습니다.", variant: "destructive" });
                      return;
                    }
                    if (response.status === 402) {
                      toast({ title: "크레딧 부족", variant: "destructive" });
                      return;
                    }
                    throw new Error("Failed to generate storybook");
                  }

                  const data = await response.json();
                  const storybook = {
                    title: finalTitle,
                    pages: data.pages?.map((page: any) => ({
                      pageNumber: page.pageNumber, content: page.storyText,
                      imagePrompt: page.sceneDescription,
                      sceneLabel: page.sceneLabel, phase: page.phase,
                    })) || [],
                    coverMetadata: data.coverMetadata,
                  };
                  
                  sessionStorage.setItem('generatedStorybook', JSON.stringify(storybook));
                  sessionStorage.setItem('storyCreationData', JSON.stringify({
                    character, customCharacter, theme: storyTheme, language: storyLanguage,
                    messages, currentQuestion, answers, factPack, outline20, storyBible, consistencyChecks,
                  }));
                  if (character) {
                    sessionStorage.setItem('selectedCharacter', JSON.stringify({ id: character.id, name: character.name }));
                  }
                  
                  toast({ title: "동화책 완성!", description: "멋진 20페이지 동화책이 만들어졌어요!" });
                  setTimeout(() => navigate("/story-studio/preview"), 2000);
                } catch (error) {
                  console.error("Error generating storybook:", error);
                  toast({ title: "오류가 발생했습니다", description: "다시 시도해주세요.", variant: "destructive" });
                } finally {
                  setIsLoading(false);
                }
              }}
              disabled={!customTitle.trim() && !selectedTitle}
              size="lg"
              className="w-full bg-gradient-to-r from-primary to-peach text-primary-foreground font-bold"
            >
              동화책 만들기
              <BookOpen className="ml-2 w-5 h-5" />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      <div className={`h-[100dvh] flex flex-col bg-gradient-to-br transition-all duration-1000 ${stageBackgrounds[stage]} break-keep`}>
      {/* Header — compact, clear progress */}
      <header className="bg-card/90 backdrop-blur-xl border-b border-border/50 z-10">
        <div className="max-w-3xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(-1)}
            className="h-9 w-9 p-0 rounded-xl flex-shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          
          <div className="flex-1 max-w-xs mx-auto">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] text-muted-foreground">질문 {currentQuestion}/{totalQuestions}</span>
              <span className="text-[11px] font-medium text-primary">{progressPercentage}%</span>
            </div>
            <Progress value={progressPercentage} className="h-1.5 bg-muted/40" />
          </div>

          <Button 
            variant="ghost" 
            size="sm"
            onClick={saveProgress}
            className="h-9 w-9 p-0 rounded-xl flex-shrink-0"
          >
            <Save className="w-4 h-4" />
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden relative">
        <div className="flex-1 flex flex-col">
          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-5 sm:py-6 scroll-smooth">
            <div className="max-w-2xl mx-auto space-y-4 sm:space-y-5">
              {messages.map((msg, idx) => (
                <ChatBubble
                  key={idx}
                  message={msg.text}
                  isAI={msg.isAI}
                  characterName={msg.isAI ? undefined : (character?.name || '나')}
                  showPraise={msg.showPraise}
                />
              ))}
              
              {isLoading && (
                <div className="flex items-center justify-start py-4 gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary/15 to-lilac/15 flex items-center justify-center flex-shrink-0">
                    <div className="w-4 h-4 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
                  </div>
                  <div className="bg-card rounded-2xl rounded-tl-md border border-border/60 px-4 py-3 shadow-sm">
                    <div className="flex gap-1.5">
                      <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '0ms' }} />
                      <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '150ms' }} />
                      <div className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Hints — above input, feels natural */}
          {!isLoading && showHints && hints.length > 0 && (
            <div className="px-4 py-3 max-w-2xl mx-auto w-full animate-fade-in border-t border-border/30">
              <div className="flex items-center gap-1.5 mb-2.5">
                <Lightbulb className="w-4 h-4 text-primary" />
                <span className="text-xs font-medium text-primary">이렇게 답해볼까?</span>
              </div>
              <ChoiceButtons choices={hints} onSelect={handleChoiceSelect} />
            </div>
          )}

          {/* Input Area — safe-bottom for iPhone notch */}
          <div className="border-t border-border/50 bg-card/95 backdrop-blur-sm safe-bottom">
            <div className="max-w-2xl mx-auto px-4 py-3">
              <div className="flex gap-2 items-end">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleHint}
                  disabled={isLoading}
                  className="flex-shrink-0 h-11 w-11 rounded-xl text-muted-foreground hover:text-primary hover:bg-primary/8"
                >
                  <Lightbulb className="w-5 h-5" />
                </Button>

                <Input
                  value={userInput}
                  onChange={(e) => setUserInput(e.target.value)}
                  onKeyPress={(e) => e.key === "Enter" && !e.shiftKey && handleSendMessage()}
                  placeholder="답을 입력해주세요..."
                  className="flex-1 h-11 rounded-xl text-[15px]"
                  disabled={isLoading}
                />

                <Button
                  size="icon"
                  onClick={() => handleSendMessage()}
                  disabled={!userInput.trim() || isLoading}
                  className="flex-shrink-0 h-11 w-11 rounded-xl bg-primary hover:bg-primary/90"
                >
                  <Send className="w-4.5 h-4.5" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    </>
  );
};

export default StoryStudio;
