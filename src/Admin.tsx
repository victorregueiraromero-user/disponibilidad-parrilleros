// Admin: aceptar o rechazar solicitudes, los puestos de los cursos y, para el dueño, elegir quién es admin.
import {useState} from "react";
import type {Access} from "./lib/access";
import {People} from "./People";
import {Requests} from "./Requests";
import {Roles} from "./Roles";

export function Admin({access, userId}: {access: Access; userId: string}) {
  const [accepted, setAccepted] = useState(0);
  return (
    <div className="grid gap-10">
      <Requests onAccept={() => setAccepted(n => n + 1)} />
      {/* key: al aceptar a alguien se vuelve a cargar, para poder marcarlo. */}
      <Roles key={accepted} />
      {access.owner && <People userId={userId} />}
    </div>);
}
