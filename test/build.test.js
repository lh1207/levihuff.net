import { describe, it, expect, beforeAll } from "vitest";
import { execFile, execSync } from "child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "fs";
import { fileURLToPath } from "url";
import { basename, dirname, extname, resolve } from "path";
import { createServer } from "node:http";
import { once } from "node:events";
import { promisify } from "node:util";
import { imageDimensions } from "../src/filters.js";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const site = require("../src/_data/site.json");
const career = require("../src/_data/career.json");

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const siteDir = resolve(root, "_site");

function findHtmlFiles(dir) {
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findHtmlFiles(full));
    } else if (entry.name.endsWith(".html")) {
      results.push(full);
    }
  }
  return results;
}

describe("build smoke test", () => {
  beforeAll(() => {
    execSync("npm run build", {
      cwd: root,
      stdio: "pipe",
      env: {
        ...process.env,
        TZ: "America/New_York",
        GOATCOUNTER_ENDPOINT: "https://levihuff-test.goatcounter.com/count"
      },
    });
  }, 120_000);

  it("reports stale pages and missing assets as deployment smoke failures", async () => {
    const types = {
      ".html": "text/html", ".css": "text/css", ".pdf": "application/pdf",
      ".xml": "text/xml", ".txt": "text/plain",
    };
    let omitPdf = false;
    let staleHomeOnce = false;
    const marker = execSync("git rev-parse --short HEAD", { cwd: root, encoding: "utf8" }).trim();
    const server = createServer((request, response) => {
      const pathname = new URL(request.url, "http://localhost").pathname;
      const file = resolve(siteDir, `.${pathname}${pathname.endsWith("/") ? "index.html" : ""}`);
      if ((omitPdf && pathname.endsWith(".pdf")) || !existsSync(file)) {
        response.writeHead(404).end();
        return;
      }
      if (pathname === "/" && staleHomeOnce) {
        staleHomeOnce = false;
        const stale = readFileSync(file, "utf8").replace(`styles.css?v=${marker}`, "styles.css?v=0000000");
        response.writeHead(200, { "Content-Type": types[".html"] }).end(stale);
        return;
      }
      response.writeHead(200, { "Content-Type": types[extname(file)] }).end(readFileSync(file));
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    try {
      const url = `http://127.0.0.1:${server.address().port}`;
      const smoke = (expected, attempts = "1") => promisify(execFile)(process.execPath,
        [resolve(root, "scripts/smoke-deploy.cjs"), url, expected, attempts], { cwd: root });
      expect((await smoke(marker)).stdout).toContain("passed for all 11 URLs");

      staleHomeOnce = true;
      const recovered = await smoke(marker, "2");
      expect(recovered.stderr).toContain("styles.css?v=0000000");
      expect(recovered.stdout).toContain("passed for all 11 URLs");

      omitPdf = true;
      const stale = marker === "deadbee" ? "feedcab" : "deadbee";
      await expect(smoke(stale)).rejects.toMatchObject({
        code: 1,
        stderr: expect.stringMatching(new RegExp(`/about/.*expected.*v=${stale}[\\s\\S]*Resume\\.pdf.*received HTTP 404`)),
      });
    } finally {
      await new Promise((done) => server.close(done));
    }
  }, 15_000);

  it("keeps representative HTML, shared CSS, and fonts within byte budgets", () => {
    const limits = {
      "index.html": 40_000,
      "projects/index.html": 55_000,
      "blog/index.html": 135_000,
      "css/styles.css": 35_000,
    };
    for (const [path, limit] of Object.entries(limits)) {
      expect(statSync(resolve(siteDir, path)).size, path).toBeLessThanOrEqual(limit);
    }
    const fonts = resolve(siteDir, "fonts");
    const fontBytes = readdirSync(fonts).filter((name) => name.endsWith(".woff2"))
      .reduce((total, name) => total + statSync(resolve(fonts, name)).size, 0);
    expect(fontBytes, "total WOFF2 bytes").toBeLessThanOrEqual(250_000);
  });

  it("names keyboard-scrollable tables by number and section", () => {
    const html = readFileSync(resolve(siteDir, "blog", "what-i-did-with-a-186-dollar-motorola", "index.html"), "utf8");
    const labels = [...html.matchAll(/role="region" aria-label="(Table [^"]+)" tabindex="0"><table>/g)]
      .map(match => match[1]);
    expect(new Set(labels).size).toBe(5);
    expect(labels).toContain("Table 5, The settings I actually captured (scroll horizontally)");
  });

  it("includes the Windows lab addresses and PXE handoff in the figure caption", () => {
    const html = readFileSync(resolve(siteDir, "infrastructure/imaging-lab/index.html"), "utf8");
    const caption = html.match(/<figcaption[^>]*>([\s\S]*?)<\/figcaption>/)[1];
    expect(caption.match(/10\.0\.100\.\d+/g)).toEqual(["10.0.100.1", "10.0.100.0", "10.0.100.10", "10.0.100.20", "10.0.100.30"]);
    expect(caption).toMatch(/power off WDS01.*times out.*enable PXE on CM01/);
  });

  it("renders accessible infrastructure diagrams and copies their SVG assets", () => {
    for (const entry of require("../src/_data/infra.js").filter(e => e.diagram)) {
      const d = entry.diagram;
      const svg = readFileSync(resolve(siteDir, d.src.slice(1)), "utf8");
      expect(svg).toContain("<title");
      expect(svg).toContain("<desc");
      expect(svg).toContain(`viewBox="0 0 ${d.width} ${d.height}"`);
      const html = readFileSync(resolve(siteDir, "infrastructure", entry.slug, "index.html"), "utf8");
      expect(html).toContain(`src="${d.src}"`);
      expect(html).toContain(`alt="${d.alt}"`);
      expect(html).toContain(`href="${d.src}"`);
      expect(html).toContain(d.caption);
      for (const source of d.sources) expect(html).toContain(source.url);
    }
  });

  it("keeps visible post dates consistent with their machine-readable UTC dates", () => {
    const posts = readdirSync(resolve(siteDir, "blog"), { withFileTypes: true })
      .filter(entry => entry.isDirectory());
    expect(posts.length).toBeGreaterThan(0);
    for (const post of posts) {
      const html = readFileSync(resolve(siteDir, "blog", post.name, "index.html"), "utf8");
      const time = html.match(/<time\b[^>]*datetime="([^"]+)"[^>]*>([^<]+)<\/time>/);
      expect(time, post.name).not.toBeNull();
      const expected = new Date(time[1]).toLocaleDateString("en-US", {
        year: "numeric", month: "long", day: "numeric", timeZone: "UTC",
      });
      expect(time[2].trim(), post.name).toBe(expected);
    }
  });

  it("produces _site/index.html", () => {
    expect(existsSync(resolve(root, "_site/index.html"))).toBe(true);
  });

  it("produces _site/feed.xml", () => {
    expect(existsSync(resolve(root, "_site/feed.xml"))).toBe(true);
  });

  it("produces _site/sitemap.xml", () => {
    expect(existsSync(resolve(root, "_site/sitemap.xml"))).toBe(true);
  });

  it("produces an AI-readable llms.txt guide", () => {
    const path = resolve(root, "_site/llms.txt");
    expect(existsSync(path)).toBe(true);
    const guide = readFileSync(path, "utf8");
    expect(guide).toContain("# Levi Huff");
    expect(guide).toContain(site.description);
    expect(guide).toContain(`${site.url}/files/Levi_Huff_Resume.pdf`);
    expect(guide).toContain("https://levihuff.net/about/");
    expect(guide).toContain("https://levihuff.net/infrastructure/");
    expect(guide).toContain("https://levihuff.net/blog/");
    expect(guide).not.toMatch(/&#(?:\d+|x[\da-f]+);/i);
  });

  it("produces _site/404.html", () => {
    expect(existsSync(resolve(root, "_site/404.html"))).toBe(true);
  });

  it("feed.xml has balanced CDATA sections", () => {
    const feed = readFileSync(resolve(root, "_site/feed.xml"), "utf8");
    const opens = (feed.match(/<!\[CDATA\[/g) || []).length;
    const closes = (feed.match(/\]\]>/g) || []).length;
    expect(opens).toBe(closes);
  });

  it("index.html contains core nav links", () => {
    const html = readFileSync(resolve(root, "_site/index.html"), "utf8");
    expect(html).toContain("/blog/");
    expect(html).toContain("/projects/");
    expect(html).toContain("/contact/");
  });

  it("sitemap.xml contains the site url", () => {
    const sitemap = readFileSync(resolve(root, "_site/sitemap.xml"), "utf8");
    expect(sitemap).toContain("levihuff.net");
  });

  // Page content coverage
  it("blog/index.html exists and contains nav and blog heading", () => {
    const html = readFileSync(resolve(siteDir, "blog/index.html"), "utf8");
    expect(html).toContain("/blog/");
    expect(html).toContain("/projects/");
    expect(html.toLowerCase()).toContain("blog");
  });

  it("projects/index.html exists and contains nav and projects heading", () => {
    const html = readFileSync(resolve(siteDir, "projects/index.html"), "utf8");
    expect(html).toContain("/blog/");
    expect(html).toContain("/projects/");
    expect(html.toLowerCase()).toContain("project");
  });

  it("contact/index.html exists and contains nav and contact heading", () => {
    const html = readFileSync(resolve(siteDir, "contact/index.html"), "utf8");
    expect(html).toContain("/blog/");
    expect(html).toContain("/contact/");
    expect(html.toLowerCase()).toContain("contact");
  });

  it("404.html contains nav links", () => {
    const html = readFileSync(resolve(siteDir, "404.html"), "utf8");
    expect(html).toContain("/blog/");
    expect(html).toContain("/projects/");
  });

  // Resume page is merged into About; the old URL must redirect
  it("resume/index.html is a redirect stub pointing at /about/", () => {
    const html = readFileSync(resolve(siteDir, "resume/index.html"), "utf8");
    expect(html).toMatch(/http-equiv=["']refresh["'][^>]*url=\/about\//i);
    expect(html).toMatch(/name=["']robots["'][^>]*noindex/i);
  });

  it("about/index.html carries the merged resume content", () => {
    const html = readFileSync(resolve(siteDir, "about/index.html"), "utf8");
    expect(html).toContain("Currently studying for CompTIA Network+");
    expect(html).toContain("/files/Levi_Huff_Resume.pdf");
  });

  // Passthrough artifact checks — if these fail, a passthroughCopy was removed
  it("_site/robots.txt is present (passthrough)", () => {
    expect(existsSync(resolve(siteDir, "robots.txt"))).toBe(true);
    const robots = readFileSync(resolve(siteDir, "robots.txt"), "utf8");
    expect(robots).toContain(`Sitemap: ${site.url}/sitemap.xml`);
    expect(robots).not.toMatch(/^Disallow:\s*\/\s*$/im);
  });

  it("_site/_headers is present (passthrough)", () => {
    expect(existsSync(resolve(siteDir, "_headers"))).toBe(true);
  });

  it("_site/humans.txt is present (passthrough)", () => {
    expect(existsSync(resolve(siteDir, "humans.txt"))).toBe(true);
  });

  // CSS output check — also asserts the production build ran (minified = 1-3 non-empty lines)
  it("_site/css/styles.css is the minified production build", () => {
    const cssPath = resolve(siteDir, "css/styles.css");
    expect(existsSync(cssPath)).toBe(true);
    const css = readFileSync(cssPath, "utf8");
    expect(css.trim().length).toBeGreaterThan(1000);
    const nonEmptyLines = css.split("\n").filter((l) => l.trim().length > 0);
    expect(nonEmptyLines.length, "CSS has too many lines — looks like a dev build, not minified").toBeLessThanOrEqual(5);
  });

  // Internal link integrity
  it("all root-relative href and src values resolve within _site/", () => {
    const htmlFiles = findHtmlFiles(siteDir);
    const broken = [];

    for (const file of htmlFiles) {
      const html = readFileSync(file, "utf8");
      const attrs = [...html.matchAll(/\b(?:href|src)="([^"]+)"/g)].map(
        (m) => m[1]
      );
      for (const attr of attrs) {
        // Skip external, protocol-relative, fragment-only, and non-root-relative
        if (!attr.startsWith("/") || attr.startsWith("//")) continue;
        // Strip fragment and query string
        const urlPath = attr.split("#")[0].split("?")[0];
        if (!urlPath) continue;
        const candidate = resolve(siteDir, urlPath.replace(/^\//, ""));
        const exists =
          existsSync(candidate) ||
          existsSync(resolve(candidate, "index.html"));
        if (!exists) {
          broken.push(`${attr} in ${file.replace(siteDir, "")}`);
        }
      }
    }

    expect(broken, `Broken links:\n${broken.join("\n")}`).toHaveLength(0);
  });

  it("local href fragments resolve to an id on their target page", () => {
    const problems = [];
    const origin = "https://levihuff.net";

    function pageForUrl(pathname) {
      const clean = decodeURIComponent(pathname || "/").replace(/^\/+/, "");
      const direct = resolve(siteDir, clean);
      if (clean.endsWith(".html")) return direct;
      return resolve(siteDir, clean, "index.html");
    }

    for (const file of findHtmlFiles(siteDir)) {
      const html = readFileSync(file, "utf8");
      for (const match of html.matchAll(/\bhref="([^"]*#[^"]+)"/g)) {
        const href = match[1];
        let url;
        try {
          url = new URL(href, `${origin}${file.replace(siteDir, "")}`);
        } catch {
          problems.push(`${href} in ${file.replace(siteDir, "")}: invalid URL`);
          continue;
        }
        if (url.origin !== origin || !url.hash) continue;
        const target = pageForUrl(url.pathname);
        if (!existsSync(target)) {
          problems.push(`${href} in ${file.replace(siteDir, "")}: target missing`);
          continue;
        }
        const targetHtml = readFileSync(target, "utf8");
        const id = decodeURIComponent(url.hash.slice(1));
        const escapedId = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        if (!new RegExp(`\\bid=["']${escapedId}["']`).test(targetHtml)) {
          problems.push(`${href} in ${file.replace(siteDir, "")}: fragment missing`);
        }
      }
    }

    expect(problems, `Broken local fragments:\n${problems.join("\n")}`).toHaveLength(0);
  });

  it("CSS asset URLs and metadata images resolve to built assets", () => {
    const css = readFileSync(resolve(siteDir, "css/styles.css"), "utf8");
    const cssProblems = [];
    for (const match of css.matchAll(/url\((?:"|')?(\/[^)"']+)(?:"|')?\)/g)) {
      const asset = resolve(siteDir, match[1].split(/[?#]/)[0].replace(/^\//, ""));
      if (!existsSync(asset)) cssProblems.push(`CSS: ${match[1]}`);
    }

    const metadataProblems = [];
    for (const file of findHtmlFiles(siteDir)) {
      const html = readFileSync(file, "utf8");
      const metas = [...html.matchAll(/<meta\s+([^>]+)>/gi)].map((match) => {
        const attrs = Object.fromEntries(
          [...match[1].matchAll(/([\w:-]+)=["']([^"']*)["']/g)].map((attr) => [attr[1].toLowerCase(), attr[2]])
        );
        return attrs;
      });
      for (const meta of metas.filter((entry) =>
        entry.property === "og:image" || entry.name === "twitter:image"
      )) {
        let url;
        try {
          url = new URL(meta.content, "https://levihuff.net/");
        } catch {
          metadataProblems.push(`${file.replace(siteDir, "")}: invalid image URL ${meta.content}`);
          continue;
        }
        if (url.origin !== "https://levihuff.net") continue;
        const asset = resolve(siteDir, decodeURIComponent(url.pathname).replace(/^\//, ""));
        if (!existsSync(asset)) metadataProblems.push(`${file.replace(siteDir, "")}: missing ${url.pathname}`);
      }

      for (const image of metas.filter((entry) => entry.property === "og:image")) {
        const imageUrl = new URL(image.content, "https://levihuff.net/");
        const actual = imageUrl.origin === "https://levihuff.net"
          ? imageDimensions(imageUrl.pathname, resolve(root, "src"))
          : null;
        const width = Number(metas.find((entry) => entry.property === "og:image:width")?.content);
        const height = Number(metas.find((entry) => entry.property === "og:image:height")?.content);
        if (!actual || width !== actual.width || height !== actual.height) {
          metadataProblems.push(`${file.replace(siteDir, "")}: OG image dimensions missing`);
        }
      }
    }

    expect(cssProblems, `Missing CSS assets:\n${cssProblems.join("\n")}`).toHaveLength(0);
    expect(metadataProblems, `Invalid metadata images:\n${metadataProblems.join("\n")}`).toHaveLength(0);
  });

  it("security.txt has a current contact, canonical URL, and near-term expiry", () => {
    const security = readFileSync(resolve(siteDir, ".well-known/security.txt"), "utf8");
    expect(security).toContain(`Contact: mailto:${site.email}`);
    expect(security).toContain("Canonical: https://levihuff.net/.well-known/security.txt");
    const expires = security.match(/^Expires:\s*(\S+)/m);
    expect(expires).toBeTruthy();
    const expiryMs = Date.parse(expires[1]);
    expect(Number.isNaN(expiryMs)).toBe(false);
    expect(expiryMs).toBeGreaterThan(Date.now());
    expect(expiryMs).toBeLessThanOrEqual(Date.now() + 366 * 24 * 60 * 60 * 1000);
  });

  it("does not deploy .htaccess or explicitly excluded Markdown sources", () => {
    expect(existsSync(resolve(siteDir, ".htaccess"))).toBe(false);

    const ignorePath = resolve(root, ".eleventyignore");
    const ignoredSources = (existsSync(ignorePath) ? readFileSync(ignorePath, "utf8") : "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#") && line.endsWith(".md"));
    const ignoredSlugs = ignoredSources.map((source) => basename(source, ".md"));

    for (const file of findHtmlFiles(siteDir)) {
      const contents = readFileSync(file, "utf8");
      for (const slug of ignoredSlugs) {
        expect(contents, `${file.replace(siteDir, "")} includes excluded source ${slug}`).not.toContain(slug);
      }
    }

    for (const output of ["feed.xml", "sitemap.xml", "llms.txt"]) {
      const contents = readFileSync(resolve(siteDir, output), "utf8");
      for (const slug of ignoredSlugs) {
        expect(contents, `${output} includes excluded source ${slug}`).not.toContain(slug);
      }
    }
    for (const slug of ignoredSlugs) {
      expect(existsSync(resolve(siteDir, "blog", slug, "index.html"))).toBe(false);
    }
  });

  // Meta / OG tags
  it("index.html has a non-empty <title>", () => {
    const html = readFileSync(resolve(siteDir, "index.html"), "utf8");
    const match = html.match(/<title>([^<]*)<\/title>/i);
    expect(match, "no <title> found").toBeTruthy();
    expect(match[1].trim()).not.toBe("");
  });

  it("index.html has a meta description", () => {
    const html = readFileSync(resolve(siteDir, "index.html"), "utf8");
    expect(html).toMatch(/<meta\s[^>]*name=["']description["'][^>]*>/i);
  });

  it("index.html has og:title and og:description meta tags", () => {
    const html = readFileSync(resolve(siteDir, "index.html"), "utf8");
    expect(html).toMatch(/property=["']og:title["']/i);
    expect(html).toMatch(/property=["']og:description["']/i);
  });

  // Individual blog post pages
  it("at least one individual blog post page is built", () => {
    const blogDir = resolve(siteDir, "blog");
    const entries = readdirSync(blogDir, { withFileTypes: true });
    const postDirs = entries.filter(
      (e) => e.isDirectory() && existsSync(resolve(blogDir, e.name, "index.html"))
    );
    expect(postDirs.length).toBeGreaterThan(0);
  });

  it("blog posts show a reusable GoatCounter-backed view count", () => {
    const html = readFileSync(
      resolve(siteDir, "blog/tire-discounters-it-support/index.html"),
      "utf8"
    );
    expect(html).toContain('data-goatcounter="https://levihuff-test.goatcounter.com/count"');
    expect(html).toContain("data-view-count");
    expect(html).toContain('data-view-count="/blog/tire-discounters-it-support/"');
    expect(html).toContain("/counter/");
  });

  // feed.xml has entries
  it("feed.xml contains at least one <entry> element", () => {
    const feed = readFileSync(resolve(siteDir, "feed.xml"), "utf8");
    expect(feed).toMatch(/<entry>/i);
  });

  it("blog post eager-loads first image and lazy-loads below-fold images", () => {
    const html = readFileSync(
      resolve(siteDir, "blog/owning-my-ai-memory/index.html"),
      "utf8"
    );
    const hero = html.match(/<img\b[^>]*owning-my-ai-memory-circuit-brain\.jpg[^>]*>/i);
    const graph = html.match(/<img\b[^>]*owning-my-ai-memory-vault-graph\.webp[^>]*>/i);
    const graphIndex = html.match(/<img\b[^>]*owning-my-ai-memory-vault-graph-index\.webp[^>]*>/i);
    expect(hero, "hero image not found").toBeTruthy();
    expect(graph, "vault graph image not found").toBeTruthy();
    expect(graphIndex, "vault graph index image not found").toBeTruthy();
    expect(hero[0]).toMatch(/\bfetchpriority="high"/);
    expect(hero[0]).not.toMatch(/\bloading="lazy"/);
    expect(graph[0]).toMatch(/\bloading="lazy"/);
    expect(graphIndex[0]).toMatch(/\bloading="lazy"/);
  });

  // img alt text
  it("no <img> element in built HTML is missing an alt attribute", () => {
    const htmlFiles = findHtmlFiles(siteDir);
    const missing = [];

    for (const file of htmlFiles) {
      const html = readFileSync(file, "utf8");
      const imgs = html.match(/<img\b[^>]*>/gi) || [];
      for (const img of imgs) {
        if (!/\balt=/i.test(img)) {
          missing.push(`${img.slice(0, 80)} in ${file.replace(siteDir, "")}`);
        }
      }
    }

    expect(missing, `<img> tags missing alt:\n${missing.join("\n")}`).toHaveLength(0);
  });

  // ── SEO regression guards ────────────────────────────────────────

  function isNoindexed(html) {
    return /<meta\s[^>]*name=["']robots["'][^>]*noindex/i.test(html);
  }

  function extractJsonLd(html) {
    const blocks = [...html.matchAll(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g
    )].map((m) => JSON.parse(m[1]));
    return blocks.flatMap((block) =>
      Array.isArray(block["@graph"]) ? [block, ...block["@graph"]] : [block]
    );
  }

  it("every indexable page has title, description, canonical, and og tags", () => {
    const problems = [];
    for (const file of findHtmlFiles(siteDir)) {
      const html = readFileSync(file, "utf8");
      if (isNoindexed(html)) continue;
      const rel = file.replace(siteDir, "");

      const title = html.match(/<title>([^<]*)<\/title>/i);
      if (!title || !title[1].trim()) problems.push(`${rel}: missing <title>`);

      const checks = {
        "meta description": /<meta\s[^>]*name=["']description["'][^>]*content=["'][^"']+["']/i,
        canonical: /<link\s[^>]*rel=["']canonical["'][^>]*href=["']https:\/\/[^"']+["']/i,
        "og:title": /<meta\s[^>]*property=["']og:title["'][^>]*content=["'][^"']+["']/i,
        "og:description": /<meta\s[^>]*property=["']og:description["'][^>]*content=["'][^"']+["']/i,
        "og:url": /<meta\s[^>]*property=["']og:url["'][^>]*content=["']https:\/\/[^"']+["']/i,
      };
      for (const [name, re] of Object.entries(checks)) {
        if (!re.test(html)) problems.push(`${rel}: missing ${name}`);
      }
    }
    expect(problems, `SEO tag gaps:\n${problems.join("\n")}`).toHaveLength(0);
  });

  it("no page title duplicates the | Levi Huff suffix", () => {
    const bad = [];
    for (const file of findHtmlFiles(siteDir)) {
      const html = readFileSync(file, "utf8");
      const title = html.match(/<title>([^<]*)<\/title>/i);
      if (title && /\|\s*Levi Huff\s*\|\s*Levi Huff/.test(title[1])) {
        bad.push(`${file.replace(siteDir, "")}: ${title[1]}`);
      }
    }
    expect(bad, `Duplicated title suffix:\n${bad.join("\n")}`).toHaveLength(0);
  });

  it("404.html is noindexed", () => {
    const html = readFileSync(resolve(siteDir, "404.html"), "utf8");
    expect(isNoindexed(html)).toBe(true);
  });

  it("index.html declares og:locale", () => {
    const html = readFileSync(resolve(siteDir, "index.html"), "utf8");
    expect(html).toMatch(/<meta\s[^>]*property=["']og:locale["'][^>]*content=["']en_US["']/i);
  });

  it("every JSON-LD block on every page parses as valid JSON", () => {
    const bad = [];
    for (const file of findHtmlFiles(siteDir)) {
      const html = readFileSync(file, "utf8");
      try {
        extractJsonLd(html);
      } catch (e) {
        bad.push(`${file.replace(siteDir, "")}: ${e.message}`);
      }
    }
    expect(bad, `Invalid JSON-LD:\n${bad.join("\n")}`).toHaveLength(0);
  });

  it("index.html has Person JSON-LD with knowsAbout and full sameAs", () => {
    const html = readFileSync(resolve(siteDir, "index.html"), "utf8");
    const person = extractJsonLd(html).find((b) => b["@type"] === "Person");
    expect(person, "no Person JSON-LD on homepage").toBeTruthy();
    expect(Array.isArray(person.knowsAbout)).toBe(true);
    expect(person.knowsAbout.length).toBeGreaterThan(0);
    expect(person.knowsAbout).toEqual(career.knowsAbout);
    expect(person.sameAs).toEqual([site.social.github, site.social.linkedin]);
    expect(person).not.toHaveProperty("hasCredential");
    expect(person).not.toHaveProperty("jobTitle");
  });

  it("career pages present current study separately from earned credentials", () => {
    for (const route of ["index.html", "about/index.html", "contact/index.html", "projects/index.html", "infrastructure/index.html"]) {
      const html = readFileSync(resolve(siteDir, route), "utf8");
      expect(html).not.toMatch(/CCNA|Cisco Certified|CompTIA A\+|CompTIA ITF\+|1,200\+|180\+|40%|90%|98%|51%/i);
    }
    const home = readFileSync(resolve(siteDir, "index.html"), "utf8");
    for (const fact of [career.summary, career.degree, career.institution, career.study]) {
      expect(home).toContain(fact);
    }
  });

  it("retired infrastructure routes redirect to existing pages and anchors", () => {
    const redirects = JSON.parse(readFileSync(resolve(root, "src/_data/retiredInfrastructure.json"), "utf8"));
    for (const redirect of redirects) {
      const html = readFileSync(resolve(siteDir, "infrastructure", redirect.slug, "index.html"), "utf8");
      expect(html).toContain('content="noindex"');
      expect(html).toContain(`url=${redirect.target}`);
      const [path, anchor] = redirect.target.split("#");
      const target = readFileSync(resolve(siteDir, path.slice(1), "index.html"), "utf8");
      if (anchor) expect(target).toContain(`id="${anchor}"`);
    }
  });

  it("about page has visible direct answers and ProfilePage JSON-LD", () => {
    const html = readFileSync(resolve(siteDir, "about/index.html"), "utf8");
    const section = html.match(/<section id="quick-answers"[^>]*>([\s\S]*?)<\/section>/);
    expect(section).not.toBeNull();
    const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    const escapeText = (value) => value.replace(/[&<>"']/g, (character) => entities[character]);
    for (const { question, answer } of require("../src/_data/answers.json")) {
      expect(section[1]).toContain(`>${escapeText(question)}</h3>`);
      expect(section[1]).toContain(`>${escapeText(answer)}</p>`);
    }
    const profile = extractJsonLd(html).find((b) => b["@type"] === "ProfilePage");
    expect(profile, "no ProfilePage JSON-LD on about page").toBeTruthy();
    expect(profile.mainEntity["@id"]).toBe("https://levihuff.net/about/#person");
  });

  it("sitewide entity graph and authored work use one canonical Person id", () => {
    const expected = "https://levihuff.net/about/#person";
    const postHtml = readFileSync(
      resolve(siteDir, "blog/tire-discounters-it-support/index.html"),
      "utf8"
    );
    const post = extractJsonLd(postHtml).find((b) => b["@type"] === "BlogPosting");
    expect(post.author["@id"]).toBe(expected);
    expect(post.publisher["@id"]).toBe(expected);
    expect(post.isPartOf["@id"]).toBe("https://levihuff.net/#website");
    expect(postHtml).toContain('rel="author"');

    const infraHtml = readFileSync(
      resolve(siteDir, "infrastructure/proxmox-node/index.html"),
      "utf8"
    );
    const page = extractJsonLd(infraHtml).find((b) => b["@type"] === "WebPage");
    expect(page.author["@id"]).toBe(expected);
    expect(page.isPartOf["@id"]).toBe("https://levihuff.net/#website");
  });

  it("pages advertise the AI-readable guide", () => {
    const html = readFileSync(resolve(siteDir, "index.html"), "utf8");
    expect(html).toMatch(/<link\s[^>]*rel=["']alternate["'][^>]*href=["']\/llms\.txt["']/i);
  });

  it("every page carries the sitewide WebSite JSON-LD", () => {
    const missing = [];
    for (const file of findHtmlFiles(siteDir)) {
      const html = readFileSync(file, "utf8");
      // The resume redirect stub does not use base.njk
      if (!/<script type="application\/ld\+json">/.test(html)) {
        if (!isNoindexed(html)) missing.push(file.replace(siteDir, ""));
        continue;
      }
      const site = extractJsonLd(html).find((b) => b["@type"] === "WebSite");
      if (!site || !site.name || !site.url) missing.push(file.replace(siteDir, ""));
    }
    expect(missing, `Pages missing WebSite JSON-LD:\n${missing.join("\n")}`).toHaveLength(0);
  });

  it("a blog post has BlogPosting and BreadcrumbList JSON-LD", () => {
    const html = readFileSync(
      resolve(siteDir, "blog/tire-discounters-it-support/index.html"),
      "utf8"
    );
    const blocks = extractJsonLd(html);
    const post = blocks.find((b) => b["@type"] === "BlogPosting");
    expect(post, "no BlogPosting JSON-LD").toBeTruthy();
    expect(post.headline).toBeTruthy();
    expect(post.datePublished).toBeTruthy();
    const crumbs = blocks.find((b) => b["@type"] === "BreadcrumbList");
    expect(crumbs, "no BreadcrumbList JSON-LD").toBeTruthy();
    expect(crumbs.itemListElement.length).toBe(3);
  });

  it("a blog post emits article:tag OG meta from its tags", () => {
    const html = readFileSync(
      resolve(siteDir, "blog/tire-discounters-it-support/index.html"),
      "utf8"
    );
    const tags = [...html.matchAll(/<meta\s[^>]*property=["']article:tag["'][^>]*content=["']([^"']+)["']/gi)];
    expect(tags.length).toBeGreaterThan(0);
    expect(tags.map((m) => m[1])).toContain("mdt");
  });

  it("every infrastructure entry page has WebPage JSON-LD with about and breadcrumb", () => {
    const infraDir = resolve(siteDir, "infrastructure");
    const entries = readdirSync(infraDir, { withFileTypes: true }).filter((e) =>
      e.isDirectory()
    );
    expect(entries.length).toBeGreaterThan(0);
    for (const entry of entries) {
      const html = readFileSync(resolve(infraDir, entry.name, "index.html"), "utf8");
      if (isNoindexed(html)) continue; // Retired entries redirect to audited content.
      const page = extractJsonLd(html).find((b) => b["@type"] === "WebPage");
      expect(page, `no WebPage JSON-LD in /infrastructure/${entry.name}/`).toBeTruthy();
      expect(page.name).toBeTruthy();
      expect(page.description).toBeTruthy();
      expect(Array.isArray(page.about)).toBe(true);
      expect(page.about.length).toBeGreaterThan(0);
      expect(page.breadcrumb["@type"]).toBe("BreadcrumbList");
    }
  });

  it("every sitemap URL resolves to a built, indexable page", () => {
    const sitemap = readFileSync(resolve(siteDir, "sitemap.xml"), "utf8");
    const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url);
    expect(urls.length).toBeGreaterThan(0);
    expect(new Set(urls).size).toBe(urls.length);
    const problems = [];
    for (const url of urls) {
      if (!url.startsWith(`${site.url}/`)) {
        problems.push(`${url}: outside the canonical site`);
        continue;
      }
      const file = resolve(siteDir, url.slice(site.url.length + 1), "index.html");
      if (!existsSync(file)) {
        problems.push(`${url}: no built page`);
        continue;
      }
      const html = readFileSync(file, "utf8");
      if (isNoindexed(html)) {
        problems.push(`${url}: noindexed page listed in sitemap`);
      }
      if (!html.includes(`<link rel="canonical" href="${url}">`) ||
          !html.includes(`<meta property="og:url" content="${url}">`)) {
        problems.push(`${url}: canonical or Open Graph URL disagrees with sitemap`);
      }
    }
    expect(problems, `Sitemap problems:\n${problems.join("\n")}`).toHaveLength(0);
  });

  it("single-post tag pages are noindexed, multi-post tag pages are not", () => {
    // mdt appears on exactly one post; ai appears on several
    const single = readFileSync(resolve(siteDir, "tags/mdt/index.html"), "utf8");
    const multi = readFileSync(resolve(siteDir, "tags/ai/index.html"), "utf8");
    expect(isNoindexed(single)).toBe(true);
    expect(isNoindexed(multi)).toBe(false);
  });

  it("projects page inline data is jsonScript-escaped (no raw < in the serialized JSON)", () => {
    const html = readFileSync(resolve(siteDir, "projects/index.html"), "utf8");
    const match = html.match(/const projects = (.*);/);
    expect(match, "no `const projects = ...;` line found").toBeTruthy();
    const json = match[1];
    expect(json.length, "serialized projects data is empty").toBeGreaterThan(0);
    // jsonScript escapes every "<" to the \\u003c sequence, so a raw "<" is always a regression
    expect(json).not.toContain("<");
    // projects.json descriptions contain <strong>, so the escaped marker must
    // be present — this fails if the jsonScript filter is ever reverted to dump
    expect(json).toContain("\\u003c");
  });

  it("blog index inline posts data is jsonScript-escaped (no raw < in the array literal)", () => {
    const html = readFileSync(resolve(siteDir, "blog/index.html"), "utf8");
    const start = html.indexOf("const posts = [");
    expect(start, "no `const posts = [` found").toBeGreaterThan(-1);
    const end = html.indexOf("];", start);
    expect(end, "no closing `];` found after `const posts = [`").toBeGreaterThan(start);
    const region = html.slice(start + "const posts = [".length, end);
    expect(region.trim().length, "posts array literal is empty").toBeGreaterThan(0);
    // Any legitimate "<" in post data is escaped to the \\u003c sequence by
    // jsonScript, so a raw "<" inside the array literal is always a bug
    expect(region).not.toContain("<");
  });

  it("every indexable page has exactly one h1", () => {
    const bad = [];
    for (const file of findHtmlFiles(siteDir)) {
      const html = readFileSync(file, "utf8");
      if (isNoindexed(html)) continue;
      const count = (html.match(/<h1[\s>]/gi) || []).length;
      if (count !== 1) bad.push(`${file.replace(siteDir, "")}: ${count} h1 elements`);
    }
    expect(bad, `h1 problems:\n${bad.join("\n")}`).toHaveLength(0);
  });
});
