// Entrar con Google y pedir acceso con el nombre.
import {useEffect, useRef, useState, type FormEvent} from "react";
import {loadGoogle, makeNonce} from "./lib/google";
import {googleClientId, sendRequest, signInWithGoogleToken} from "./lib/supabase";
import {field, primary} from "./ui";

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
    <div className="grid gap-3">
      {/* El iframe de Google es claro: sin esto el navegador le pone fondo blanco en la página oscura. */}
      <p className="text-mut">Entra para cargar tus horarios de la semana.</p>
      <div ref={button} className="flex min-h-11 justify-center [color-scheme:light]" />
      {error && <p role="alert" className="text-acc">
        {error === "load" ? "No se pudo cargar el botón de Google. Recarga la página." : "No se pudo entrar. Intenta de nuevo."}
      </p>}
    </div>);
}

export function RequestForm({userId, initialName, onSent}: {userId: string; initialName: string; onSent: (name: string) => void}) {
  const [name, setName] = useState(initialName);
  const [state, setState] = useState<"idle" | "sending" | "error">("idle");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setState("sending");
    try {
      await sendRequest(userId, name);
      onSent(name.trim());
    } catch {
      setState("error");
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3">
      <label className="grid gap-1">
        <span>Tu nombre</span>
        <input required maxLength={60} autoComplete="name" value={name} onChange={e => setName(e.target.value)} className={field} />
      </label>
      <button className={primary} disabled={state === "sending" || !name.trim()}>Pedir acceso</button>
      {state === "error" && <p role="alert" className="text-acc">No se pudo enviar. Intenta de nuevo.</p>}
    </form>);
}

export function Pending({name}: {name: string}) {
  return (
    <div className="grid gap-1">
      <p className="font-display text-2xl font-bold">Solicitud enviada</p>
      <p className="text-mut">{name}, falta que te acepten.</p>
    </div>);
}
