// Pestañas de abajo, solo para quien organiza: Inicio (sus horarios), Equipo (la disponibilidad) y Admin.
// Quien participa solo tiene Inicio, así que no ve barra.
export type Icon = "home" | "team" | "admin";
export type Tab = {to: string; label: string; icon: Icon; current: boolean};

export function tabsFor(organizer: boolean, path: string): Tab[] {
  if (!organizer) return [];
  const team = path.startsWith("/equipo"), admin = path.startsWith("/admin");
  return [
    {to: "/", label: "Inicio", icon: "home", current: !team && !admin},
    {to: "/equipo", label: "Equipo", icon: "team", current: team},
    {to: "/admin", label: "Admin", icon: "admin", current: admin},
  ];
}
