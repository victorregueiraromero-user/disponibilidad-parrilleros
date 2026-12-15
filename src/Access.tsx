// Entrar con enlace por correo y pedir acceso con el nombre.
import {useState, type FormEvent} from "react";
import {sendLink, sendRequest} from "./lib/supabase";
import {field, primary, secondary} from "./ui";

export function Login({linkFailed}: {linkFailed: boolean}) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "wait" | "error">("idle");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setState("sending");
    const {error} = await sendLink(email);
    setState(!error ? "sent" : error.status === 429 ? "wait" : "error");
  }

  if (state === "sent") return (
    <div className="grid gap-4">
      <p role="status">Te enviamos un enlace a <b className="break-all">{email}</b>. Ábrelo para entrar.</p>
      <button type="button" className={secondary} onClick={() => setState("idle")}>Usar otro correo</button>
    </div>);

  const message =
    state === "wait" ? "Demasiados intentos. Espera unos minutos." :
    state === "error" ? "No se pudo enviar. Intenta de nuevo." :
    state === "idle" && linkFailed ? "El enlace ya no sirve. Pide otro." : null;

  return (
    <form onSubmit={submit} className="grid gap-3">
      <label className="grid gap-1">
        <span>Correo</span>
        <input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className={field} />
      </label>
      <button className={primary} disabled={state === "sending"}>Enviar enlace</button>
      {message && <p role="alert" className="text-acc">{message}</p>}
    </form>);
}

export function RequestForm({userId, onSent}: {userId: string; onSent: (name: string) => void}) {
  const [name, setName] = useState("");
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
