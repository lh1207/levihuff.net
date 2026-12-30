const { spawn } = require("node:child_process");
const { join } = require("node:path");
const { mkdirSync, mkdtempSync, readFileSync, rmSync, existsSync } = require("node:fs");

// Persist a malformed HTTP response before exercising the full verifier. The
// fixture only supplies malformed data or failures; npm must verify real
// upstream material using a fresh recovery cache before this check can pass.
const fixture = join(__dirname, "../test/fixtures/malformed-attestation-response.cjs");
// Playwright clears test-results at startup; keep active verification caches separate.
const resultsDirectory = join(__dirname, "../node_modules/.cache/registry-verification");
mkdirSync(resultsDirectory, { recursive: true });
const cache = mkdtempSync(join(resultsDirectory, "registry-recovery-"));
const marker = join(cache, "injected-responses.txt");
const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
const env = {
  ...process.env,
  npm_config_cache: cache,
  npm_config_fetch_retries: "0",
  NPM_REGISTRY_RECOVERY_SEEDED_CACHE: cache,
  NPM_REGISTRY_RECOVERY_TEST_MARKER: marker,
  NODE_OPTIONS: `${process.env.NODE_OPTIONS || ""} --require=${JSON.stringify(fixture)}`.trim(),
};
function run(command, args, extraEnv = {}, display = true) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env: { ...env, ...extraEnv }, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    for (const [stream, sink] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) {
      stream.on("data", (chunk) => { output += chunk; if (display) sink.write(chunk); });
    }
    child.once("error", reject);
    child.once("close", (status) => resolve({ status, output }));
  });
}
async function main() {
  try {
    const seed = await run(npmCommand, ["audit", "signatures"], { NPM_REGISTRY_RECOVERY_TEST_MODE: "seed" }, false);
    const events = () => existsSync(marker) ? readFileSync(marker, "utf8").trim().split("\n") : [];
    const key = "make-fetch-happen:request-cache:https://registry.npmjs.org/-/npm/v1/attestations/npm-run-all2@9.1.0";
    const cached = await run(npmCommand, ["cache", "ls"], {}, false);
    if (seed.status === 0 || !events().includes("malformed") || cached.status !== 0 || !cached.output.split("\n").includes(key)) {
      throw new Error("Registry recovery regression could not seed a persisted malformed npm HTTP cache entry.");
    }
    console.log("Seeded a persisted malformed npm HTTP cache response.");
    const verifier = join(__dirname, "verify-registry-signatures.cjs");
    // Only the regression skips retry sleeps; production keeps bounded backoff.
    const code = `require(${JSON.stringify(verifier)}).verifySignatures({wait: async () => {}}).catch(error => {console.error(error.message); process.exitCode=1;})`;
    const verified = await run(process.execPath, ["-e", code], { NPM_REGISTRY_RECOVERY_TEST_MODE: "recover" });
    if (verified.status !== 0 || !events().includes("fresh") || !verified.output.includes("the public Yarn registry mirror") ||
        !verified.output.includes("verified registry signatures") || !verified.output.includes("verified attestations")) {
      throw new Error("Registry cache recovery regression failed: a poisoned restored cache must trigger fresh-cache recovery and complete npm verification.");
    }
    console.log("Registry cache recovery passed from a persisted poisoned cache with the installed npm verifier and real registry attestations.");
  } finally { rmSync(cache, { recursive: true, force: true }); }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
