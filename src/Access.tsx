// Entrar con Google y pedir acceso con el nombre.
import {useEffect, useRef, useState, type FormEvent} from "react";
import {loadGoogle, makeNonce} from "./lib/google";
import {googleClientId, loadChapters, sendRequest, signInWithGoogleToken} from "./lib/supabase";
import {useData} from "./useData";
import {field, narrow, primary, secondary} from "./ui";

// Una semana de ejemplo que se enciende al abrir la app, como la grilla.
const lit = [[0, 0, 1, 1, 0, 1, 1], [1, 0, 1, 1, 0, 1, 0], [1, 1, 0, 1, 1, 0, 0], [0, 1, 0, 0, 1, 1, 1]];
function Embers() {
  return (
    <div aria-hidden="true" className="grid grid-cols-7 gap-1.5">
      {lit.flatMap((cells, r) => cells.map((on, c) => on
        ? <span key={`${r}-${c}`} className="h-7 rounded-md bg-go" style={{animation: `ignite .4s ease-out ${(r + c) * 70}ms backwards`}} />
        : <span key={`${r}-${c}`} className="h-7 rounded-md bg-soft" />))}
    </div>);
}

export function Login() {
  const button = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<"load" | "signin" | null>(null);

  useEffect(() => {
    let live = true;
    Promise.all([loadGoogle(), makeNonce()]).then(([google, {nonce, hashed}]) => {
      if (!live || !button.current) return;
      google.initialize({
        client_id: googleClientId,
        nonce: hashed,
        // Al abrir la sesión, onAuthStateChange cambia la pantalla.
        callback: async ({credential}) => {
          const {error} = await signInWithGoogleToken(credential, nonce);
          if (live && error) setError("signin");
        },
      });
      google.renderButton(button.current, {
        type: "standard", size: "large", text: "continue_with", shape: "pill", locale: "es",
        theme: "filled_black",
        width: Math.min(400, button.current.offsetWidth),
      });
    }, () => live && setError("load"));
    return () => { live = false };
  }, []);

  return (
    <div className={`grid gap-8 pt-4 ${narrow}`}>
      <Embers />
      <div className="grid gap-3">
        <h2 className="font-display text-5xl font-extrabold leading-[0.95]">Cada semana, marca cuándo puedes.</h2>
        <p className="text-mut">Con los horarios de todos se arman los equipos.</p>
      </div>
      {/* El iframe de Google es claro: sin esto el navegador le pone fondo blanco en la página oscura. */}
      <div ref={button} className="flex min-h-11 justify-center [color-scheme:light]" />
      {error && <p role="alert" className="text-flame">
        {error === "load" ? "No se pudo cargar el botón de Google. Recarga la página." : "No se pudo entrar. Intenta de nuevo."}
      </p>}
      <a href="privacidad.html" className="inline-flex min-h-11 items-center justify-self-start text-sm text-mut underline underline-offset-4 hover:text-ink">Privacidad</a>
    </div>);
}

export function RequestForm({userId, initialName, onSent}: {userId: string; initialName: string; onSent: (name: string) => void}) {
  const [name, setName] = useState(initialName);
  const [chapters] = useData(loadChapters);
  const [picked, setPicked] = useState("");
  const list = Array.isArray(chapters) ? chapters : [];
  // Con un solo capítulo no se pregunta.
  const chapter = list.length === 1 ? list[0] : picked || null;
  const [state, setState] = useState<"idle" | "sending" | "error">("idle");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setState("sending");
    try {
      await sendRequest(userId, name, chapter);
      onSent(name.trim());
    } catch {
      setState("error");
    }
  }

  return (
    <form onSubmit={submit} className={`grid gap-4 ${narrow}`}>
      <div className="grid gap-1">
        <h2 className="font-display text-5xl font-extrabold leading-none">Hola{initialName ? `, ${initialName.split(" ")[0]}` : ""}</h2>
        <p className="text-mut">Escribe tu nombre para pedir acceso al equipo.</p>
      </div>
      <label className="grid gap-1">
        <span>Tu nombre</span>
        <input required maxLength={60} autoComplete="name" value={name} onChange={e => setName(e.target.value)} className={field} />
      </label>
      {list.length > 1 && <label className="grid gap-1">
        <span>Tu capítulo</span>
        <select required value={picked} onChange={e => setPicked(e.target.value)} className={field}>
          <option value="" disabled>Elige</option>
          {list.map(c => <option key={c}>{c}</option>)}
        </select>
      </label>}
      {chapters === "error" && <p role="alert" className="text-flame">No se pudo cargar. Recarga la página.</p>}
      <button className={primary} disabled={state === "sending" || !name.trim() || !Array.isArray(chapters)}>Pedir acceso</button>
      {state === "error" && <p role="alert" className="text-flame">No se pudo enviar. Intenta de nuevo.</p>}
    </form>);
}

export function Pending({name}: {name: string}) {
  return (
    <div className={`grid gap-6 ${narrow}`}>
      <div className="grid gap-1">
        <h2 className="font-display text-5xl font-extrabold leading-none">Solicitud enviada</h2>
        <p className="text-mut">{name}, cuando te acepten vas a poder cargar tus horarios.</p>
      </div>
      <button type="button" className={secondary} onClick={() => location.reload()}>Revisar de nuevo</button>
    </div>);
}
