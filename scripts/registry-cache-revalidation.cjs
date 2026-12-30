const https = require("node:https");
const { randomUUID } = require("node:crypto");
const { urlToHttpOptions } = require("node:url");

const PREFIX = "/-/npm/v1/attestations/";
const CONDITIONAL_HEADER = /^(?:if-none-match|if-modified-since|host|authorization|proxy-authorization|cookie)$/i;

function unconditionalHeaders(headers) {
  if (Array.isArray(headers)) {
    const fresh = [];
    for (let index = 0; index < headers.length; index += 2) {
      if (!CONDITIONAL_HEADER.test(headers[index])) fresh.push(headers[index], headers[index + 1]);
    }
    return fresh;
  }
  if (headers && typeof headers === "object") {
    return Object.fromEntries(Object.entries(headers).filter(([name]) => !CONDITIONAL_HEADER.test(name)));
  }
  return headers;
}

function canonicalEndpoint(value) {
  if (typeof value !== "string") throw new Error("Attestation endpoint must be a URL string.");
  const url = new URL(value);
  if (url.protocol !== "https:" || url.hostname !== "registry.npmjs.org" || url.port ||
      url.username || url.password || url.search || url.hash ||
      !url.pathname.startsWith(PREFIX) || url.pathname.length === PREFIX.length ||
      url.href !== value) {
    throw new Error("Attestation endpoint must be a canonical public npm registry HTTPS URL.");
  }
  return url.href;
}

function createRevalidatingRequest(original, endpoints, nonce = randomUUID) {
  const allowed = new Set(endpoints.map(canonicalEndpoint));
  return function revalidatingRequest(...args) {
    const input = args[0];
    const isUrl = typeof input === "string" || input instanceof URL;
    let options;
    try {
      options = isUrl ? { ...urlToHttpOptions(new URL(input)),
        ...(args[1] && typeof args[1] === "object" ? args[1] : {}) } : input;
    } catch {
      // Preserve Node's own argument validation and error behavior.
      return original.apply(this, args);
    }
    const hostname = options?.hostname || options?.host;
    const path = options?.path;
    const endpoint = typeof path === "string" ? `https://registry.npmjs.org${path}` : null;
    if ((options?.protocol && options.protocol !== "https:") ||
        hostname !== "registry.npmjs.org" ||
        (options?.port && String(options.port) !== "443") || options?.auth ||
        (options?.method && options.method !== "GET") || !allowed.has(endpoint)) {
      return original.apply(this, args);
    }

    // The npm CDN may ignore query strings in its cache key. Fetch the same
    // attestation from the public Yarn registry mirror, with TLS verification;
    // npm still verifies the returned signed material against its trust roots.
    const nextPath = `${path}?npm-attestation-revalidate=${encodeURIComponent(nonce())}`;
    // A 304 would reuse the malformed canonical URL's local cache entry, so
    // request the complete fresh response rather than conditional validation.
    const headers = unconditionalHeaders(options.headers);
    const freshHeaders = headers === undefined ? {} : { headers };
    const mirror = { hostname: "registry.yarnpkg.com", host: "registry.yarnpkg.com", servername: "registry.yarnpkg.com" };
    if (isUrl) {
      const overrides = { ...(args[1] && typeof args[1] === "object" ? args[1] : {}), ...freshHeaders, ...mirror, path: nextPath };
      if (typeof args[1] === "function") args.splice(1, 0, overrides);
      else args[1] = overrides;
    } else {
      args[0] = { ...options, ...freshHeaders, ...mirror, path: nextPath };
    }
    return original.apply(this, args);
  };
}

if (process.env.NPM_REGISTRY_ATTESTATION_ENDPOINTS) {
  const endpoints = JSON.parse(process.env.NPM_REGISTRY_ATTESTATION_ENDPOINTS);
  if (!Array.isArray(endpoints) || endpoints.length === 0) {
    throw new Error("NPM_REGISTRY_ATTESTATION_ENDPOINTS must be a non-empty JSON URL array.");
  }
  https.request = createRevalidatingRequest(https.request, endpoints);
}

module.exports = { canonicalEndpoint, createRevalidatingRequest };
