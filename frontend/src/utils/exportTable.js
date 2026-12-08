const escapeCsvCell = (val) => {
  const str = val == null ? '' : String(val).replace(/\r?\n/g, ' ').trim();
  if (/[",;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const escapeXml = (val) =>
  String(val == null ? '' : val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const sanitizeSheetName = (name) =>
  String(name || 'Data')
    .replace(/[\\/?*[\]:]/g, '')
    .slice(0, 31) || 'Sheet';

export const downloadCsvFile = ({ filename, headers, rows }) => {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  // UTF-8 BOM agar Microsoft Excel langsung mengenali karakter Indonesia dengan benar
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
};

export const downloadMultiSheetExcel = ({ filename, sheets }) => {
  const validSheets = (sheets || []).filter((s) => s && s.headers?.length);
  if (validSheets.length === 0) return;

  const worksheetsXml = validSheets
    .map((sheet) => {
      const headerXml = `<Row ss:StyleID="Header">${sheet.headers
        .map((h) => `<Cell><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`)
        .join('')}</Row>`;

      const rowsXml = (sheet.rows || [])
        .map(
          (row) =>
            `<Row>${row
              .map((cell) => {
                const isNum = typeof cell === 'number' && Number.isFinite(cell);
                const type = isNum ? 'Number' : 'String';
                return `<Cell ss:StyleID="Body"><Data ss:Type="${type}">${escapeXml(cell)}</Data></Cell>`;
              })
              .join('')}</Row>`
        )
        .join('');

      return `<Worksheet ss:Name="${escapeXml(sanitizeSheetName(sheet.name))}"><Table>${headerXml}${rowsXml}</Table></Worksheet>`;
    })
    .join('');

  const workbookXml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Header">
   <Font ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#0B4F3A" ss:Pattern="Solid"/>
   <Alignment ss:Vertical="Center" ss:WrapText="1"/>
  </Style>
  <Style ss:ID="Body">
   <Alignment ss:Vertical="Top" ss:WrapText="1"/>
  </Style>
 </Styles>
 ${worksheetsXml}
</Workbook>`;

  const blob = new Blob([workbookXml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  triggerDownload(blob, filename.endsWith('.xls') ? filename : `${filename}.xls`);
};

const triggerDownload = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
