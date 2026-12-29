// Runs before each deploy: checks business.js, then writes the public copy for the web page.
import { writeFileSync } from "node:fs";
import business from "../business.js";
import { findProblems } from "../lib/check-business.js";

const problems = findProblems(business);
if (problems.length) {
  console.error(`\nPlease fix business.js:\n${problems.map((p) => `  - ${p}`).join("\n")}\n`);
  process.exit(1);
}
const { name, tagline, phone, address, directions, hours, menu, limits } = business;
writeFileSync(
  new URL("../public/business.json", import.meta.url),
  JSON.stringify({ name, tagline, phone, address, directions, hours, menu, maxMessageCharacters: limits.maxMessageCharacters }),
);
console.log(`business.js looks good (${name}).`);
