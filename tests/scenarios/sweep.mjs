/* Every app page loads cleanly (generic checks only). Login is left out: it has no
 * preferences boot. Run before a demo: node tests/screens.mjs tests/scenarios/sweep.mjs */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const views = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../views");
const pages = fs.readdirSync(views).filter((f) => f.endsWith(".html") && f !== "login.html").sort();

export default { name: "sweep", steps: pages.map((f) => ({ label: f, go: "views/" + f })) };
