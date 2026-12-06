import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';

/**
 * Reference-counted Supabase Realtime channel helper so multiple mounted
 * components subscribing to the same service share one subscription cleanly
 * and never attach `.on()` callbacks to an already-subscribed channel.
 */
export function createRefCountedRealtime(
  baseTopic: string,
  configure: (channel: RealtimeChannel) => RealtimeChannel
): (client: SupabaseClient | null, enabled: boolean) => () => void {
  let activeChannel: RealtimeChannel | null = null;
  let refCount = 0;
  let seq = 0;

  return (client: SupabaseClient | null, enabled: boolean) => {
    if (!enabled || !client) {
      return () => {};
    }

    refCount += 1;
    if (!activeChannel) {
      seq += 1;
      activeChannel = configure(client.channel(`${baseTopic}-${seq}`)).subscribe();
    }

    let released = false;
    return () => {
      if (released) return;
      released = true;
      refCount = Math.max(0, refCount - 1);
      if (refCount === 0 && activeChannel) {
        const target = activeChannel;
        activeChannel = null;
        void client.removeChannel(target);
      }
    };
  };
}

