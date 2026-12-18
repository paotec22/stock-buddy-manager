/**
 * Inventory real-time sync is now handled globally by `useGlobalRealtimeSync`
 * inside `AuthProvider` on a single multiplexed channel (no duplicate sockets
 * or disruptive per-row toast popups). This hook is kept as a no-op export for
 * backwards compatibility with existing callers.
 */
export const useInventoryRealtime = (_onUpdate: () => void) => {};
