import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { env } from "@/env";

// prepare: false es obligatorio para Supabase Transaction Pooler (puerto 6543)
const client = postgres(env.DATABASE_URL, { prepare: false });
export const db = drizzle(client, { schema });
