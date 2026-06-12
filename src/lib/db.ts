// Untyped Supabase wrapper for the room-code schema.
// Types are regenerated async; this lets the new tables compile immediately.
import { supabase } from "@/integrations/supabase/client";

export const db = supabase as unknown as {
  from: (table: string) => any;
  rpc: (fn: string, args?: Record<string, unknown>) => any;
  channel: typeof supabase.channel;
  removeChannel: typeof supabase.removeChannel;
};

export { supabase };
