/**
 * npm run validate
 * Validates every JSON file under data/ against schemas/index.ts and checks that
 * any source marked official:true comes from a domain on the sources/ whitelist.
 * Exit code 1 on any error, so slash commands can loop until it passes.
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileSchemas } from "../schemas";

const root = process.cwd();
const dataDir = join(root, "data");
const sourcesDir = join(root, "sources");

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith(".json") ? [p] : [];
  });
}

const officialDomains = new Set<string>();
for (const f of walk(sourcesDir)) {
  const wl = JSON.parse(readFileSync(f, "utf8")) as { sources: Array<{ domains: string[] }> };
  for (const s of wl.sources) for (const d of s.domains) officialDomains.add(d.toLowerCase());
}
const isOfficialHost = (url: string) => {
  const host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  for (const d of officialDomains) if (host === d || host.endsWith("." + d)) return true;
  return false;
};

function collectSources(v: unknown, path: string, out: Array<{ path: string; url: string; official: boolean }>) {
  if (Array.isArray(v)) v.forEach((x, i) => collectSources(x, `${path}[${i}]`, out));
  else if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (typeof o.url === "string" && typeof o.official === "boolean" && "publisher" in o) {
      out.push({ path, url: o.url, official: o.official });
    }
    for (const [k, x] of Object.entries(o)) collectSources(x, path ? `${path}.${k}` : k, out);
  }
}

let errors = 0;
let checked = 0;
const files = walk(dataDir);
for (const file of files) {
  const rel = relative(dataDir, file).split(sep).join("/");
  const entry = fileSchemas.find((s) => s.pattern.test(rel));
  if (!entry) {
    console.error(`✗ data/${rel}: no schema matches this path`);
    errors++;
    continue;
  }
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    console.error(`✗ data/${rel}: invalid JSON (${(e as Error).message})`);
    errors++;
    continue;
  }
  const res = entry.schema.safeParse(json);
  if (!res.success) {
    errors++;
    console.error(`✗ data/${rel} (${entry.name})`);
    for (const issue of res.error.issues.slice(0, 15)) {
      console.error(`    ${issue.path.join(".") || "(root)"}: ${issue.message}`);
    }
    continue;
  }
  const sources: Array<{ path: string; url: string; official: boolean }> = [];
  collectSources(json, "", sources);
  for (const s of sources) {
    if (s.official && !isOfficialHost(s.url)) {
      errors++;
      console.error(`✗ data/${rel}: ${s.path} marked official but ${new URL(s.url).hostname} is not on the sources/ whitelist`);
    }
  }
  checked++;
}

if (errors) {
  console.error(`\n${errors} error(s) in ${files.length} file(s).`);
  process.exit(1);
}
console.log(`✓ ${checked} file(s) valid.`);
