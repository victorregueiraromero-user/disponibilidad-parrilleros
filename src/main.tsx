import {StrictMode} from "react";
import {createRoot} from "react-dom/client";
import {HashRouter, Routes, Route} from "react-router";
import "./styles.css";
import {editableWeeks, weekLabel} from "./lib/week";

function Home() {
  const [current, next] = editableWeeks();
  return (
    <ul className="divide-y divide-line border-y border-line">
      <li className="flex justify-between gap-3 py-3"><span>Esta semana</span><span className="text-mut">{weekLabel(current)}</span></li>
      <li className="flex justify-between gap-3 py-3"><span>Próxima</span><span className="text-mut">{weekLabel(next)}</span></li>
    </ul>);
}

function App() {
  return (
    <div className="max-w-xl mx-auto px-4 pb-16">
      <header className="py-4"><h1 className="text-xl font-bold">Disponibilidad</h1></header>
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
        </Routes>
      </main>
    </div>);
}

createRoot(document.getElementById("root")!).render(<StrictMode><HashRouter><App /></HashRouter></StrictMode>);
