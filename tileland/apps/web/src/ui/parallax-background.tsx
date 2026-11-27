import clouds from '@original-assets/game/cloud.rttex?url';
import hillsFront from '@original-assets/game/hills1.rttex?url';
import hillsMiddle from '@original-assets/game/hills2.rttex?url';
import hillsBack from '@original-assets/game/hills3.rttex?url';
import sun from '@original-assets/game/sun.rttex?url';
import genericMenu from '@original-assets/interface/large/generic_menu.rttex?url';

import { useRttexUrl } from '@/lib/use-rttex-url';

function BackgroundLayer({ source, className }: { source: string; className: string }) {
  const imageUrl = useRttexUrl(source);
  return <div className={className} style={{ backgroundImage: imageUrl ? `url(${imageUrl})` : undefined }} />;
}

export function ParallaxBackground({ dimmed }: { dimmed?: boolean }) {
  if (dimmed) return <BackgroundLayer source={genericMenu} className="menu-background absolute inset-0" />;
  return (
    <div className="landscape absolute inset-0 overflow-hidden" data-component="ParallaxBackground">
      <BackgroundLayer source={sun} className="landscape-sun" />
      <BackgroundLayer source={hillsBack} className="landscape-hills landscape-hills-back" />
      <BackgroundLayer source={hillsMiddle} className="landscape-hills landscape-hills-middle" />
      <div className="landscape-cloud-track" aria-hidden="true">
        {[0, 1].map(copy => (
          <div className="landscape-cloud-field" key={copy}>
            <BackgroundLayer source={clouds} className="landscape-cloud landscape-cloud-one" />
            <BackgroundLayer source={clouds} className="landscape-cloud landscape-cloud-two" />
            <BackgroundLayer source={clouds} className="landscape-cloud landscape-cloud-three" />
            <BackgroundLayer source={clouds} className="landscape-cloud landscape-cloud-four" />
            <BackgroundLayer source={clouds} className="landscape-cloud landscape-cloud-five" />
          </div>
        ))}
      </div>
      <BackgroundLayer source={hillsFront} className="landscape-hills landscape-hills-front" />
    </div>
  );
}
