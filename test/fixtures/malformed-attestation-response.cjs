// Fault injection for the GitHub integration check. All requests still make a
// real TLS connection. Only a successful canonical npm-run-all2 attestation
// response is replaced with cacheable malformed JSON. Revalidation in that
// cache fails; recovery using an isolated cache receives the real registry
// response and must pass npm's normal verification.
const https = require("node:https");
const { PassThrough } = require("node:stream");
const { urlToHttpOptions } = require("node:url");
const { appendFileSync } = require("node:fs");
const { resolve } = require("node:path");

const path = "/-/npm/v1/attestations/npm-run-all2@9.1.0";
const originalRequest = https.request;

function effectiveCache() {
  let cache = process.env.npm_config_cache || process.env.NPM_CONFIG_CACHE;
  for (let index = 0; index < process.argv.length; index++) {
    if (process.argv[index] === "--cache") cache = process.argv[++index];
    else if (process.argv[index].startsWith("--cache=")) cache = process.argv[index].slice(8);
  }
  return cache ? resolve(cache) : null;
}

function mark(value) {
  if (process.env.NPM_REGISTRY_RECOVERY_TEST_MARKER) {
    appendFileSync(process.env.NPM_REGISTRY_RECOVERY_TEST_MARKER, `${value}\n`);
  }
}

https.request = function malformedAttestationRequest(...args) {
  const input = args[0];
  const isUrl = typeof input === "string" || input instanceof URL;
  let options;
  try {
    options = isUrl ? { ...urlToHttpOptions(new URL(input)),
      ...(args[1] && typeof args[1] === "object" ? args[1] : {}) } : input;
  } catch {
    return originalRequest.apply(this, args);
  }
  const registryGet = (options?.hostname || options?.host) === "registry.npmjs.org" &&
    (!options.protocol || options.protocol === "https:") &&
    (!options.port || String(options.port) === "443") &&
    (!options.method || options.method === "GET");
  const target = registryGet && options.path === path;
  const recovery = (options?.hostname || options?.host) === "registry.yarnpkg.com" &&
    (!options.protocol || options.protocol === "https:") && (!options.port || String(options.port) === "443") &&
    (!options.method || options.method === "GET") && options.path?.startsWith(`${path}?npm-attestation-revalidate=`);
  const seededCache = process.env.NPM_REGISTRY_RECOVERY_SEEDED_CACHE;
  const usingSeededCache = seededCache && effectiveCache() === resolve(seededCache);
  const seed = process.env.NPM_REGISTRY_RECOVERY_TEST_MODE === "seed";
  if (recovery && !usingSeededCache) mark("fresh");
  const request = originalRequest.apply(this, args);
  if (!(target || recovery) || (!seed && !usingSeededCache)) return request;

  // npm's fetch implementation subscribes to the response event after creating
  // the request, so intercept that event rather than just the optional callback.
  const originalEmit = request.emit;
  request.emit = function emitWithMalformedResponse(event, ...eventArgs) {
    if (event !== "response") {
      return originalEmit.call(this, event, ...eventArgs);
    }
    const actual = eventArgs[0];
    if (!seed) {
      // npm's HTTP cache falls back to its persisted body on revalidation error.
      mark("stale-fallback");
      actual.resume();
      return originalEmit.call(this, "error", Object.assign(new Error("Injected cache revalidation failure"), { code: "ECONNRESET" }));
    }
    if (actual.statusCode !== 200) return originalEmit.call(this, event, ...eventArgs);
    mark("malformed");
    const malformed = new PassThrough();
    Object.assign(malformed, {
      statusCode: 200,
      statusMessage: "OK",
      headers: { "content-type": "text/plain", "content-length": "4", "cf-cache-status": "HIT", etag: '"malformed-cached-attestation"', "cache-control": "public, max-age=31536000" },
      rawHeaders: ["content-type", "text/plain", "content-length", "4", "cf-cache-status", "HIT", "etag", '"malformed-cached-attestation"', "cache-control", "public, max-age=31536000"],
      trailers: {},
      rawTrailers: [],
      httpVersion: actual.httpVersion,
      socket: actual.socket,
      connection: actual.connection,
      req: request,
    });
    actual.on("error", (error) => malformed.destroy(error));
    actual.resume();
    process.nextTick(() => malformed.end("oops"));
    return originalEmit.call(this, event, malformed, ...eventArgs.slice(1));
  };
  return request;
};
