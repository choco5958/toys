import { cn } from '@repo/ui';

import cloudsUrl from '@/assets/backgrounds/bg_clouds.png?url';
import hillsUrl from '@/assets/backgrounds/bg_hills.png?url';
import skyUrl from '@/assets/backgrounds/bg_sky.png?url';

const layers = [
  { name: 'sky', url: skyUrl, seconds: 240 },
  { name: 'clouds', url: cloudsUrl, seconds: 70 },
  { name: 'hills', url: hillsUrl, seconds: 35 },
];

export function ParallaxBackground({ dimmed }: { dimmed?: boolean }) {
  return (
    <div className="absolute inset-0 z-0 overflow-hidden bg-[#6fc3ee]" data-component="ParallaxBackground">
      {layers.map(layer => (
        <div
          key={layer.name}
          data-layer={layer.name}
          className="pixelated parallax-layer absolute inset-0"
          style={{ backgroundImage: `url(${layer.url})`, animationDuration: `${layer.seconds}s` }}
        />
      ))}
      <div className={cn('absolute inset-0', dimmed ? 'bg-[#0d0a1acc]' : 'bg-transparent')} />
    </div>
  );
}
