import { Modal } from '@repo/ui';

import news from '@/assets/news.json';
import gazetteUrl from '@/assets/sprites/gazette.png?url';
import bannerUrl from '@/assets/sprites/news_banner.png?url';
import { useAppStore } from '@/store/app-store';

import { ParallaxBackground } from './parallax-background';

export function NewsScreen() {
  const setScreen = useAppStore(state => state.setScreen);
  const close = () => setScreen('worldSelect');
  return (
    <div className="absolute inset-0" data-screen="news">
      <ParallaxBackground />
      <Modal open onClose={close} closeButton closeLabel="소식 닫기" className="h-[86vh] w-[81vw] px-[2.5vw] py-[3vh]" scrimClassName="bg-transparent">
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pr-2">
          <h1 className="flex items-center gap-4 text-[max(32px,4.2vh)] font-extrabold text-text text-drop" data-testid="news-title">
            <img src={gazetteUrl} alt="" className="pixelated h-[5vh] w-[5vh] min-h-10 min-w-10" />
            {news.title}
          </h1>
          <img data-testid="news-banner" src={bannerUrl} alt={news.headline} className="pixelated mt-[3vh] w-full border-0" />
          <h2 className="mt-[3vh] text-[max(24px,3.2vh)] font-extrabold text-text" data-testid="news-date">
            {news.date}: <span className="text-accent">{news.headline}</span>
          </h2>
          <div className="mt-[2vh] flex flex-col gap-3 text-[max(16px,2.2vh)] leading-[1.4] text-text" data-testid="news-body">
            {news.paragraphs.map(paragraph => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
}
