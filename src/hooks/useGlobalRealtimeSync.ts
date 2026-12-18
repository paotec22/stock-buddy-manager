import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import {
  ALL_LIVE_SCOPES,
  CLIENT_TAB_ID,
  REALTIME_TABLES,
  TABLE_TO_SCOPES,
  type SyncScope,
  invalidateSyncScopes,
  isValidSyncScope,
  registerRealtimeSync,
  setRealtimeChannelStatus,
} from "@/lib/realtimeSync";

const DEBOUNCE_MS = 250;
const FALLBACK_POLL_INTERVAL_MS = 30_000;
const RECONNECT_RETRY_MS = 5_000;

/**
 * Global real-time autosync hook mounted once when the user is authenticated.
 *
 * Combines three layers so updates made by any user appear automatically on all
 * other users' screens without manual refresh:
 *   1. Supabase `postgres_changes` across all operational tables (single channel).
 *   2. Supabase Realtime `broadcast` for instant cross-user sync on every write.
 *   3. Tab focus/visibility/reconnect refresh + gentle 30s active-view polling fallback.
 */
export const useGlobalRealtimeSync = (enabled: boolean = true) => {
  const queryClient = useQueryClient();
  const pendingScopesRef = useRef<Set<SyncScope>>(new Set());
  const flushTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) {
      registerRealtimeSync(queryClient, null, false);
      return;
    }

    let disposed = false;
    let retryTimer: number | null = null;
    let activeChannel: ReturnType<typeof supabase.channel> | null = null;
    const pendingScopes = pendingScopesRef.current;

    const flushPendingScopes = () => {
      flushTimerRef.current = null;
      if (disposed || pendingScopes.size === 0) return;
      const scopes = Array.from(pendingScopes);
      pendingScopes.clear();
      invalidateSyncScopes(queryClient, scopes, "active");
    };

    const queueScopes = (scopes: readonly SyncScope[]) => {
      if (disposed || scopes.length === 0) return;
      for (const scope of scopes) {
        pendingScopes.add(scope);
      }
      if (flushTimerRef.current === null) {
        flushTimerRef.current = window.setTimeout(flushPendingScopes, DEBOUNCE_MS);
      }
    };

    const subscribeChannel = () => {
      if (disposed) return;

      if (activeChannel) {
        void supabase.removeChannel(activeChannel);
        activeChannel = null;
      }

      const channel = supabase.channel("global-app-realtime-sync", {
        config: {
          broadcast: { self: false },
        },
      });

      // Layer 1: Instant cross-user broadcast sync (no publication config required)
      channel.on("broadcast", { event: "data-sync" }, (message) => {
        const payload = message?.payload as
          | { scopes?: unknown; senderId?: string }
          | undefined;
        if (!payload || payload.senderId === CLIENT_TAB_ID) return;
        if (!Array.isArray(payload.scopes)) return;

        const validScopes = payload.scopes.filter(isValidSyncScope);
        queueScopes(validScopes);
      });

      // Layer 2: Database-level Postgres changes (captures external/SQL/API changes too)
      for (const table of REALTIME_TABLES) {
        channel.on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table,
          },
          () => {
            const scopes = TABLE_TO_SCOPES[table];
            if (scopes) {
              queueScopes(scopes);
            }
          }
        );
      }

      activeChannel = channel;
      registerRealtimeSync(queryClient, channel, false);

      channel.subscribe((status) => {
        if (disposed) return;

        if (status === "SUBSCRIBED") {
          setRealtimeChannelStatus(true);
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          setRealtimeChannelStatus(false);
          if (retryTimer === null && navigator.onLine) {
            retryTimer = window.setTimeout(() => {
              retryTimer = null;
              subscribeChannel();
            }, RECONNECT_RETRY_MS);
          }
        }
      });
    };

    subscribeChannel();

    // Layer 3: Refresh active view when returning to tab, regaining focus, or reconnecting
    const refreshActiveData = () => {
      if (disposed) return;
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      queueScopes(ALL_LIVE_SCOPES);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshActiveData();
      }
    };

    const handleOnline = () => {
      refreshActiveData();
      if (retryTimer === null) {
        subscribeChannel();
      }
    };

    window.addEventListener("focus", refreshActiveData);
    window.addEventListener("online", handleOnline);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // Gentle active-tab polling fallback so updates sync even if WebSocket is blocked
    const pollInterval = window.setInterval(refreshActiveData, FALLBACK_POLL_INTERVAL_MS);

    return () => {
      disposed = true;
      window.removeEventListener("focus", refreshActiveData);
      window.removeEventListener("online", handleOnline);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.clearInterval(pollInterval);

      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
        retryTimer = null;
      }
      pendingScopes.clear();

      registerRealtimeSync(queryClient, null, false);
      if (activeChannel) {
        void supabase.removeChannel(activeChannel);
        activeChannel = null;
      }
    };
  }, [queryClient, enabled]);
};
