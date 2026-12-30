// Admin: aceptar o rechazar solicitudes, los puestos de los eventos y, para el dueño, elegir quién es admin.
import {useState} from "react";
import type {Access} from "./lib/access";
import {People} from "./People";
import {Requests} from "./Requests";
import {Roles} from "./Roles";

export function Admin({access, userId}: {access: Access; userId: string}) {
  const [accepted, setAccepted] = useState(0);
  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:items-start">
      <Requests onAccept={() => setAccepted(n => n + 1)} />
      {/* key: al aceptar a alguien se vuelve a cargar, para poder marcarlo. */}
      <div className="lg:row-span-2"><Roles key={accepted} /></div>
      {access.owner && <People userId={userId} />}
    </div>);
}
