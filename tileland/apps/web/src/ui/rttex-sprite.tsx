import { useRttexUrl } from '@/lib/use-rttex-url';

export function RttexSprite({
  source,
  width,
  height,
  size = 32,
  className,
  column = 0,
}: {
  source: string;
  width: number;
  height: number;
  size?: number;
  className?: string;
  column?: number;
}) {
  const imageUrl = useRttexUrl(source);
  return (
    <span
      aria-hidden="true"
      className={`pixelated inline-block shrink-0 bg-no-repeat ${className ?? ''}`}
      style={{
        width: size,
        height: size,
        backgroundImage: imageUrl ? `url(${imageUrl})` : undefined,
        backgroundPosition: `${-column * size}px 0`,
        backgroundSize: `${(width * size) / 32}px ${(height * size) / 32}px`,
      }}
    />
  );
}
