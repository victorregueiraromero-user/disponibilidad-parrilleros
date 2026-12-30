// Pestañas, solo para quien organiza: Calendario (los eventos), Equipo (la disponibilidad de todos), Mi horario y Admin.
// Quien participa solo tiene su horario, así que no ve barra.
export type Icon = "calendar" | "team" | "hours" | "admin";
export type Tab = {to: string; label: string; icon: Icon; current: boolean};

export function tabsFor(organizer: boolean, path: string): Tab[] {
  if (!organizer) return [];
  const team = path.startsWith("/equipo"), hours = path.startsWith("/horario"), admin = path.startsWith("/admin");
  return [
    {to: "/", label: "Calendario", icon: "calendar", current: !team && !hours && !admin},
    {to: "/equipo", label: "Equipo", icon: "team", current: team},
    {to: "/horario", label: "Mi horario", icon: "hours", current: hours},
    {to: "/admin", label: "Admin", icon: "admin", current: admin},
  ];
}
