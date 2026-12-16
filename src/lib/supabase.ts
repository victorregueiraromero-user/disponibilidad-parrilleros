import {createClient} from "@supabase/supabase-js";
import {z} from "zod";
import {idRow, nameSchema, pendingRequests, profileRow, requestRow, type Access, type Request} from "./access";

const env = z.object({
  VITE_SUPABASE_URL: z.url(),
  VITE_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
}).parse(import.meta.env);

// Si la entrada con Google falla o se cancela, Supabase vuelve con el error después del #.
// Se limpia para que el router no lo tome como ruta.
const hash = new URLSearchParams(location.hash.slice(1));
export const signInFailed = hash.has("error") || hash.has("error_code");
export const supabase = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY);
if (signInFailed) location.hash = "";

// Lleva a Google y vuelve a esta misma página, sin ruta.
export function signInWithGoogle() {
  return supabase.auth.signInWithOAuth({provider: "google", options: {redirectTo: location.origin + location.pathname}});
}

// Por RLS cada consulta devuelve, como mucho, la fila de quien entró.
export async function loadAccess(userId: string): Promise<Access> {
  const [profile, member, organizer] = await Promise.all([
    supabase.from("profiles").select("name").eq("id", userId).maybeSingle(),
    supabase.from("members").select("user_id").eq("user_id", userId).maybeSingle(),
    supabase.from("organizers").select("user_id").eq("user_id", userId).maybeSingle(),
  ]);
  for (const r of [profile, member, organizer]) if (r.error) throw r.error;
  return {
    name: profileRow.nullable().parse(profile.data)?.name ?? null,
    member: idRow.nullable().parse(member.data) !== null,
    organizer: idRow.nullable().parse(organizer.data) !== null,
  };
}

export async function sendRequest(userId: string, name: string) {
  const {error} = await supabase.from("profiles").insert({id: userId, name: nameSchema.parse(name)});
  if (error) throw error;
}

// Solo quien organiza ve todos los perfiles y miembros (RLS).
export async function loadRequests(): Promise<Request[]> {
  const [profiles, members] = await Promise.all([
    supabase.from("profiles").select("id, name"),
    supabase.from("members").select("user_id"),
  ]);
  if (profiles.error) throw profiles.error;
  if (members.error) throw members.error;
  return pendingRequests(requestRow.array().parse(profiles.data), idRow.array().parse(members.data).map(m => m.user_id));
}

export async function acceptRequest(id: string) {
  const {error} = await supabase.from("members").insert({user_id: id});
  if (error) throw error;
}

// Borra el perfil: la persona vuelve a escribir su nombre y puede pedir de nuevo.
export async function rejectRequest(id: string) {
  const {error} = await supabase.from("profiles").delete().eq("id", id);
  if (error) throw error;
}

const weekRow = z.object({slots: z.array(z.number().int().min(0).max(195))});

export async function loadWeek(userId: string, monday: string): Promise<number[]> {
  const {data, error} = await supabase.from("availability").select("slots").eq("user_id", userId).eq("week_start", monday).maybeSingle();
  if (error) throw error;
  return weekRow.nullable().parse(data)?.slots ?? [];
}

// La base solo acepta la semana en curso y la próxima, y solo de miembros aceptados (RLS).
export async function saveWeek(userId: string, monday: string, slots: number[]) {
  const {error} = await supabase.from("availability").upsert({user_id: userId, week_start: monday, slots});
  if (error) throw error;
}
