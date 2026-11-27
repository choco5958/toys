import inventoryIconsUrl from '@original-assets/interface/large/gui_inv_tab_icons.rttex?url';
import chatUrl from '@original-assets/interface/large/chat_button.rttex?url';
import friendUrl from '@original-assets/interface/large/friend_button.rttex?url';
import shopUrl from '@original-assets/interface/large/shop_button.rttex?url';
import menuUrl from '@original-assets/interface/large/menu_button.rttex?url';
import { ITEM_ID } from '@repo/consts';

import { useRttexUrl } from '@/lib/use-rttex-url';

import { ItemIcon } from './item-icon';

function InterfaceIcon({ source }: { source: string }) {
  const imageUrl = useRttexUrl(source, true);
  return <img src={imageUrl} alt="" width={28} height={28} className="pixelated object-contain" />;
}

export function LogIcon() {
  return <InterfaceIcon source={friendUrl} />;
}

export function ChatIcon() {
  return <InterfaceIcon source={chatUrl} />;
}

export function MenuIcon() {
  return <InterfaceIcon source={menuUrl} />;
}

export function StoreIcon() {
  return <InterfaceIcon source={shopUrl} />;
}

export function GemIcon({ size = 16 }: { size?: number }) {
  return (
    <span aria-hidden="true" style={{ width: size, height: size, display: 'inline-flex' }}>
      <span style={{ transform: `scale(${size / 32})`, transformOrigin: 'top left' }}>
        <ItemIcon itemId={ITEM_ID.gems} />
      </span>
    </span>
  );
}

export function SearchIcon() {
  const imageUrl = useRttexUrl(inventoryIconsUrl);
  return (
    <span
      aria-hidden="true"
      className="pixelated inline-block shrink-0"
      style={{
        width: 24,
        height: 24,
        backgroundImage: imageUrl ? `url(${imageUrl})` : undefined,
        backgroundPosition: '-48px -67.5px',
        backgroundSize: '96px 192px',
        backgroundRepeat: 'no-repeat',
      }}
    />
  );
}
