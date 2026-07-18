import { handleError, noContent } from "@/lib/response";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  try {
    const supabase = await getSupabaseServerClient();
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    return noContent();
  } catch (error) { return handleError(error); }
}
