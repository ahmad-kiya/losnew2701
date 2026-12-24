/* Loads the prototype's browser scripts (plain IIFEs on `window`) into Node,
 * with an in-memory sessionStorage, so their logic can be unit tested without
 * a browser and without changing the scripts.
 *
 *   const win = load(["js/pages/lead-data.js"]);
 *   win.LOS_LEAD.store.all();
 *
 * Optional `globals` are added to the window first, for scripts that touch a
 * browser object at load time, e.g. load([...], { document: { body: null } }).
 */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "..", "..");

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    clear: () => data.clear()
  };
}

function load(files, globals) {
  const window = Object.assign({ sessionStorage: memoryStorage(), localStorage: memoryStorage(), LOS: {} }, globals);
  window.window = window;
  const ctx = vm.createContext(window);
  const all = files.includes("js/icons.js") ? files : ["js/icons.js"].concat(files);
  for (const f of all) vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
  return window;
}

module.exports = { load };
