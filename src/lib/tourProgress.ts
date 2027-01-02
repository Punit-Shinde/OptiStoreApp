import type { AppFeatureFlags } from './businessConfig';
import { getOpenShiftId } from './counterData';
import { getConfigValue, setConfigValue } from './db';
import { runningTour, startTour, stopTour, TOURS, toursFor, type TourId } from './tours';

/** From the older guide, so people who saw that one are not stopped by First Day */
const FIRST_DAY_KEY = 'first_time_guide_done';
const SEEN_KEY = 'tours_seen';

/** Damaged or unknown entries are left out */
export function parseSeen(saved: string | null): TourId[] {
  try {
    const ids: unknown = JSON.parse(saved || '[]');
    return Array.isArray(ids) ? TOURS.map((tour) => tour.id).filter((id) => ids.includes(id)) : [];
  } catch {
    return [];
  }
}

/** The tours that were started before, which now say Replay */
export const readSeenTours = async () => parseSeen(await getConfigValue(SEEN_KEY));

/** First Day starts by itself once, and only for a store without any bills */
export const isFirstDayDue = async (billCount: number) => billCount === 0 && !(await getConfigValue(FIRST_DAY_KEY));

/** `isWanted` is asked again after reading, as the user may have logged out by then */
export async function beginTour(id: TourId, flags: AppFeatureFlags, isWanted = () => true): Promise<void> {
  const isDrawerOpen = await getOpenShiftId()
    .then((shift) => shift !== null)
    .catch(() => false);
  const tour = toursFor({ flags, isDrawerOpen }).find((t) => t.id === id);
  if (!tour || !isWanted()) return;
  startTour(tour);
  try {
    const seen = await readSeenTours();
    if (!seen.includes(id)) await setConfigValue(SEEN_KEY, JSON.stringify([...seen, id]));
  } catch (err) {
    console.warn('[Tours] Could not save which tours were started:', err);
  }
}

/** Skip, Done and the phone's back button. First Day then counts as seen. */
export function endTour() {
  const { tour } = runningTour.getState();
  stopTour();
  if (tour?.id !== 'firstDay') return;
  setConfigValue(FIRST_DAY_KEY, '1').catch((err) => console.warn('[Tours] Could not save guide status:', err));
}
