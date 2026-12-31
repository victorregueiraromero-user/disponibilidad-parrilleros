// Qué puede hacer quien entró: escribir su nombre (pedir acceso), esperar o usar la app.
import {z} from "zod";

export const nameSchema = z.string().trim().min(1).max(60);
export const profileRow = z.object({name: z.string()});
export const idRow = z.object({user_id: z.uuid()});

// organizer: administra su capítulo (coordinador) o todos (owner, el administrador). chapter: el capítulo que coordina.
export type Access = {name: string | null; member: boolean; organizer: boolean; owner: boolean; chapter: string | null};
export type Step = "name" | "pending" | "ready";

export function step({name, member, organizer}: Access): Step {
  if (organizer || member) return "ready";
  return name === null ? "name" : "pending";
}

export const chapterRow = z.object({name: z.string()});
export const coordinatorRow = z.object({user_id: z.uuid(), chapter: z.string().nullable()});
export const chapterName = z.string().transform(s => s.trim().replace(/\s+/g, " ")).pipe(z.string().min(1).max(60));

export const requestRow = z.object({id: z.uuid(), name: z.string(), chapter: z.string().nullable()});
export type Request = z.infer<typeof requestRow>;

// Solicitudes pendientes: perfiles que todavía no están en members, por nombre.
export function pendingRequests(profiles: Request[], memberIds: string[]): Request[] {
  const members = new Set(memberIds);
  return profiles.filter(p => !members.has(p.id)).sort((a, b) => a.name.localeCompare(b.name, "es"));
}

// Los roles que ve la gente. El Maestro Parrillero con cuenta puede lo mismo que el staff; es quien tiene ese puesto.
export const ROLES = ["Staff", "Maestro Parrillero", "Coordinador capítulo", "Administrador"] as const;
export type RoleName = (typeof ROLES)[number];
export type Person = {id: string; name: string; chapter: string | null; role: RoleName};

// Miembros aceptados, por nombre, con su rol.
export function people(profiles: Request[], memberIds: string[], coordinatorIds: string[] = [], leadIds: string[] = [], ownerId = ""): Person[] {
  return profiles.filter(p => memberIds.includes(p.id))
    .map(p => ({...p, role: p.id === ownerId ? ROLES[3] : coordinatorIds.includes(p.id) ? ROLES[2] : leadIds.includes(p.id) ? ROLES[1] : ROLES[0]}))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

export const roleOf = (a: Access) => a.owner ? ROLES[3] : a.organizer ? `${ROLES[2]}${a.chapter ? ` ${a.chapter}` : ""}` : ROLES[0];
