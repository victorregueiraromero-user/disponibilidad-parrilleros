// Entrar con Google y pedir acceso con el nombre.
import {useEffect, useState, type FormEvent} from "react";
import {sendRequest, signInWithGoogle} from "./lib/supabase";
import {field, primary} from "./ui";

export function Login({failed}: {failed: boolean}) {
  const [state, setState] = useState<"idle" | "going" | "error">("idle");

  // Si vuelve con "atrás" desde Google, el navegador puede restaurar la página con el botón desactivado.
  useEffect(() => {
    const reset = (e: PageTransitionEvent) => { if (e.persisted) setState("idle"); };
    addEventListener("pageshow", reset);
    return () => removeEventListener("pageshow", reset);
  }, []);

  async function go() {
    setState("going");
    const {error} = await signInWithGoogle();
    if (error) setState("error");
  }

  return (
    <div className="grid gap-3">
      <button type="button" className={primary} disabled={state === "going"} onClick={go}>Entrar con Google</button>
      {(state === "error" || (state === "idle" && failed)) && <p role="alert" className="text-acc">No se pudo entrar. Intenta de nuevo.</p>}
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
      <p className="font-semibold">Solicitud enviada</p>
      <p className="text-mut">{name}, falta que te acepten.</p>
    </div>);
}
