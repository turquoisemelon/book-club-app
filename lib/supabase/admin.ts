import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseUrl } from "./config";

// Supabase > Project Settings > API Keys > secret key (older projects: the
// service_role key; that name works too). Never add a NEXT_PUBLIC_ prefix.
const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";

// Skips every database rule, so check who's asking and what they sent before
// using it. Returns null while the secret key isn't set.
export function createSupabaseAdmin(): SupabaseClient | null {
  if (!supabaseUrl || !secretKey) return null;
  return createClient(supabaseUrl, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
}
