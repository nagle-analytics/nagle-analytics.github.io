/* Shared client-side defensive helpers. D3 is loaded before this file. */
(function (root) {
  "use strict";
  const dprHosts = new Set(["www.cdpr.ca.gov", "files.cdpr.ca.gov", "calpip.cdpr.ca.gov", "apps.cdpr.ca.gov"]);
  function sourceUrl(value) {
    try {
      const url = new URL(value);
      if (url.protocol === "https:" && dprHosts.has(url.hostname) && !url.username && !url.password && !url.port) return url.href;
    } catch (_) { /* Invalid or relative source URLs are unavailable. */ }
    return null;
  }
  function setSourceLink(anchor, value) {
    const url = sourceUrl(value);
    if (url) anchor.setAttribute("href", url);
    else anchor.removeAttribute("href");
    return !!url;
  }
  // Unlike d3.csvParse/d3.csv, csvParseRows uses no dynamic code generation.
  function parseCsv(text, convert) {
    const rows = d3.csvParseRows(text.replace(/^\uFEFF/, ""));
    if (!rows.length) return Object.assign([], {columns: []});
    const columns = rows.shift();
    if (new Set(columns).size !== columns.length || columns.some(c => c === "__proto__" || c === "constructor" || c === "prototype")) {
      throw new Error("Invalid CSV header");
    }
    const data = [];
    rows.forEach((row, i) => {
      if (row.length !== columns.length) throw new Error("CSV column count mismatch");
      const value = Object.create(null);
      columns.forEach((c, j) => { value[c] = row[j]; });
      const record = convert ? convert(value, i, columns) : value;
      if (record != null) data.push(record);
    });
    data.columns = columns;
    return data;
  }
  async function csv(path, convert) {
    const url = new URL(path, location.href);
    if (url.origin !== location.origin || !url.pathname.startsWith(new URL("data/", location.href).pathname)) throw new Error("Unexpected CSV data location");
    const res = await fetch(url, {credentials: "same-origin"});
    if (!res.ok) throw new Error("CSV request failed: " + res.status);
    return parseCsv(await res.text(), convert);
  }
  // Quote potentially executable spreadsheet cells, while preserving genuine
  // numbers (including negative amounts and scientific-notation literals).
  const numberLiteral = /^[+\-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+\-]?\d+)?$/;
  function spreadsheetCell(value) {
    if (typeof value !== "string") return value;
    if (/^[\t\r\n]/.test(value) || (/^\s*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]/.test(value) && !numberLiteral.test(value))) return "'" + value;
    return value;
  }
  function csvFormat(rows, columns) {
    const keys = columns || [...new Set(rows.flatMap(r => Object.keys(r)))];
    return d3.csvFormatRows([keys.map(spreadsheetCell), ...rows.map(r => keys.map(k => spreadsheetCell(r[k])))]);
  }
  root.NagleSecurity = Object.freeze({sourceUrl, setSourceLink, parseCsv, csv, spreadsheetCell, csvFormat});
})(globalThis);

