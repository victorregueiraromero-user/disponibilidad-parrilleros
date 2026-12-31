// Pestañas siempre a la vista: en celular, una barra fija abajo; en computadora, una columna fija a la izquierda.
import {useEffect, useState} from "react";
import {Link, useLocation} from "react-router";
import type {Access} from "./lib/access";
import {coursesToReview, type Plan} from "./lib/assign";
import {loadPlan, loadRequests} from "./lib/supabase";
import {tabsFor, type Icon} from "./lib/tabs";
import {today} from "./lib/week";

const ICONS: Record<Icon, string> = {
  hours: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2",
  team: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 21v-1a6 6 0 0 1 12 0v1M16 3.5a4 4 0 0 1 0 7.5M22 21v-1a6 6 0 0 0-4-5.6",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  settings: "M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6zM9 12l2 2 4-4",
};

export function TabBar({access}: {access: Access}) {
  const {pathname} = useLocation();
  const tabs = tabsFor(access.organizer, pathname);
  // Se vuelve a contar al cambiar de pantalla, así baja después de resolver algo.
  const [pending, setPending] = useState<Partial<Record<Icon, number>>>({});
  useEffect(() => {
    if (!access.organizer) return;
    let live = true;
    loadRequests().then(r => live && setPending(p => ({...p, settings: r.length})), () => {});
    loadPlan().then(p => live && setPending(n => ({...n, calendar: coursesToReview(p, today())})), () => {});
    return () => { live = false };
  }, [access.organizer, pathname]);

  // Al asignar o quitar a alguien (Team en Event.tsx) baja o sube sin cambiar de pantalla.
  useEffect(() => {
    const recount = (e: Event) => setPending(n => ({...n, calendar: coursesToReview((e as CustomEvent<Plan>).detail, today())}));
    window.addEventListener("equipo", recount);
    return () => window.removeEventListener("equipo", recount);
  }, []);

  if (!tabs.length) return null;
  return (
    <nav id="secciones" aria-label="Secciones" className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-[#232120] pb-[env(safe-area-inset-bottom)] lg:top-0 lg:right-auto lg:w-52 lg:border-t-0 lg:border-r">
      <ul className="mx-auto grid max-w-xl grid-cols-4 gap-1 px-2 pt-1.5 pb-2 lg:grid-cols-1 lg:px-3 lg:pt-4">
        {tabs.map(t => {
          const count = pending[t.icon] ?? 0;
          return (
            <li key={t.to}>
              <Link to={t.to} aria-current={t.current ? "page" : undefined}
                className={`relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-xs transition duration-150 active:scale-95 lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-base lg:hover:bg-soft ${t.current ? "font-bold text-ink lg:bg-soft" : "font-medium text-mut hover:text-ink"}`}>
                <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={t.current ? 2.4 : 2} strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[t.icon]} /></svg>
                {t.label}
                {count > 0 && <>
                  <span aria-hidden="true" className="absolute top-1 left-[58%] lg:static lg:ml-auto grid h-[18px] min-w-[18px] place-items-center rounded-full bg-acc px-1 text-[11px] font-bold text-white">{count}</span>
                  <span className="sr-only">, {count} por revisar</span>
                </>}
              </Link>
            </li>);
        })}
      </ul>
    </nav>);
}
