import {Link} from "react-router";
import {Arrow} from "./Arrow";
import {quiet} from "./ui";

// Regresar desde un evento o su formulario, que no tienen pestaña propia.
export const Back = ({to, children}: {to: string; children: string}) =>
  <Link to={to} className={`${quiet} -ml-3 gap-1 justify-self-start pl-2`}><Arrow d="M15 6l-6 6 6 6" />{children}</Link>;
