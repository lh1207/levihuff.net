const { spawn } = require("node:child_process");
const { join } = require("node:path");
const { mkdirSync, mkdtempSync, readFileSync, rmSync, existsSync } = require("node:fs");

// Exercise the installed npm version against the real registry. The fixture
// supplies only a malformed response; success must come from npm verifying the
// real cache-busted response on the subsequent attempt.
const fixture = join(__dirname, "../test/fixtures/malformed-attestation-response.cjs");
const resultsDirectory = join(__dirname, "../test-results");
mkdirSync(resultsDirectory, { recursive: true });
const cache = mkdtempSync(join(resultsDirectory, "registry-recovery-"));
const marker = join(cache, "injected-responses.txt");
const child = spawn(process.execPath, [join(__dirname, "verify-registry-signatures.cjs")], {
  env: {
    ...process.env,
    npm_config_cache: cache,
    NPM_REGISTRY_RECOVERY_TEST_MARKER: marker,
    NODE_OPTIONS: `${process.env.NODE_OPTIONS || ""} --require=${JSON.stringify(fixture)}`.trim(),
  },
  stdio: ["ignore", "pipe", "pipe"],
});
let output = "";
child.stdout.on("data", (chunk) => { output += chunk; process.stdout.write(chunk); });
child.stderr.on("data", (chunk) => { output += chunk; process.stderr.write(chunk); });
child.once("error", (error) => { console.error(error.message); process.exitCode = 1; });
child.once("close", (status) => {
  const events = existsSync(marker) ? readFileSync(marker, "utf8").trim().split("\n") : [];
  rmSync(cache, { recursive: true, force: true });
  if (status !== 0 || !events.includes("malformed") || !events.includes("fresh") ||
      !output.includes("a fresh CDN cache key") ||
      !output.includes("verified registry signatures") || !output.includes("verified attestations")) {
    console.error("Registry cache recovery regression failed: malformed input must trigger recovery and complete npm verification.");
    process.exitCode = 1;
    return;
  }
  console.log("Registry cache recovery passed with the installed npm verifier and real registry attestations.");
});
