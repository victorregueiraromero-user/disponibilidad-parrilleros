// Pestañas, para coordinadores y el administrador: Calendario (los eventos), Equipo (la disponibilidad de todos), Mi horario y Ajustes.
// El staff solo tiene su horario, así que no ve barra.
export type Icon = "calendar" | "team" | "hours" | "settings";
export type Tab = {to: string; label: string; icon: Icon; current: boolean};

export function tabsFor(organizer: boolean, path: string): Tab[] {
  if (!organizer) return [];
  const team = path.startsWith("/equipo"), hours = path.startsWith("/horario"), settings = path.startsWith("/ajustes");
  return [
    {to: "/", label: "Calendario", icon: "calendar", current: !team && !hours && !settings},
    {to: "/equipo", label: "Equipo", icon: "team", current: team},
    {to: "/horario", label: "Mi horario", icon: "hours", current: hours},
    {to: "/ajustes", label: "Ajustes", icon: "settings", current: settings},
  ];
}
