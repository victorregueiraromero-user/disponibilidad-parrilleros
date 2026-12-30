// Convierte el reporte en imagen, PDF o Excel y lo entrega. Las dos librerías pesan, así que se cargan solo al compartir.
import type {RowInput} from "jspdf-autotable";
import {HEADER_COLOR, leadText, missingText, type Report} from "./export";
import {toImage} from "./image";

export type Format = "png" | "pdf" | "xlsx";
const RED = "#B80018";

const COLUMNS = ["DÍA", "FECHA", "CAPÍTULO", "STAFF", "PAX", "LLEGADA", "MP", "CÓDIGO", "EVENTO", "UNIFORME"];
const WIDTHS = [15, 16, 16, 36, 7, 13, 24, 14, 30, 14]; // en letras

// Las mismas columnas que el Excel de siempre, para seguir editándolo ahí.
export async function toExcel(report: Report): Promise<Blob> {
  const {default: write} = await import("write-excel-file/browser");
  const cell = {align: "center", alignVertical: "center", wrap: true, fontFamily: "Arial", fontSize: 10, textColor: "#000000", borderStyle: "thin", borderColor: "#000000"} as const;
  const head = {...cell, fontWeight: "bold", backgroundColor: HEADER_COLOR} as const;
  const rows = report.days.flatMap(d => (d.items.length ? d.items : [null]).map(i => ({color: d.color, cells: [d.name.toUpperCase(), d.date,
    ...i ? [i.place, [i.staff.join(", "), missingText(i.missing)].filter(Boolean).join(". "), i.pax ?? "", i.arrival, leadText(i), i.code, i.name, i.uniform.toUpperCase()] : Array<string>(8).fill("")]})));
  return write([
    [{...head, value: `${report.title.toUpperCase()}, ${report.when}`, columnSpan: COLUMNS.length}, ...COLUMNS.slice(1).map(() => null)],
    COLUMNS.map(value => ({...head, value})),
    ...rows.map(r => r.cells.map(v => ({...cell, backgroundColor: r.color, ...v === "" ? {} : {value: v}}))),
  ], {sheet: "Eventos", orientation: "landscape", columns: WIDTHS.map(width => ({width}))}).toBlob();
}

// El color del día, muy claro, para las filas de sus eventos.
const tint = (hex: string) => [1, 3, 5].map(i => Math.round(255 - (255 - parseInt(hex.slice(i, i + 2), 16)) * .18)) as [number, number, number];

export async function toPdf(report: Report): Promise<Blob> {
  const [{jsPDF}, {default: autoTable}] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({orientation: "landscape", unit: "mm", format: "letter"});
  const margin = 10, right = doc.internal.pageSize.getWidth() - margin;
  doc.setTextColor(28, 27, 26).setFont("helvetica", "bold").setFontSize(24).text(report.title, margin, 19);
  doc.setFontSize(11).text(report.when, right, 13.5, {align: "right"});
  doc.setFont("helvetica", "normal").setFontSize(10).text(`${report.courses === 1 ? "1 evento" : `${report.courses} eventos`}, ${report.pax} pax`, right, 19, {align: "right"});
  doc.setFillColor(HEADER_COLOR).rect(margin, 23, right - margin, 1.4, "F");
  // Las celdas de staff a las que les falta gente, con lo que va en rojo.
  const late = new Map<unknown, string>();
  const body: RowInput[] = report.days.flatMap((d): RowInput[] => {
    const name = {content: `${d.name}\n${d.date}`, styles: {fillColor: d.color, fontStyle: "bold" as const}};
    if (!d.items.length) return [[name, {content: "Sin eventos", colSpan: 7, styles: {textColor: 95, fontSize: 8.5}}]];
    return d.items.map((i, at) => {
      const fillColor = tint(d.color), red = {fillColor, textColor: RED, fontStyle: "bold" as const};
      const staff = {content: [i.staff.join(", "), missingText(i.missing)].filter(Boolean).join("\n"), styles: i.staff.length || !i.missing ? {fillColor} : red};
      if (i.staff.length && i.missing) late.set(staff, missingText(i.missing));
      return [at ? {content: "", styles: {fillColor: d.color}} : name,
        {content: i.arrival, styles: {fillColor, fontStyle: "bold" as const, fontSize: 12}},
        {content: [i.name, i.code].filter(Boolean).join("\n"), styles: {fillColor, fontStyle: "bold" as const}},
        {content: i.place, styles: {fillColor}}, {content: i.pax ?? "", styles: {fillColor, halign: "center" as const}},
        {content: leadText(i), styles: i.lead === "" ? red : {fillColor}},
        staff,
        {content: i.uniform, styles: {fillColor}}];
    });
  });
  const line = 9.5 * 1.15 / doc.internal.scaleFactor;
  autoTable(doc, {
    theme: "plain", margin, startY: 28, rowPageBreak: "avoid",
    styles: {valign: "middle", textColor: [28, 27, 26], fontSize: 9.5, cellPadding: 2.2, minCellHeight: 13, lineColor: [207, 202, 195], lineWidth: {bottom: .2}},
    headStyles: {fillColor: HEADER_COLOR, fontStyle: "bold", minCellHeight: 8},
    columnStyles: Object.fromEntries([28, 20, 52, 34, 13, 40, 49.4, 23].map((cellWidth, i) => [i, {cellWidth}])),
    head: [["Día", "Llegada", "Evento", "Capítulo", "Pax", "MP", "Staff", "Uniforme"]],
    body,
    // "Falta 1" va en rojo debajo de los nombres: la celda es de un solo color, así que esa línea se escribe aparte.
    willDrawCell: ({cell}) => { if (late.has(cell.raw)) cell.text = [...cell.text.slice(0, -1), ""]; },
    didDrawCell: ({cell}) => {
      const missing = late.get(cell.raw);
      if (!missing) return;
      doc.setTextColor(RED).setFont("helvetica", "bold").setFontSize(9.5)
        .text(missing, cell.x + 2.2, cell.y + cell.height / 2 + (cell.text.length / 2 - .25) * line);
    },
  });
  return doc.output("blob");
}

const CREATE: Record<Format, (r: Report) => Promise<Blob>> = {png: toImage, pdf: toPdf, xlsx: toExcel};
const TYPES: Record<Format, string> = {
  png: "image/png",
  pdf: "application/pdf",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

// En celular abre el menú de compartir (WhatsApp, correo…); en computadora, o si no se puede, descarga el archivo.
export async function deliver(report: Report, format: Format) {
  const blob = await CREATE[format](report);
  const file = new File([blob], `${report.file}.${format}`, {type: TYPES[format]});
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({files: [file]})) {
    try {
      return await navigator.share({files: [file]});
    } catch (e) {
      // Cerró el menú sin elegir: no hay nada más que hacer. Con cualquier otro fallo se descarga.
      if (e instanceof DOMException && e.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(file), link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
