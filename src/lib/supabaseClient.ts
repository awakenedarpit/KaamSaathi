import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { ServerConfigInfo } from "../types";

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(config: ServerConfigInfo | null): SupabaseClient | null {
  if (!config?.supabaseConfigured || !config.supabaseUrl || !config.supabaseAnonKey) {
    return null;
  }
  if (!cachedClient) {
    cachedClient = createClient(config.supabaseUrl, config.supabaseAnonKey);
  }
  return cachedClient;
}
