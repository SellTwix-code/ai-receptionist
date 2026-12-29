// Runs before each deploy: checks every business file, then prepares what the site needs from them.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import settings from "../settings.js";
import { findProblems, isId } from "../lib/check-business.js";
import { approvedOrigins } from "../lib/domains.js";

const root = new URL("../", import.meta.url);
const ids = readdirSync(new URL("businesses/", root)).filter((f) => f.endsWith(".js")).map((f) => f.slice(0, -3)).sort();
const problems = [];
if (!Number.isInteger(settings.messagesPerDayAllBusinesses) || settings.messagesPerDayAllBusinesses < 1) {
  problems.push(`settings.js: "messagesPerDayAllBusinesses" should be a whole number.`);
}
if (!ids.length) problems.push("The businesses folder is empty.");

const publicCopies = {};
for (const id of ids) {
  if (!isId(id)) {
    problems.push(`${id}.js: use only small letters, numbers and single dashes in the file name, like marias-cafe.js.`);
    continue;
  }
  let b;
  try {
    b = (await import(new URL(`businesses/${id}.js`, root))).default;
  } catch (e) {
    problems.push(`${id}.js can't be read. Look for a missing quote or comma. (${e.message})`);
    continue;
  }
  if (!b) {
    problems.push(`${id}.js: keep the "export default {" line from the original file.`);
    continue;
  }
  const found = findProblems(b);
  problems.push(...found.map((p) => `${id}.js: ${p}`));
  if (found.length) continue;
  const { name, tagline, phone, address, directions, hours, menu, color, limits } = b;
  publicCopies[id] = { name, tagline, phone, address, directions, hours, menu, color, maxMessageCharacters: limits.maxMessageCharacters, approvedOrigins: approvedOrigins(b) };
}
if (problems.length) {
  console.error(`\nPlease fix:\n${problems.map((p) => `  - ${p}`).join("\n")}\n`);
  process.exit(1);
}

rmSync(new URL("public/b/", root), { recursive: true, force: true });
mkdirSync(new URL("public/b/", root), { recursive: true });
for (const [id, copy] of Object.entries(publicCopies)) writeFileSync(new URL(`public/b/${id}.json`, root), JSON.stringify(copy));
writeFileSync(
  new URL("lib/businesses.generated.js", root),
  `// Made by scripts/build.js. Don't edit.\n${ids.map((id, i) => `import b${i} from "../businesses/${id}.js";`).join("\n")}\n\nexport const businesses = {\n${ids.map((id, i) => `  "${id}": b${i},`).join("\n")}\n};\n`,
);
console.log(`Business files look good: ${ids.join(", ")}.`);
