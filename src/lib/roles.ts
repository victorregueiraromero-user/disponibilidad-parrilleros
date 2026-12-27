// Puestos de los cursos (instructor, ayudante…) y qué miembros saben hacer cada uno.
import {z} from "zod";

export const roleName = z.string().trim().min(1).max(40);
export const roleRow = z.object({id: z.uuid(), name: z.string()});
export const memberRoleRow = z.object({user_id: z.uuid(), role_id: z.uuid()});

// people: los ids de quienes saben hacerlo.
export type Role = {id: string; name: string; people: string[]};

export function rolesWithPeople(roles: z.infer<typeof roleRow>[], links: z.infer<typeof memberRoleRow>[]): Role[] {
  return roles.map(r => ({...r, people: links.filter(l => l.role_id === r.id).map(l => l.user_id)}))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

// "instructor" e "Instructor" son el mismo puesto; la base solo distingue nombres idénticos.
export const roleExists = (roles: Role[], name: string) =>
  roles.some(r => r.name.localeCompare(name, "es", {sensitivity: "base"}) === 0);

export const togglePerson = (roles: Role[], roleId: string, userId: string): Role[] =>
  roles.map(r => r.id !== roleId ? r
    : {...r, people: r.people.includes(userId) ? r.people.filter(id => id !== userId) : [...r.people, userId]});
