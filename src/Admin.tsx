// Admin: aceptar o rechazar solicitudes y, para el dueño, elegir quién es admin.
import type {Access} from "./lib/access";
import {People} from "./People";
import {Requests} from "./Requests";

export function Admin({access, userId}: {access: Access; userId: string}) {
  return (
    <div className="grid gap-10">
      <Requests />
      {access.owner && <People userId={userId} />}
    </div>);
}
