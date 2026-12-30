// El reporte como imagen vertical, para leerlo en WhatsApp sin hacer zoom.
import {HEADER_COLOR, leadText, missingText, type Report} from "./export";

const WIDTH = 1080, PAD = 48, TEXT = 240, INK = "#1c1b1a", MUT = "#5f5952", RED = "#b80018";
const title = (px: number) => `800 ${px}px "Big Shoulders Display Variable"`;
const body = (px: number, bold = false) => `${bold ? 700 : 400} ${px}px system-ui, sans-serif`;

export async function toImage(report: Report): Promise<Blob> {
  await document.fonts.load(title(84));
  const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d")!;
  canvas.width = WIDTH;
  // Se dibuja dos veces: la primera solo para saber cuánto mide, porque los nombres largos ocupan más renglones.
  canvas.height = draw(ctx, report);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, WIDTH, canvas.height);
  draw(ctx, report);
  return new Promise((ok, fail) => canvas.toBlob(b => b ? ok(b) : fail(new Error("Sin imagen")), "image/png"));
}

function draw(ctx: CanvasRenderingContext2D, r: Report): number {
  let y = PAD;
  // Pedazos de texto seguidos, cada uno con su color; baja de renglón entre palabras y parte las que no caben.
  const write = (x: number, font: string, size: number, ...parts: [string, string][]) => {
    ctx.font = font;
    ctx.textBaseline = "top";
    let at = x;
    const space = ctx.measureText(" ").width;
    for (const [text, color] of parts) for (const word of text.split(/\s+/).filter(Boolean)) {
      let rest = word;
      while (rest) {
        if (at > x && at + ctx.measureText(rest).width > WIDTH - PAD) { at = x; y += size * 1.25; }
        let n = rest.length;
        while (n > 1 && at + ctx.measureText(rest.slice(0, n)).width > WIDTH - PAD) n--;
        ctx.fillStyle = color;
        ctx.fillText(rest.slice(0, n), at, y);
        at += ctx.measureText(rest.slice(0, n)).width + space;
        rest = rest.slice(n);
      }
    }
    y += size * 1.25;
  };

  write(PAD, title(84), 80, [r.title, INK]);
  write(PAD, body(34), 34, [r.when, INK]);
  y += 14;
  ctx.fillStyle = HEADER_COLOR;
  ctx.fillRect(PAD, y, WIDTH - PAD * 2, 12);
  y += 40;

  for (const d of r.days) {
    if (!d.items.length) continue;
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.roundRect(PAD, y, WIDTH - PAD * 2, 82, 16);
    ctx.fill();
    ctx.font = title(50);
    ctx.textBaseline = "middle";
    ctx.fillStyle = INK;
    ctx.fillText(`${d.name} ${d.date.split(" ")[0]}`, PAD + 24, y + 43);
    y += 82;
    for (const i of d.items) {
      y += 26;
      ctx.font = title(56);
      ctx.textBaseline = "top";
      ctx.fillStyle = INK;
      ctx.fillText(i.arrival, PAD + 24, y);
      write(TEXT, body(38, true), 38, [i.name, INK]);
      if (i.staff.length || i.missing) write(TEXT, body(34), 34, [i.staff.join(", "), INK], [i.staff.length && i.missing ? `(${missingText(i.missing).toLowerCase()})` : missingText(i.missing), RED]);
      if (i.lead !== null) write(TEXT, body(34), 34, ["MP:", INK], [leadText(i), i.lead ? INK : RED]);
      write(TEXT, body(30), 30, [[i.place, i.pax && `${i.pax} pax`, i.uniform && `uniforme ${i.uniform.toLowerCase()}`, i.code].filter(Boolean).join(", "), MUT]);
      y += 22;
      ctx.fillStyle = "#dddddd";
      ctx.fillRect(PAD, y, WIDTH - PAD * 2, 2);
    }
    y += 30;
  }
  const free = r.days.filter(d => !d.items.length).map(d => d.name.toLowerCase());
  if (free.length) write(PAD, body(30), 30, [`Sin eventos: ${new Intl.ListFormat("es").format(free)}.`, MUT]);
  return Math.ceil(y + PAD - 10);
}
