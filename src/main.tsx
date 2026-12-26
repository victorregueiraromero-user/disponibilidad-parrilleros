import {StrictMode, useEffect, useState} from "react";
import {createRoot} from "react-dom/client";
import {HashRouter, Routes, Route, useLocation} from "react-router";
import type {Session} from "@supabase/supabase-js";
import "./styles.css";
import {step, type Access} from "./lib/access";
import {z} from "zod";
import {loadAccess, supabase} from "./lib/supabase";
import {Login, Pending, RequestForm} from "./Access";
import {Home, TeamLinks} from "./Home";
import {People} from "./People";
import {Requests} from "./Requests";
import {TabBar} from "./Tabs";
import {Team} from "./Team";
import {Week} from "./Week";
import {editableWeeks} from "./lib/week";
import {quiet} from "./ui";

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
  return (<>
    <Routes>
      <Route path="/" element={<Home access={access} userId={userId!} />} />
      {access.member && <Route path="/semana/:monday" element={<Week userId={userId!} />} />}
      {access.organizer && <Route path="/solicitudes" element={<Requests />} />}
      {access.organizer && <Route path="/equipo" element={<TeamLinks current={editableWeeks()[0]} owner={access.owner} />} />}
      {access.organizer && <Route path="/equipo/:monday" element={<Team />} />}
      {access.owner && <Route path="/personas" element={<People userId={userId!} />} />}
    </Routes>
    <TabBar access={access} />
  </>);
}

function App() {
  const session = useSession();
  const {pathname} = useLocation();
  return (
    <div className="max-w-xl mx-auto px-4 pb-28">
      <header className="flex items-center justify-between gap-3 py-4">
        <h1 className="flex items-center gap-2 font-display text-2xl font-extrabold">
          {/* La marca: cuatro casillas, tres encendidas. */}
          <span aria-hidden="true" className="grid grid-cols-2 gap-0.5">
            <span className="size-2.5 rounded-sm bg-acc" /><span className="size-2.5 rounded-sm bg-acc" />
            <span className="size-2.5 rounded-sm bg-soft" /><span className="size-2.5 rounded-sm bg-acc" />
          </span>
          Disponibilidad
        </h1>
        {session && pathname === "/" && <button type="button" className={`${quiet} -mr-3`} onClick={() => supabase.auth.signOut()}>Salir</button>}
      </header>
      <main><Content session={session} /></main>
    </div>);
}

createRoot(document.getElementById("root")!).render(<StrictMode><HashRouter><App /></HashRouter></StrictMode>);
