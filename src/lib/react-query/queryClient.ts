import { QueryClient } from "@tanstack/react-query";
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";
import { QUERY_KEYS } from "./queryKeys";

/**
 * One shared QueryClient for the whole app.
 *
 * Strategy (see docs/REPORT.md section 5):
 *  - staleTime 5m for public feeds -> fewer repeat Appwrite reads while browsing
 *  - gcTime 24h     -> cached data survives long enough to be persisted
 *  - no retries on 4xx (auth / permission / not found never fix themselves)
 *  - cached data stays on screen when a refetch fails or the user is offline
 */
export const ONE_MINUTE = 60 * 1000;
export const FIVE_MINUTES = 5 * ONE_MINUTE;
export const FREE_FEED_POST_LIMIT = 30;
export const FREE_FEED_PAGE_LIMIT = FREE_FEED_POST_LIMIT / 10;
export const ONE_DAY = 24 * 60 * ONE_MINUTE;

type HttpLikeError = { code?: number };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: ONE_MINUTE,
      gcTime: ONE_DAY,
      retry: (failureCount, error) => {
        const code = (error as HttpLikeError | null)?.code;
        if (typeof code === "number" && code >= 400 && code < 500 && code !== 429) {
          return false;
        }
        return failureCount < 2;
      },
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
    },
    mutations: {
      retry: 0,
    },
  },
});

/* ------------------------------------------------------------------ */
/* Persistence (instant paint from cache, refresh in background)       */
/* ------------------------------------------------------------------ */

const STORAGE_KEY_PREFIX = "memeflix-query-cache-v2:";

/** Bump when the shape of cached data changes so old caches are dropped. */
export const CACHE_BUSTER = "2";

/**
 * Only public, re-fetchable lists are written to localStorage.
 * Auth (current user), per-user interaction state and mutations are NOT persisted.
 */
const PERSISTED_ROOT_KEYS = new Set<string>([
  // Only globally public feeds are safe to persist across browser sessions.
  QUERY_KEYS.GET_RECENT_POSTS,
  QUERY_KEYS.GET_EXPLORE_POSTS,
]);

export const shouldPersistQuery = (queryKey: readonly unknown[]): boolean =>
  typeof queryKey[0] === "string" && PERSISTED_ROOT_KEYS.has(queryKey[0]);

/** Keep offline feed snapshots isolated per signed-in account on shared devices. */
export function createUserPersister(userId: string) {
  return createSyncStoragePersister({
    storage: typeof window !== "undefined" ? window.localStorage : undefined,
    key: STORAGE_KEY_PREFIX + (userId || "anonymous"),
    throttleTime: 2000,
  });
}

/** Must be called on sign-out so the next user never sees the previous user's cache. */
export function clearPersistedCache(): void {
  try {
    queryClient.clear();
    // Remove all account partitions on sign-out.
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const key = window.localStorage.key(i);
      if (key?.startsWith(STORAGE_KEY_PREFIX)) window.localStorage.removeItem(key);
    }
  } catch {
    /* storage can be unavailable (private mode) - nothing to clear */
  }
}
