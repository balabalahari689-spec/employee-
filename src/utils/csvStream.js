const { Readable } = require('stream');

function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  let str = String(value);
  // Neutralize CSV formula injection for spreadsheet apps
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Streams an array (or iterable/async iterable) of row objects as a CSV HTTP download
 * using Node.js Readable streams.
 */
function streamCsvResponse(res, filename, columns, rows) {
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
  res.setHeader('Cache-Control', 'no-store');

  const headerLine = columns.map((c) => escapeCsvCell(c.label)).join(',') + '\r\n';
  const source = Readable.from(
    (async function* generate() {
      yield '\uFEFF'; // UTF-8 BOM for Excel compatibility
      yield headerLine;
      for await (const row of rows) {
        const line =
          columns
            .map((c) => {
              const raw = typeof c.value === 'function' ? c.value(row) : row[c.key];
              return escapeCsvCell(raw);
            })
            .join(',') + '\r\n';
        yield line;
      }
    })()
  );

  source.on('error', (err) => {
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: 'Failed to generate CSV report.' });
    } else {
      res.destroy(err);
    }
  });

  source.pipe(res);
}

module.exports = {
  escapeCsvCell,
  streamCsvResponse,
};
