import { describe, expect, it, vi } from "vitest";
import { chmodSync, existsSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { tmpdir } from "node:os";

const require = createRequire(import.meta.url);
const { evaluateAudit } = require("../scripts/audit-dependencies.cjs");
const {
  diagnoseEndpoint,
  isTransientFailure,
  runNpmSignatures,
  verifySignatures,
} = require("../scripts/verify-registry-signatures.cjs");
const auditScript = join(process.cwd(), "scripts", "audit-dependencies.cjs");

const EXEMPT_URL = "https://github.com/advisories/GHSA-vfj7-8cjw-p6xm";

function advisory(overrides = {}) {
  return {
    name: "braces",
    dependency: "braces",
    url: EXEMPT_URL,
    severity: "high",
    range: "<=3.0.3",
    ...overrides,
  };
}

function report(vulnerabilities = {}) {
  return { auditReportVersion: 2, vulnerabilities };
}

function vulnerability(name, severity, via) {
  return { name, severity, via };
}

describe("evaluateAudit", () => {
  it("accepts a clean report", () => {
    expect(evaluateAudit(report())).toEqual({ blocking: [] });
  });

  it.each(["info", "low", "moderate", "high", "critical"])("blocks %s findings", (severity) => {
    expect(evaluateAudit(report({ package: vulnerability("package", severity, [advisory({ severity })]) })))
      .toEqual({ blocking: ["package"] });
  });

  it("blocks low and moderate findings after validating their advisory shape", () => {
    expect(
      evaluateAudit(
        report({
          low: vulnerability("low", "low", [advisory({ severity: "low", range: "<1.0.0" })]),
          moderate: vulnerability("moderate", "moderate", [advisory({ severity: "moderate", range: "<2.0.0" })]),
        }),
      ),
    ).toEqual({ blocking: ["low", "moderate"] });
  });

  it("blocks a high indirect chain including the formerly exempt braces advisory", () => {
    const result = evaluateAudit(
      report({
        app: vulnerability("app", "high", ["middle"]),
        middle: vulnerability("middle", "high", ["braces"]),
        braces: vulnerability("braces", "high", [advisory()]),
      }),
    );

    expect(result.blocking).toEqual(["app", "middle", "braces"]);
  });

  it("blocks a graph when a package has an exempt and a non-exempt leaf", () => {
    const result = evaluateAudit(
      report({
        app: vulnerability("app", "high", ["braces"]),
        braces: vulnerability("braces", "high", [
          advisory(),
          advisory({
            url: "https://github.com/advisories/GHSA-other",
          }),
        ]),
      }),
    );

    expect(result.blocking).toEqual(expect.arrayContaining(["app", "braces"]));
    expect(result.blocking).toHaveLength(2);
  });

  it.each([
    ["lookalike URL", { url: "https://github.com/advisories/GHSA-vfj7-8cjw-p6xm/" }],
    ["wrong package", { name: "other-package" }],
    ["wrong dependency", { dependency: "other-package" }],
    ["wrong range", { range: "<3.0.3" }],
    ["wrong severity", { severity: "moderate" }],
  ])("blocks a high finding for an advisory with a %s", (_description, override) => {
    const result = evaluateAudit(
      report({ braces: vulnerability("braces", "high", [advisory(override)]) }),
    );

    expect(result.blocking).toEqual(["braces"]);
  });

  it("blocks a standalone critical finding", () => {
    expect(
      evaluateAudit(report({ package: vulnerability("package", "critical", [advisory({ name: "package" })]) })),
    ).toEqual({ blocking: ["package"] });
  });

  it("blocks a critical package even when its recursive leaf is exempt", () => {
    const result = evaluateAudit(
      report({
        app: vulnerability("app", "high", ["middle"]),
        middle: vulnerability("middle", "critical", ["braces"]),
        braces: vulnerability("braces", "high", [advisory()]),
      }),
    );

    expect(result.blocking).toEqual(["app", "middle", "braces"]);
  });

  function runCliWithFakeNpm(output, status = 0) {
    const directory = mkdtempSync(join(tmpdir(), "levihuff-audit-"));
    const fakeNpm = join(directory, "npm");
    writeFileSync(
      fakeNpm,
      `#!/usr/bin/env node\nprocess.stdout.write(${JSON.stringify(output)});\nprocess.exit(${status});\n`,
    );
    chmodSync(fakeNpm, 0o755);
    try {
      return spawnSync(process.execPath, [auditScript], {
        cwd: join(process.cwd()),
        env: { ...process.env, PATH: `${directory}:${process.env.PATH}` },
        encoding: "utf8",
      });
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  }

  it("returns success only for a successful, clean audit", () => {
    const result = runCliWithFakeNpm(JSON.stringify(report()));
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("zero known vulnerabilities");
  });

  it("blocks a moderate advisory alongside the former braces exception", () => {
    const result = runCliWithFakeNpm(JSON.stringify(report({
      app: vulnerability("app", "high", ["braces", "format"]),
      braces: vulnerability("braces", "high", [advisory()]),
      format: vulnerability("format", "moderate", [advisory({ name: "format", severity: "moderate" })]),
    })), 1);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("3 vulnerable package findings");
  });

  it("blocks findings even if npm exits successfully", () => {
    const result = runCliWithFakeNpm(JSON.stringify(report({
      package: vulnerability("package", "low", [advisory({ severity: "low" })]),
    })));
    expect(result.status).toBe(1);
  });

  it("blocks an unsuccessful audit with an empty report", () => {
    const result = runCliWithFakeNpm(JSON.stringify(report()), 1);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Audit failed");
  });

  it("returns failure for the formerly accepted braces advisory", () => {
    const result = runCliWithFakeNpm(JSON.stringify(report({ braces: vulnerability("braces", "high", [advisory()]) })), 1);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Audit blocked");
  });

  it("returns failure for an unrelated high finding", () => {
    const result = runCliWithFakeNpm(JSON.stringify(report({ braces: vulnerability("braces", "high", [advisory({ url: "https://github.com/advisories/GHSA-other" })]) })), 1);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Audit blocked");
  });

  it.each([
    ["non-JSON output", "npm failed to return JSON", 0],
    ["transport failure", "", 2],
  ])("returns failure for %s", (_description, output, status) => {
    const result = runCliWithFakeNpm(output, status);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Audit failed");
  });

  it.each([
    ["missing report", undefined],
    ["unsupported audit version", { auditReportVersion: 1, vulnerabilities: {} }],
    ["error report", { auditReportVersion: 2, error: "audit failed", vulnerabilities: {} }],
    ["missing vulnerabilities", { auditReportVersion: 2 }],
    ["malformed vulnerability", report({ braces: { name: "braces", severity: "high", via: [] } })],
    ["unknown reference", report({ app: vulnerability("app", "high", ["missing"]) })],
    ["cycle", report({ a: vulnerability("a", "high", ["b"]), b: vulnerability("b", "high", ["a"]) })],
  ])("throws for %s", (_description, input) => {
    expect(() => evaluateAudit(input)).toThrow();
  });
});

describe("dependency audit coverage", () => {
  const manifest = require("../package.json");
  const lockfile = require("../package-lock.json");

  it("rejects carriage returns in Vue SSR attribute names while preserving safe attributes", () => {
    const { ssrRenderAttrs } = require("@vue/server-renderer");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      expect(ssrRenderAttrs({ "x\rautofocus\ronfocus": "alert(1)" })).toBe("");
      expect(ssrRenderAttrs({ "x\rsrc\ronerror": "alert(1)" })).toBe("");
      expect(ssrRenderAttrs({ id: "safe", title: "A&B" })).toBe(' id="safe" title="A&amp;B"');
    } finally {
      error.mockRestore();
      warn.mockRestore();
    }
  });

  it("removes the vulnerable braces and sprintf-js packages from the complete tree", () => {
    expect(Object.keys(lockfile.packages).filter((name) => /(?:^|\/)node_modules\/(?:braces|sprintf-js)$/.test(name)))
      .toEqual([]);
  });

  it("keeps the browser CDN versions in the audited dependency tree", async () => {
    const { readFileSync } = await import("node:fs");
    for (const [file, name] of [["src/projects.njk", "vue"], ["src/blog/index.njk", "vue"], ["src/_layouts/base.njk", "motion"]]) {
      const version = manifest.devDependencies[name];
      expect(version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(readFileSync(join(process.cwd(), file), "utf8")).toContain(`npm/${name}@${version}/`);
      expect(lockfile.packages[`node_modules/${name}`].version).toBe(version);
    }
  });
});

describe("registry signature verification", () => {
  const fetchError = {
    status: 1,
    stdout: "",
    stderr: "npm error code FETCH_ERROR\nnpm error invalid json response body at https://registry.npmjs.org/-/npm/v1/attestations/example@1.0.0",
  };
  const sink = () => ({ output: "", write(value) { this.output += value; } });

  it("isolates every malformed-response retry from the restored npm cache and removes temporary caches", async () => {
    const directory = mkdtempSync(join(tmpdir(), "npm-recovery-command-"));
    const executable = join(directory, "npm");
    writeFileSync(executable, `#!/usr/bin/env node
const { existsSync } = require('node:fs');
const args = process.argv.slice(2);
const cache = args[args.indexOf('--cache') + 1];
console.log(JSON.stringify({ args, cacheExists: existsSync(cache), status: process.env.NPM_TEST_EXIT }));
process.exit(Number(process.env.NPM_TEST_EXIT || 0));
`);
    chmodSync(executable, 0o755);
    const previousPath = process.env.PATH;
    const previousExit = process.env.NPM_TEST_EXIT;
    try {
      process.env.PATH = `${directory}:${previousPath}`;
      const caches = [];
      for (const status of ["0", "1"]) {
        process.env.NPM_TEST_EXIT = status;
        const result = await runNpmSignatures({ preferOnline: true,
          revalidateEndpoints: ["https://registry.npmjs.org/-/npm/v1/attestations/example@1.0.0"] });
        expect(result.status).toBe(Number(status));
        const payload = JSON.parse(result.stdout);
        expect(payload.args.slice(0, 2)).toEqual(["audit", "signatures"]);
        expect(payload.args).toContain("--prefer-online");
        expect(payload.cacheExists).toBe(true);
        const cache = payload.args[payload.args.indexOf("--cache") + 1];
        expect(existsSync(cache)).toBe(false);
        caches.push(cache);
      }
      expect(new Set(caches).size).toBe(2);
    } finally {
      process.env.PATH = previousPath;
      if (previousExit === undefined) delete process.env.NPM_TEST_EXIT;
      else process.env.NPM_TEST_EXIT = previousExit;
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it.each([
    "npm error code FETCH_ERROR\nnpm error invalid json response body",
    "request failed with ECONNRESET",
    "npm error ETIMEDOUT",
    "cause: UND_ERR_HEADERS_TIMEOUT",
  ])("recognizes a retryable transport failure: %s", (output) => {
    expect(isTransientFailure(output)).toBe(true);
  });

  it.each([
    "npm error code EEXPIREDSIGNATUREKEY",
    "npm error code EINTEGRITY",
    "npm error package has an invalid registry signature",
    "npm error code EINTEGRITY\nrequest failed with ECONNRESET",
    "npm error code EATTESTATIONVERIFY\nnpm error code FETCH_ERROR invalid json response body",
  ])("does not retry a definitive verification failure: %s", (output) => {
    expect(isTransientFailure(output)).toBe(false);
  });

  it("recovers when a transient malformed response is followed by success", async () => {
    const run = vi.fn()
      .mockResolvedValueOnce(fetchError)
      .mockResolvedValueOnce({ status: 0, stdout: "verified signatures\n", stderr: "" });
    const wait = vi.fn().mockResolvedValue();
    const diagnose = vi.fn().mockResolvedValue("status=200; content-type=application/json; json=valid.");
    const stderr = sink();

    await verifySignatures({ run, wait, diagnose, stdout: sink(), stderr });

    expect(run).toHaveBeenCalledTimes(2);
    expect(run).toHaveBeenNthCalledWith(1, { preferOnline: false, revalidateEndpoints: [] });
    expect(run).toHaveBeenNthCalledWith(2, {
      preferOnline: true,
      revalidateEndpoints: ["https://registry.npmjs.org/-/npm/v1/attestations/example@1.0.0"],
    });
    expect(wait).toHaveBeenCalledWith(10_000);
    expect(diagnose).toHaveBeenCalledTimes(1);
    expect(stderr.output).not.toContain("npm error invalid json response body");
  });

  it("requires npm verification success even when the endpoint probe returns valid JSON", async () => {
    const run = vi.fn().mockResolvedValue(fetchError);
    await expect(verifySignatures({
      run, wait: vi.fn().mockResolvedValue(),
      diagnose: vi.fn().mockResolvedValue("status=200; json=valid"), stdout: sink(), stderr: sink(),
    })).rejects.toThrow("exhausted 4 attempts");
  });

  it("does not activate the CDN recovery for an ordinary transport failure", async () => {
    const run = vi.fn()
      .mockResolvedValueOnce({ status: 1, stderr: "npm error ECONNRESET" })
      .mockResolvedValueOnce({ status: 0 });
    await verifySignatures({ run, wait: vi.fn().mockResolvedValue(),
      diagnose: vi.fn().mockResolvedValue("unavailable"), stdout: sink(), stderr: sink() });
    expect(run).toHaveBeenNthCalledWith(2, { preferOnline: true, revalidateEndpoints: [] });
  });

  it("fails closed after transient retries are exhausted", async () => {
    const run = vi.fn().mockResolvedValue(fetchError);
    const wait = vi.fn().mockResolvedValue();

    await expect(verifySignatures({
      run, wait, diagnose: vi.fn().mockResolvedValue("json=invalid"), stdout: sink(), stderr: sink(),
    })).rejects.toThrow("exhausted 4 attempts");
    expect(run).toHaveBeenCalledTimes(4);
    expect(wait.mock.calls).toEqual([[10_000], [30_000], [60_000]]);
  });

  it("fails immediately for definitive verification failures", async () => {
    const run = vi.fn().mockResolvedValue({
      status: 1, stdout: "", stderr: "npm error code EINTEGRITY\ninvalid registry signature",
    });
    const wait = vi.fn();
    const diagnose = vi.fn();

    await expect(verifySignatures({ run, wait, diagnose, stdout: sink(), stderr: sink() }))
      .rejects.toThrow("definitive or unrecognized");
    expect(run).toHaveBeenCalledTimes(1);
    expect(wait).not.toHaveBeenCalled();
    expect(diagnose).not.toHaveBeenCalled();
  });

  it("reports safe response metadata and JSON parsing without logging the body", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response("private response text", {
      status: 200,
      headers: { "content-type": "text/plain", "set-cookie": "secret=value" },
    }));
    const result = await diagnoseEndpoint(
      new URL("https://registry.npmjs.org/-/npm/v1/attestations/example@1.0.0"), fetchImpl,
    );

    expect(result).toContain("status=200");
    expect(result).toContain('content-type="text/plain"');
    expect(result).toContain("bytes=21");
    expect(result).toContain("json=invalid");
    expect(result).not.toContain("private response text");
    expect(result).not.toContain("secret=value");
  });
});
