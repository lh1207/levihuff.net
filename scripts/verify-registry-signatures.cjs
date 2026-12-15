const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");

const TRANSIENT_NETWORK_ERROR = /\b(?:EAI_AGAIN|ECONNRESET|ECONNREFUSED|ENETUNREACH|ETIMEDOUT|UND_ERR_CONNECT_TIMEOUT|UND_ERR_HEADERS_TIMEOUT|UND_ERR_SOCKET)\b/i;
const MALFORMED_FETCH_ERROR = /\bFETCH_ERROR\b[\s\S]*(?:invalid json response body|fetch failed|network|socket|timed? ?out)/i;
const NPM_REGISTRY_URL = /https:\/\/registry\.npmjs\.org\/[^\s"']+/gi;

function isTransientFailure(output) {
  return TRANSIENT_NETWORK_ERROR.test(output) || MALFORMED_FETCH_ERROR.test(output);
}

function publicRegistryEndpoint(output) {
  for (const match of output.matchAll(NPM_REGISTRY_URL)) {
    try {
      const url = new URL(match[0]);
      if (url.hostname === "registry.npmjs.org" && !url.username && !url.password &&
          !url.search && !url.hash && url.pathname.startsWith("/-/npm/v1/attestations/")) return url;
    } catch {
      // npm can end a URL with punctuation; a later match may still be usable.
    }
  }
  return null;
}

function runNpmSignatures() {
  return new Promise((resolve) => {
    const child = spawn(process.platform === "win32" ? "npm.cmd" : "npm",
      ["audit", "signatures"], { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.once("error", (error) => resolve({ status: null, stdout, stderr, error }));
    child.once("close", (status, signal) => resolve({ status, stdout, stderr, signal }));
  });
}

async function diagnoseEndpoint(url, fetchImpl = fetch) {
  if (!url) return "Endpoint diagnostic unavailable: npm did not report a public registry.npmjs.org URL.";
  try {
    const response = await fetchImpl(url, {
      headers: { accept: "application/json" },
      redirect: "manual",
      signal: AbortSignal.timeout(10_000),
    });
    const body = await response.text();
    let json = "valid";
    try {
      JSON.parse(body);
    } catch (error) {
      json = `invalid (${error.message})`;
    }
    return `Endpoint diagnostic for ${url.href}: status=${response.status}; content-type=${JSON.stringify(response.headers.get("content-type"))}; bytes=${Buffer.byteLength(body)}; json=${json}.`;
  } catch (error) {
    return `Endpoint diagnostic for ${url.href} failed: ${error.name}: ${error.message}.`;
  }
}

async function verifySignatures({
  attempts = 3,
  retryDelayMs = 5_000,
  run = runNpmSignatures,
  wait = delay,
  diagnose = diagnoseEndpoint,
  stdout = process.stdout,
  stderr = process.stderr,
} = {}) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const result = await run();
    if (result.stdout) stdout.write(result.stdout);
    if (result.stderr) stderr.write(result.stderr);
    if (result.status === 0 && !result.error) return;

    const output = `${result.stdout || ""}\n${result.stderr || ""}`;
    const detail = result.error?.message || result.signal || `exit ${result.status}`;
    if (!isTransientFailure(output)) {
      throw new Error(`Registry signature verification failed on attempt ${attempt}/${attempts} (${detail}); the failure was definitive or unrecognized, so it was not retried.`);
    }

    stderr.write(`${await diagnose(publicRegistryEndpoint(output))}\n`);
    if (attempt === attempts) {
      throw new Error(`Registry signature verification exhausted ${attempts} attempts after transient failures; the last result was ${detail}.`);
    }
    stderr.write(`Transient registry signature failure on attempt ${attempt}/${attempts}; retrying in ${retryDelayMs} ms.\n`);
    await wait(retryDelayMs);
  }
}

async function main() {
  await verifySignatures();
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { diagnoseEndpoint, isTransientFailure, publicRegistryEndpoint, verifySignatures };
