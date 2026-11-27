const common = { width: 28, height: 28, viewBox: '0 0 16 16', shapeRendering: 'crispEdges' as const };

export function LogIcon() {
  return (
    <svg {...common} aria-hidden="true">
      <rect x="2" y="2" width="12" height="12" fill="#fff8e7" />
      <rect x="4" y="4" width="8" height="1" fill="#5b4e86" />
      <rect x="4" y="7" width="8" height="1" fill="#5b4e86" />
      <rect x="4" y="10" width="5" height="1" fill="#5b4e86" />
    </svg>
  );
}

export function ChatIcon() {
  return (
    <svg {...common} aria-hidden="true">
      <rect x="1" y="2" width="14" height="9" fill="#fff8e7" />
      <rect x="4" y="11" width="3" height="2" fill="#fff8e7" />
      <rect x="4" y="13" width="1" height="1" fill="#fff8e7" />
      <rect x="4" y="6" width="2" height="2" fill="#5b4e86" />
      <rect x="7" y="6" width="2" height="2" fill="#5b4e86" />
      <rect x="10" y="6" width="2" height="2" fill="#5b4e86" />
    </svg>
  );
}

export function MenuIcon() {
  return (
    <svg {...common} aria-hidden="true">
      <rect x="2" y="3" width="12" height="2" fill="#fff8e7" />
      <rect x="2" y="7" width="12" height="2" fill="#fff8e7" />
      <rect x="2" y="11" width="12" height="2" fill="#fff8e7" />
    </svg>
  );
}

export function GemIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 8 8" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="2" y="1" width="4" height="1" fill="#ff9fb2" />
      <rect x="1" y="2" width="6" height="2" fill="#ff4d6d" />
      <rect x="2" y="4" width="4" height="1" fill="#ff4d6d" />
      <rect x="3" y="5" width="2" height="2" fill="#a3203b" />
    </svg>
  );
}

export function SearchIcon() {
  return (
    <svg width={24} height={24} viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="2" y="1" width="4" height="1" fill="#fff8e7" />
      <rect x="1" y="2" width="1" height="4" fill="#fff8e7" />
      <rect x="6" y="2" width="1" height="4" fill="#fff8e7" />
      <rect x="2" y="6" width="4" height="1" fill="#fff8e7" />
      <rect x="7" y="7" width="2" height="2" fill="#fff8e7" />
      <rect x="9" y="9" width="2" height="2" fill="#fff8e7" />
    </svg>
  );
}
