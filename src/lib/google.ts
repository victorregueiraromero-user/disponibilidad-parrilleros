// Botón oficial "Continuar con Google" (Google Identity Services): Google entrega un token de identidad
// en una ventana emergente y Supabase abre la sesión con él (signInWithIdToken), sin salir de la app.
// Referencia: developers.google.com/identity/gsi/web/reference/js-reference

type CredentialResponse = {credential: string};
type GoogleId = {
  initialize(config: {client_id: string; callback: (r: CredentialResponse) => void; nonce: string}): void;
  renderButton(parent: HTMLElement, options: {type: "standard"; theme: "outline" | "filled_black"; size: "large";
    text: "continue_with"; shape: "pill"; width: number; locale: string}): void;
};
declare global { interface Window { google?: {accounts: {id: GoogleId}} } }

let script: Promise<GoogleId> | undefined;

export function loadGoogle(): Promise<GoogleId> {
  script ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client?hl=es";
    s.async = true;
    s.onload = () => window.google ? resolve(window.google.accounts.id) : reject(new Error("sin google"));
    s.onerror = () => { script = undefined; reject(new Error("no cargó")); };
    document.head.append(s);
  });
  return script;
}

// Supabase pide el nonce tal cual y Google lo recibe en SHA-256 hexadecimal (docs de Supabase, "Google pre-built").
export async function makeNonce(): Promise<{nonce: string; hashed: string}> {
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce));
  return {nonce, hashed: [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("")};
}
