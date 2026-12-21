#!/usr/bin/env node
/** CI gate: every locale must have exactly the same message keys as `en`. */
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const locales = ["en", "fr", "es"];

function flatten(obj, prefix = "", out = []) {
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) flatten(value, path, out);
    else out.push(path);
  }
  return out;
}

const catalogs = {};
for (const locale of locales) {
  try {
    catalogs[locale] = JSON.parse(readFileSync(resolve(root, "messages", `${locale}.json`), "utf8"));
  } catch (error) {
    console.error(`i18n: cannot read messages/${locale}.json: ${error.message}`);
    process.exit(1);
  }
}

const reference = flatten(catalogs.en).sort();
let failed = false;
for (const locale of locales) {
  const keys = flatten(catalogs[locale]).sort();
  const missing = reference.filter((k) => !keys.includes(k));
  const extra = keys.filter((k) => !reference.includes(k));
  const empty = keys.filter((k) => {
    const v = k.split(".").reduce((o, p) => (o ? o[p] : undefined), catalogs[locale]);
    return typeof v === "string" && v.trim() === "";
  });
  if (missing.length || extra.length || empty.length) {
    failed = true;
    console.error(`i18n: messages/${locale}.json is out of sync (${keys.length} keys vs ${reference.length})`);
    if (missing.length) console.error(`  missing: ${missing.join(", ")}`);
    if (extra.length) console.error(`  extra:   ${extra.join(", ")}`);
    if (empty.length) console.error(`  empty:   ${empty.join(", ")}`);
  } else {
    console.log(`i18n: ${locale} OK (${keys.length} keys)`);
  }
}
if (failed) process.exit(1);
console.log("i18n: all locales complete");
