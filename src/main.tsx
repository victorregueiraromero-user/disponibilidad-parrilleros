import {StrictMode, useEffect, useState} from "react";
import {createRoot} from "react-dom/client";
import {HashRouter, Link, Routes, Route} from "react-router";
import type {Session} from "@supabase/supabase-js";
import "./styles.css";
import {editableWeeks, weekLabel} from "./lib/week";
import {step, type Access} from "./lib/access";
import {z} from "zod";
import {loadAccess, supabase} from "./lib/supabase";
import {Login, Pending, RequestForm} from "./Access";
import {Requests} from "./Requests";
import {Team} from "./Team";
import {Week} from "./Week";
import {quiet, secondary} from "./ui";

// Los miembros abren cada semana para cargarla; quien organiza sin ser miembro solo las ve.
function Home({access}: {access: Access}) {
  const [current, next] = editableWeeks();
  const row = (label: string, monday: string) => {
    const content = <span className="flex flex-1 justify-between gap-3"><span>{label}</span><span className="text-mut">{weekLabel(monday)}</span></span>;
    return (
      <li key={monday}>
        {access.member
          ? <Link to={`/semana/${monday}`} className="group -mx-3 flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 py-3 transition hover:bg-soft active:bg-soft">{content}<span aria-hidden="true" className="text-acc transition group-hover:translate-x-0.5">›</span></Link>
          : <div className="flex justify-between gap-3 py-3">{content}</div>}
      </li>);
  };
  return (
    <div className="grid gap-6">
      <ul className="divide-y divide-line border-y border-line">
        {row("Esta semana", current)}
        {row("Próxima", next)}
      </ul>
      {access.organizer && <Link to={`/equipo/${current}`} className={`${secondary} inline-flex items-center justify-center`}>Ver disponibilidad</Link>}
      {access.organizer && <Link to="/solicitudes" className={`${secondary} inline-flex items-center justify-center`}>Solicitudes</Link>}
    </div>);
}

// undefined mientras se lee la sesión guardada.
function useSession() {
  const [session, setSession] = useState<Session | null>();
  useEffect(() => {
    const {data} = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}

function useAccess(userId: string | undefined) {
  const [access, setAccess] = useState<Access | "error">();
  useEffect(() => {
    setAccess(undefined);
    if (!userId) return;
    let live = true;
    loadAccess(userId).then(a => live && setAccess(a), () => live && setAccess("error"));
    return () => { live = false };
  }, [userId]);
  return [access, setAccess] as const;
}

function Content({session}: {session: Session | null | undefined}) {
  const userId = session?.user.id;
  const [access, setAccess] = useAccess(userId);

  if (session === null) return <Login />;
  if (session === undefined || access === undefined) return <p className="text-mut">Cargando…</p>;
  if (access === "error") return <p role="alert" className="text-acc">No se pudo cargar. Recarga la página.</p>;

  const s = step(access);
  if (s === "name") {
    // Google manda el nombre de la cuenta: se propone, y la persona lo puede cambiar.
    const googleName = z.string().catch("").parse(session.user.user_metadata.full_name).slice(0, 60);
    return <RequestForm userId={userId!} initialName={googleName} onSent={name => setAccess({...access, name})} />;
  }
  if (s === "pending") return <Pending name={access.name!} />;
  return (
    <Routes>
      <Route path="/" element={<Home access={access} />} />
      {access.member && <Route path="/semana/:monday" element={<Week userId={userId!} />} />}
      {access.organizer && <Route path="/solicitudes" element={<Requests />} />}
      {access.organizer && <Route path="/equipo/:monday" element={<Team />} />}
    </Routes>);
}

function App() {
  const session = useSession();
  return (
    <div className="max-w-xl mx-auto px-4 pb-16">
      <header className="flex items-center justify-between gap-3 py-4">
        <h1 className="font-display text-3xl font-extrabold">Disponibilidad</h1>
        {session && <button type="button" className={`${quiet} -mr-3`} onClick={() => supabase.auth.signOut()}>Salir</button>}
      </header>
      <main><Content session={session} /></main>
    </div>);
}

createRoot(document.getElementById("root")!).render(<StrictMode><HashRouter><App /></HashRouter></StrictMode>);
