import { ApiError } from "@/lib/apiError";
import { createSupabaseServer } from "@/lib/supabase/server";

// Checks the sign-in cookies with Supabase. Returns the person and a client
// that acts as them, or throws a 401.
export async function requireUser() {
  const supabase = await createSupabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new ApiError(401, "Sign in first.");
  return { supabase, user: data.user };
}
