// Pestañas de abajo: quien organiza va entre Inicio, Equipo y Solicitudes; quien participa, entre Inicio y sus dos semanas.
export type Icon = "home" | "week" | "team" | "inbox";
export type Tab = {to: string; label: string; icon: Icon; current: boolean};

export function tabsFor(organizer: boolean, path: string, [current, next]: string[]): Tab[] {
  const tabs = organizer
    ? [
        {to: "/", label: "Inicio", icon: "home" as const, on: !/^\/(equipo|personas|solicitudes)/.test(path)},
        {to: "/equipo", label: "Equipo", icon: "team" as const, on: /^\/(equipo|personas)/.test(path)},
        {to: "/solicitudes", label: "Solicitudes", icon: "inbox" as const, on: path.startsWith("/solicitudes")},
      ]
    : [
        {to: "/", label: "Inicio", icon: "home" as const, on: path !== `/semana/${current}` && path !== `/semana/${next}`},
        {to: `/semana/${current}`, label: "Esta semana", icon: "week" as const, on: path === `/semana/${current}`},
        {to: `/semana/${next}`, label: "Próxima", icon: "week" as const, on: path === `/semana/${next}`},
      ];
  return tabs.map(({on, ...t}) => ({...t, current: on}));
}
