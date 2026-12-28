import { createClient } from "@supabase/supabase-js";
import { env } from "@/env";

// Cliente EXCLUSIVAMENTE Server-Only (nunca importar en componentes "use client" ni en mobile/)
export const supabaseAdmin = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  }
);
