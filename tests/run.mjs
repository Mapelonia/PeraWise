// Runs every suite in its own process so browser globals never leak between them.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

let failed = false;
for (const file of ["unit.mjs", "integration.mjs"]) {
  console.log(`\n=== ${file} ===`);
  const r = spawnSync(process.execPath, [fileURLToPath(new URL(file, import.meta.url))], { stdio: "inherit" });
  if (r.status !== 0) failed = true;
}
console.log(failed ? "\nTESTS FAILED" : "\nALL TESTS PASSED");
process.exit(failed ? 1 : 0);
