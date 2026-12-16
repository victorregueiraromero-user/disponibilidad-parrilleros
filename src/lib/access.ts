// Qué puede hacer quien entró: escribir su nombre (pedir acceso), esperar o usar la app.
import {z} from "zod";

export const nameSchema = z.string().trim().min(1).max(60);
export const profileRow = z.object({name: z.string()});
export const idRow = z.object({user_id: z.uuid()});

export type Access = {name: string | null; member: boolean; organizer: boolean};
export type Step = "name" | "pending" | "ready";

export function step({name, member, organizer}: Access): Step {
  if (organizer || member) return "ready";
  return name === null ? "name" : "pending";
}

export const requestRow = z.object({id: z.uuid(), name: z.string()});
export type Request = z.infer<typeof requestRow>;

// Solicitudes pendientes: perfiles que todavía no están en members, por nombre.
export function pendingRequests(profiles: Request[], memberIds: string[]): Request[] {
  const members = new Set(memberIds);
  return profiles.filter(p => !members.has(p.id)).sort((a, b) => a.name.localeCompare(b.name, "es"));
}
