// Barra de pestañas fija abajo: siempre se ve dónde estás y se cambia de sección con un toque.
import {useEffect, useState} from "react";
import {Link, useLocation} from "react-router";
import type {Access} from "./lib/access";
import {loadRequests} from "./lib/supabase";
import {tabsFor, type Icon} from "./lib/tabs";
import {editableWeeks} from "./lib/week";

const ICONS: Record<Icon, string> = {
  home: "M3 11l9-7 9 7M5 10v10h14V10",
  week: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5",
  team: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 21v-1a6 6 0 0 1 12 0v1M16 3.5a4 4 0 0 1 0 7.5M22 21v-1a6 6 0 0 0-4-5.6",
  inbox: "M4 4h16v12H8l-4 4zM8 9h8M8 12h5",
};

export function TabBar({access}: {access: Access}) {
  const {pathname} = useLocation();
  const tabs = tabsFor(access.organizer, pathname, editableWeeks());
  // Se vuelve a contar al cambiar de pantalla, así baja después de aceptar o rechazar.
  const [pending, setPending] = useState(0);
  useEffect(() => {
    if (!access.organizer) return;
    let live = true;
    loadRequests().then(r => live && setPending(r.length), () => {});
    return () => { live = false };
  }, [access.organizer, pathname]);

  return (
    <nav aria-label="Secciones" className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-[#232120] pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto grid max-w-xl grid-cols-3 gap-1 px-2 pt-1.5 pb-2">
        {tabs.map(t => {
          const badge = t.icon === "inbox" && pending > 0;
          return (
            <li key={t.to}>
              <Link to={t.to} aria-current={t.current ? "page" : undefined}
                className={`relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-xs transition duration-150 active:scale-95 ${t.current ? "font-bold text-acc" : "font-medium text-mut hover:text-ink"}`}>
                <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={t.current ? 2.4 : 2} strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[t.icon]} /></svg>
                {t.label}
                {badge && <>
                  <span aria-hidden="true" className="absolute top-1 left-[58%] grid h-[18px] min-w-[18px] place-items-center rounded-full bg-acc px-1 text-[11px] font-bold text-bg">{pending}</span>
                  <span className="sr-only">, {pending} por revisar</span>
                </>}
              </Link>
            </li>);
        })}
      </ul>
    </nav>);
}
