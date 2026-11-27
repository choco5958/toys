import { ITEM_ID } from '@repo/consts';
import { Modal } from '@repo/ui';

import gameTitle from '@original-assets/interface/large/game_title.rttex?url';
import tiles from '@original-assets/game/tiles_page1.rttex?url';
import { useRttexUrl } from '@/lib/use-rttex-url';
import { useAppStore } from '@/store/app-store';

import { ItemIcon } from './item-icon';
import { ParallaxBackground } from './parallax-background';

function GazetteBanner() {
  return (
    <div className="gazette-banner" data-testid="news-banner" role="img" aria-label="Black Friday">
      <div className="banner-gems" aria-hidden="true">
        {Array.from({ length: 150 }, (_, index) => (
          <span
            key={index}
            style={{
              left: `${(index * 17 + 3) % 100}%`,
              top: `${(index * 37 + 5) % 100}%`,
              filter: `hue-rotate(${index * 73}deg)`,
              transform: `rotate(${index * 31}deg)`,
            }}
          >
            <ItemIcon itemId={ITEM_ID.gems} />
          </span>
        ))}
      </div>
      <span className="banner-open">OPEN</span>
      <div className="black-friday-wordmark">
        <strong>black</strong>
        <em>friday</em>
      </div>
      <span className="banner-sale">
        FOR
        <br />
        SALE
      </span>
    </div>
  );
}

function NewsBackdrop() {
  const titleUrl = useRttexUrl(gameTitle);
  const tilesUrl = useRttexUrl(tiles);
  return (
    <div className="news-backdrop absolute inset-0" aria-hidden="true">
      <ParallaxBackground />
      <div className="billboard billboard-left">
        <div className="billboard-picture">
          <img src={titleUrl} alt="" />
        </div>
        <div className="billboard-support" />
      </div>
      <div className="billboard billboard-right">
        <div className="billboard-picture">
          <img src={titleUrl} alt="" />
        </div>
        <div className="billboard-support" />
      </div>
      <div className="news-bedrock">
        {Array.from({ length: 96 }, (_, index) => (
          <span key={index} style={{ backgroundImage: tilesUrl ? `url(${tilesUrl})` : undefined }} />
        ))}
      </div>
    </div>
  );
}

export function NewsScreen() {
  const setScreen = useAppStore(state => state.setScreen);
  const close = () => setScreen('worldSelect');
  return (
    <div className="absolute inset-0" data-screen="news">
      <NewsBackdrop />
      <Modal
        open
        onClose={close}
        closeButton
        closeLabel="Close Gazette"
        className="gazette-window"
        scrimClassName="bg-transparent"
      >
        <div className="gazette-scroll flex min-h-0 flex-1 flex-col overflow-y-auto">
          <h1 className="flex items-center" data-testid="news-title">
            <span className="gazette-paper" aria-hidden="true">
              ▰
            </span>
            The Growtopia Gazette
          </h1>
          <GazetteBanner />
          <h2 data-testid="news-date">
            November 26th: <span className="gazette-pink">Black Friday</span>
          </h2>
          <div className="gazette-promotions">
            {['Get The Gem Abundance!', 'Get The Monochrome Blast', 'Get The Gem Bounty!'].map((label, index) => (
              <div className={`gazette-promotion gazette-promotion-${index}`} key={label}>
                <span className="promotion-art">
                  <ItemIcon itemId={index === 1 ? ITEM_ID.mainDoor : ITEM_ID.gems} />
                </span>
                <strong>{label}</strong>
              </div>
            ))}
          </div>
          <div data-testid="news-body">
            <p>
              Gear up for the biggest deal-icious shopping frenzy of the year because <em>Black Friday</em> weekend is
              here and it’s darker and bolder than ever! Get ready to dive into amazing deals.
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
}
