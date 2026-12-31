import type { Store } from '../db/repository.ts';
import { kstDate } from '../shared/time.ts';
import { formKey } from '../shared/url.ts';
import { UNKNOWN, type EventRow, type Status } from '../types.ts';

export type Comparable = Pick<EventRow, 'title' | 'organizer' | 'prize' | 'deadline_at' | 'canonical_url' | 'entry_url'>;

const DELIVERED: readonly Status[] = ['publishing', 'queued', 'needs_human', 'unknown', 'applied', 'won', 'lost', 'naver_wait', 'submitting'];
const DISTINCTIVE_LENGTH = 12;

const plain = (text: string): string => (text === UNKNOWN ? '' : text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''));

function pairsOf(text: string): Set<string> {
  const letters = plain(text);
  return new Set(Array.from({ length: Math.max(0, letters.length - 1) }, (_, i) => letters.slice(i, i + 2)));
}

export function similarity(a: string, b: string): number {
  const [left, right] = [pairsOf(a), pairsOf(b)];
  if (left.size === 0 || right.size === 0) return 0;
  return (2 * [...left].filter((pair) => right.has(pair)).length) / (left.size + right.size);
}

const same = (a: Iterable<string>, b: Iterable<string>): boolean => [...new Set(a)].sort().join('|') === [...new Set(b)].sort().join('|');
const numbers = (title: string): string[] => title.normalize('NFKC').match(/\d+/g) ?? [];
const qualifiers = (title: string): string[] => [...title.normalize('NFKC').matchAll(/[([]([^)\]]+)[)\]]/g)].map((m) => plain(m[1]!));

// 같은 행사가 다른 주소나 조금 다른 이름으로 들어온 것인지 본다. 확실하지 않으면 다른 행사로 둔다.
export function isSameEvent(a: Comparable, b: Comparable): boolean {
  if (a.deadline_at && b.deadline_at && kstDate(new Date(a.deadline_at)) !== kstDate(new Date(b.deadline_at))) return false;
  if (!same(numbers(a.title), numbers(b.title)) || !same(qualifiers(a.title), qualifiers(b.title))) return false;

  const sameTitle = plain(a.title) !== '' && plain(a.title) === plain(b.title);
  const sameOrganizer = similarity(a.organizer, b.organizer) >= 0.4;
  if (sameTitle && sameOrganizer) return true;
  if (!a.deadline_at || !b.deadline_at) return false;

  const [formA, formB] = [formKey(a.entry_url ?? a.canonical_url), formKey(b.entry_url ?? b.canonical_url)];
  if (!sameTitle && formA && formB && formA !== formB) return false;
  if (!sameTitle && similarity(a.title, b.title) < 0.75) return false;

  const prize = similarity(a.prize, b.prize);
  if (sameOrganizer) return prize >= 0.5;
  const distinctive = Math.min(plain(a.title).length, plain(b.title).length) >= DISTINCTIVE_LENGTH;
  return distinctive && prize >= 0.8 && (sameTitle || Math.min(plain(a.prize).length, plain(b.prize).length) >= DISTINCTIVE_LENGTH);
}

export function findTwin(store: Store, event: Comparable & { id: string }, alsoApproved: boolean): EventRow | undefined {
  return store.byStatus(...DELIVERED, ...(alsoApproved ? (['approved'] as const) : [])).find((other) => other.id !== event.id && isSameEvent(event, other));
}
