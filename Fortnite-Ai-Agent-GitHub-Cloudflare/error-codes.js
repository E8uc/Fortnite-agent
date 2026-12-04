/* Users get a short code; the file, line and message go to the console and to
 * FNAAErrors.lookup(code) on the same device.
 */
(() => {
  "use strict";

  const STORE = "fnaa.errorLog";
  const LIMIT = 40;

  // FNV-1a: the same fault in the same place always gets the same code.
  function hash(text) {
    let value = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
      value = Math.imul(value ^ text.charCodeAt(i), 0x01000193);
    }
    return (value >>> 0).toString(16).padStart(8, "0").toUpperCase();
  }

  function where(error) {
    const frame = String(error?.stack || "")
      .match(/([\w.-]+\.(?:js|mjs))(?:\?[^:\s)]*)?:(\d+):(\d+)/);
    return frame ? { file: frame[1], line: Number(frame[2]), column: Number(frame[3]) } : null;
  }

  function read() {
    try {
      return JSON.parse(sessionStorage.getItem(STORE)) || [];
    } catch {
      return [];
    }
  }

  function record(area, error) {
    const message = String(error?.message || error || "Unknown error").split("\n")[0].slice(0, 300);
    const at = where(error);
    const code = `${area}-${hash(`${at?.file}:${at?.line}:${message.replace(/\d{4,}/g, "#")}`)}`;
    const entry = { code, file: at?.file || "unknown", line: at?.line || 0, message, time: new Date().toISOString() };

    try {
      sessionStorage.setItem(STORE, JSON.stringify([entry, ...read().filter(x => x.code !== code)].slice(0, LIMIT)));
    } catch {}

    console.warn(`[${code}] ${entry.file}:${entry.line} ${message}`, error);
    return code;
  }

  const text = (area, error) => `Oh u catched me , i am ${record(area, error)}`;

  globalThis.addEventListener?.("error", event => {
    if (event.error) record("JS", event.error);
  });
  globalThis.addEventListener?.("unhandledrejection", event => {
    if (event.reason?.name !== "AbortError") record("PR", event.reason);
  });

  globalThis.FNAAErrors = Object.freeze({
    text,
    record,
    list: read,
    lookup: code => read().find(x => x.code === String(code).trim().toUpperCase()) || null
  });
})();
