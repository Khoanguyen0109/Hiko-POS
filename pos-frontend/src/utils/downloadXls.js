const escapeXml = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const cellXml = (value) => {
  if (value == null || value === "") {
    return `<Cell><Data ss:Type="String"></Data></Cell>`;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return `<Cell><Data ss:Type="Number">${value}</Data></Cell>`;
  }
  if (typeof value === "boolean") {
    return `<Cell><Data ss:Type="Boolean">${value ? 1 : 0}</Data></Cell>`;
  }
  return `<Cell><Data ss:Type="String">${escapeXml(value)}</Data></Cell>`;
};

const sanitizeSheetName = (sheetName) => {
  const cleaned = String(sheetName || "Sheet1")
    .replace(/[:\\/?*[\]]/g, " ")
    .trim();
  return (cleaned || "Sheet1").slice(0, 31);
};

export const buildXlsXml = (headers, rows, sheetName = "Sheet1") => {
  const headerRow = `<Row>${headers.map((header) => cellXml(header)).join("")}</Row>`;
  const dataRows = rows
    .map((row) => `<Row>${row.map((cell) => cellXml(cell)).join("")}</Row>`)
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Worksheet ss:Name="${escapeXml(sanitizeSheetName(sheetName))}">
<Table>${headerRow}${dataRows}</Table>
</Worksheet>
</Workbook>`;
};

export const downloadXls = (filename, headers, rows, sheetName = "Sheet1") => {
  const xml = buildXlsXml(headers, rows, sheetName);

  const blob = new Blob(["\uFEFF" + xml], {
    type: "application/vnd.ms-excel;charset=utf-8",
  });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename.endsWith(".xls") ? filename : `${filename}.xls`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
};
