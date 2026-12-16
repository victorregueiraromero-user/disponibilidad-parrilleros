// Se compila a dist/, que se publica en GitHub Pages. vitest usa esta misma configuración.
import {defineConfig} from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  base: "./", // rutas relativas: funciona en /disponibilidad-parrilleros/ y en local
  plugins: [react(), tailwindcss()],
  // Google pide este encabezado para probar su botón en http://localhost (developers.google.com/identity/gsi/web/guides/get-google-api-clientid).
  server: {headers: {"Referrer-Policy": "no-referrer-when-downgrade"}},
});
