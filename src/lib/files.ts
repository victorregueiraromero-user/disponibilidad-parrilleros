// Convierte la tabla en un archivo de Excel o PDF y lo entrega. Las dos librerías pesan, así que se cargan solo al exportar.
import {COLUMNS, HEADER_COLOR, type Table} from "./export";

export type Format = "xlsx" | "pdf";

// Ancho de cada columna, en letras; el PDF usa las mismas proporciones.
const WIDTHS = [15, 16, 16, 36, 7, 13, 22, 14, 30, 14];

export async function toExcel(table: Table): Promise<Blob> {
  const {default: write} = await import("write-excel-file/browser");
  const cell = {align: "center", alignVertical: "center", wrap: true, fontFamily: "Arial", fontSize: 10, textColor: "#000000", borderStyle: "thin", borderColor: "#000000"} as const;
  const head = {...cell, fontWeight: "bold", backgroundColor: HEADER_COLOR} as const;
  return write([
    [{...head, value: table.title, columnSpan: COLUMNS.length}, ...COLUMNS.slice(1).map(() => null)],
    COLUMNS.map(value => ({...head, value})),
    ...table.rows.map(r => r.cells.map(v => ({...cell, backgroundColor: r.color, ...v === "" ? {} : {value: v}}))),
  ], {sheet: "Eventos", orientation: "landscape", columns: WIDTHS.map(width => ({width}))}).toBlob();
}

export async function toPdf(table: Table): Promise<Blob> {
  const [{jsPDF}, {default: autoTable}] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({orientation: "landscape", unit: "mm", format: "letter"});
  const margin = 8, unit = (doc.internal.pageSize.getWidth() - margin * 2) / WIDTHS.reduce((a, b) => a + b);
  const head = {fillColor: HEADER_COLOR, fontStyle: "bold"} as const;
  autoTable(doc, {
    theme: "grid", margin, rowPageBreak: "avoid",
    styles: {halign: "center", valign: "middle", textColor: 0, lineColor: 0, lineWidth: 0.2, fontSize: 8, cellPadding: 1.5},
    headStyles: head,
    columnStyles: Object.fromEntries(WIDTHS.map((w, i) => [i, {cellWidth: w * unit}])),
    head: [[{content: table.title, colSpan: COLUMNS.length}], [...COLUMNS]],
    body: table.rows.map(r => r.cells.map(content => ({content, styles: {fillColor: r.color}}))),
  });
  return doc.output("blob");
}

const TYPES: Record<Format, string> = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
};

// En celular abre el menú de compartir (WhatsApp, correo…); en computadora, o si no se puede, descarga el archivo.
export async function deliver(table: Table, format: Format) {
  const blob = await (format === "xlsx" ? toExcel(table) : toPdf(table));
  const file = new File([blob], `${table.file}.${format}`, {type: TYPES[format]});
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
