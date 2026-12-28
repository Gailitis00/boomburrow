/**
 * The clock for everything that runs out (chest items, boss trophies). It takes the time from the server the game is
 * loaded from (the Date header of its answers), so changing the device clock neither stretches nor shortens an item.
 * Between two answers the time moves on with the browser's own stopwatch, which ignores the device clock too.
 *
 * Without a server (offline, the single-file build) it falls back to the device clock, but never goes back
 * behind the latest time it has seen, so setting the clock back gains nothing either.
 */
const KEY = 'boomburrow.clock';
const EVERY = 10 * 60_000, PATIENCE = 4000;
/** An answer from before the game existed is a broken server clock. */
const EARLIEST = Date.UTC(2026, 11, 1);

let started = false;
let synced = false;
/** the latest known time, and what the stopwatch showed then */
let base = 0, at = 0;

const watch = (): number => performance.now();

/** Now, in epoch ms. Until startServerClock() is called (tests, tools) it is the device clock. */
export function serverNow(): number {
  if (!started) return Date.now();
  const t = base + watch() - at;
  return synced ? t : Math.max(t, Date.now());
}

/** How far the device clock is behind. */
export const clockOffset = (): number => serverNow() - Date.now();

/** Has the server told the time? */
export const clockSynced = (): boolean => synced;

function keep(): void { try { localStorage.setItem(KEY, String(Math.round(serverNow()))); } catch { /* private mode */ } }

/** Ask the server what time it is. True if it answered. */
export async function syncClock(ask: typeof fetch = fetch): Promise<boolean> {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), PATIENCE), sent = watch();
  try {
    const url = new URL(location.href);
    if (!/^https?:$/.test(url.protocol)) return false;
    url.hash = ''; url.search = `clock=${Math.round(sent)}${Math.floor(Math.random() * 1e6)}`; // an address no cache has seen
    const r = await ask(url.href, { method: 'HEAD', cache: 'no-store', signal: stop.signal });
    const t = Date.parse(r.headers.get('date') ?? '');
    if (!(t > EARLIEST)) return false;
    // the header has whole seconds, and is half a round trip old
    base = t + 500 + (watch() - sent) / 2; at = watch(); synced = true;
    keep();
    return true;
  } catch { return false; } finally { clearTimeout(timer); }
}

/** Call once when the game opens. Resolves when the time is known, or after a few seconds without an answer. */
export async function startServerClock(ask?: typeof fetch): Promise<void> {
  let seen = 0;
  try { seen = Number(localStorage.getItem(KEY)) || 0; } catch { /* private mode */ }
  base = Math.max(seen, Date.now()); at = watch(); started = true; synced = false;
  if (typeof window !== 'undefined') {
    // some browsers stop the stopwatch while the device sleeps
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void syncClock(ask); else keep(); });
    window.addEventListener('online', () => void syncClock(ask));
    window.addEventListener('pagehide', keep);
    setInterval(() => void syncClock(ask), EVERY);
  }
  await syncClock(ask);
}

/** Tests: back to the device clock. */
export function resetServerClock(): void { started = synced = false; }
