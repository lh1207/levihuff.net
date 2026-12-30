import { describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { canonicalEndpoint, createRevalidatingRequest } = require("../scripts/registry-cache-revalidation.cjs");
const endpoint = "https://registry.npmjs.org/-/npm/v1/attestations/npm-run-all2@9.1.0";
const path = new URL(endpoint).pathname;
const mirror = { hostname: "registry.yarnpkg.com", host: "registry.yarnpkg.com", servername: "registry.yarnpkg.com" };
const suffix = "?npm-attestation-revalidate=fresh%20request";

describe("npm attestation request cache revalidation", () => {
  it.each([
    "http://registry.npmjs.org" + path,
    "https://registry.npmjs.org.example.com" + path,
    "https://user@registry.npmjs.org" + path,
    "https://registry.npmjs.org:444" + path,
    endpoint + "?existing=1", endpoint + "#fragment",
    "https://registry.npmjs.org/-/npm/v1/attestations/",
    "https://registry.npmjs.org/-/npm/v1/keys",
  ])("rejects an unsafe endpoint: %s", (value) => {
    expect(() => canonicalEndpoint(value)).toThrow();
  });

  it("redirects only a targeted GET and preserves TLS settings, callback, receiver, and result", () => {
    const result = {};
    const original = vi.fn().mockReturnValue(result);
    const nonce = vi.fn().mockReturnValue("fresh request");
    const wrapped = createRevalidatingRequest(original, [endpoint], nonce);
    const callback = () => {};
    const headers = { accept: "application/json" };
    const options = { protocol: "https:", hostname: "registry.npmjs.org", path,
      port: 443, method: "GET", headers, ca: "configured CA", rejectUnauthorized: true };
    const receiver = {};
    expect(wrapped.call(receiver, options, callback)).toBe(result);
    expect(original.mock.calls[0]).toEqual([{ ...options, ...mirror, path: path + suffix }, callback]);
    expect(original.mock.contexts[0]).toBe(receiver);
    expect(original.mock.calls[0][0].headers).toEqual(headers);
    expect(options.path).toBe(path);
    expect(nonce).toHaveBeenCalledOnce();
  });

  it.each([endpoint, new URL(endpoint)])("supports URL inputs with a callback: %s", (input) => {
    const original = vi.fn();
    const callback = () => {};
    const wrapped = createRevalidatingRequest(original, [endpoint], () => "fresh request");
    wrapped(input, callback);
    expect(original.mock.calls[0]).toEqual([input, { ...mirror, path: path + suffix }, callback]);
  });

  it("honors effective URL option overrides and preserves the supplied options", () => {
    const original = vi.fn();
    const callback = () => {};
    const wrapped = createRevalidatingRequest(original, [endpoint], () => "fresh request");
    const options = { path, headers: { accept: "application/json" }, agent: {} };
    wrapped("https://registry.npmjs.org/something-else", options, callback);
    expect(original.mock.calls[0]).toEqual(["https://registry.npmjs.org/something-else",
      { ...options, ...mirror, path: path + suffix }, callback]);
    expect(options.path).toBe(path);
  });

  it("uses a new cache key for each matching request", () => {
    const original = vi.fn();
    const nonce = vi.fn().mockReturnValueOnce("first").mockReturnValueOnce("second");
    const wrapped = createRevalidatingRequest(original, [endpoint], nonce);
    wrapped(endpoint);
    wrapped(endpoint);
    expect(original.mock.calls[0]).toEqual([endpoint, { ...mirror, path: path + "?npm-attestation-revalidate=first" }]);
    expect(original.mock.calls[1]).toEqual([endpoint, { ...mirror, path: path + "?npm-attestation-revalidate=second" }]);
  });

  it.each([
    { headers: { "If-None-Match": '"old"', "if-modified-since": "yesterday", Accept: "application/json", authorization: "secret", Host: "registry.npmjs.org", Cookie: "secret", "Proxy-Authorization": "secret" },
      expected: { Accept: "application/json" } },
    { headers: { "IF-NONE-MATCH": '"old"', "If-Modified-Since": "yesterday", accept: "application/json" },
      expected: { accept: "application/json" } },
    { headers: ["Accept", "application/json", "If-None-Match", '"old"', "IF-MODIFIED-SINCE", "yesterday", "X-Extra", "retained"],
      expected: ["Accept", "application/json", "X-Extra", "retained"] },
  ])("requests a complete fresh response without mutating headers: %j", ({ headers, expected }) => {
    const original = vi.fn();
    const wrapped = createRevalidatingRequest(original, [endpoint], () => "fresh request");
    const snapshot = structuredClone(headers);
    const options = { hostname: "registry.npmjs.org", path, headers };
    wrapped(options);
    expect(original.mock.calls[0][0].headers).toEqual(expected);
    expect(headers).toEqual(snapshot);
    expect(options.headers).toBe(headers);
    wrapped(endpoint, { headers });
    expect(original.mock.calls[1][1].headers).toEqual(expected);
    expect(headers).toEqual(snapshot);
  });

  it.each([
    { hostname: "registry.npmjs.org", path: "/-/npm/v1/keys" },
    { hostname: "registry.npmjs.org", path: path.replace("@9.1.0", "@9.0.3") },
    { hostname: "registry.npmjs.org", path: path + "?already=1" },
    { hostname: "other.example", path },
    { hostname: "registry.npmjs.org", path, method: "POST" },
    { hostname: "registry.npmjs.org", path, auth: "user:password" },
    { hostname: "registry.npmjs.org", path, port: 444 },
    { hostname: "registry.npmjs.org", path, protocol: "http:" },
  ])("passes unrelated requests unchanged: %j", (options) => {
    const original = vi.fn();
    const nonce = vi.fn();
    const wrapped = createRevalidatingRequest(original, [endpoint], nonce);
    const callback = () => {};
    wrapped(options, callback);
    expect(original.mock.calls[0][0]).toBe(options);
    expect(original.mock.calls[0][1]).toBe(callback);
    expect(nonce).not.toHaveBeenCalled();
  });

  it("does not rewrite a URL whose effective hostname was overridden", () => {
    const original = vi.fn();
    const wrapped = createRevalidatingRequest(original, [endpoint], () => "fresh request");
    const options = { hostname: "different.example" };
    wrapped(endpoint, options);
    expect(original.mock.calls[0]).toEqual([endpoint, options]);
  });

  it("preserves underlying request errors", () => {
    const error = new Error("TLS validation failed");
    const wrapped = createRevalidatingRequest(() => { throw error; }, [endpoint], () => "fresh request");
    expect(() => wrapped({ hostname: "registry.npmjs.org", path })).toThrow(error);
  });
});
