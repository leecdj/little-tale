import { StoryChapter } from '@/lib/bookTypes';
import animationSample1 from '@/assets/animation-sample-1.jpg';
import animationSample2 from '@/assets/animation-sample-2.jpg';
import animationSample3 from '@/assets/animation-sample-3.jpg';
import animationSample4 from '@/assets/animation-sample-4.jpg';

interface AnimationGeneratorPanelProps {
  storyId?: string;
  chapters: StoryChapter[];
}
export const AnimationGeneratorPanel = ({
  storyId,
  chapters
}: AnimationGeneratorPanelProps) => {
  const animationSamples = [{
    image: animationSample1,
    title: '반짝이는 마법',
    color: 'from-peach/20 to-primary/20'
  }, {
    image: animationSample2,
    title: '날아가는 풍선',
    color: 'from-lilac/20 to-secondary/20'
  }, {
    image: animationSample3,
    title: '출렁이는 파도',
    color: 'from-mint/20 to-accent/20'
  }];
  return <section className="py-12 sm:py-16 px-4 bg-gradient-to-b from-mint/8 via-sky/10 to-sky/8">
      <div className="container max-w-5xl mx-auto">
        <div className="text-center mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold mb-4 text-foreground md:text-3xl">동화책을 생동감 있는 애니메이션으로 바꿔요</h2>
        </div>
        <div className="grid grid-cols-3 gap-4 sm:gap-6">
          {animationSamples.map((sample, index) => <div key={index} className="group bg-card rounded-2xl overflow-hidden border border-border/50 hover:border-primary/50 transition-all duration-300 hover:shadow-xl cursor-pointer">
              <div className="aspect-square overflow-hidden relative">
                <img 
                  src={sample.image} 
                  alt={sample.title} 
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </div>)}
        </div>
      </div>
    </section>;
};