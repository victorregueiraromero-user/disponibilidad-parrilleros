// Ajustes: el coordinador ve las solicitudes de su capítulo y marca quién sabe cada puesto; el administrador, además,
// da los roles y cambia los puestos y los capítulos.
import {useState} from "react";
import {roleOf, type Access} from "./lib/access";
import {loadChapters} from "./lib/supabase";
import {Chapters} from "./Chapters";
import {People} from "./People";
import {Requests} from "./Requests";
import {Roles} from "./Roles";
import {useData} from "./useData";

export function Settings({access, userId}: {access: Access; userId: string}) {
  const [chapters, setChapters] = useData(loadChapters);
  // Al aceptar a alguien o cambiar un rol o un puesto, las otras listas se vuelven a cargar (key).
  const [accepted, setAccepted] = useState(0);
  const [changed, setChanged] = useState(0);
  const [marked, setMarked] = useState(0);
  return (
    <div className="grid gap-6">
      <p className="text-mut wrap-anywhere">{access.name && `${access.name}, `}{roleOf(access)}</p>
      <div className="grid gap-10 lg:grid-cols-2 lg:items-start">
        <div className="grid min-w-0 gap-10">
          <Requests all={access.owner} onAccept={() => setAccepted(n => n + 1)} />
          {access.owner && <People key={`${accepted}-${marked}`} userId={userId} chapters={Array.isArray(chapters) ? chapters : []} onChange={() => setChanged(n => n + 1)} />}
        </div>
        <div className="grid min-w-0 gap-10">
          <Roles key={`${accepted}-${changed}`} access={access} onLead={() => setMarked(n => n + 1)} />
          {access.owner && <Chapters list={chapters} onList={setChapters} />}
        </div>
      </div>
    </div>);
}
