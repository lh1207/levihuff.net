import { describe, it, expect } from "vitest";
import { createRequire } from "module";
import { readFileSync, readdirSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import { execFileSync } from "child_process";

const require = createRequire(import.meta.url);
const projects = require("../src/_data/projects.json");
const experience = require("../src/_data/experience.json");
const skills = require("../src/_data/skills.json");
const tools = require("../src/_data/tools.json");
const navigation = require("../src/_data/navigation.json");
const site = require("../src/_data/site.json");
const answers = require("../src/_data/answers.json");
const infra = require("../src/_data/infra.js");
const career = require("../src/_data/career.json");
const highlights = require("../src/_data/highlights.json");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

describe("analytics.js", () => {
  const loadAnalytics = (endpoint) => execFileSync(
    process.execPath,
    ["-e", "process.stdout.write(require('./src/_data/analytics.js').goatCounterEndpoint)"],
    {
      cwd: root,
      encoding: "utf8",
      env: { ...process.env, GOATCOUNTER_ENDPOINT: endpoint },
      stdio: ["ignore", "pipe", "pipe"]
    }
  );

  it("accepts an HTTPS GoatCounter count endpoint", () => {
    expect(loadAnalytics("https://example.goatcounter.com/count"))
      .toBe("https://example.goatcounter.com/count");
  });

  it("rejects unsafe or malformed endpoints", () => {
    expect(() => loadAnalytics("http://example.goatcounter.com/count")).toThrow();
    expect(() => loadAnalytics('https://example.goatcounter.com/count?q="bad"')).toThrow();
  });
});

describe("career.json", () => {
  it("provides the shared career content required by the pages and resume", () => {
    for (const field of ["headline", "summary", "background", "degree", "institution", "study", "seeking"]) {
      expect(typeof career[field]).toBe("string");
      expect(career[field].trim()).not.toBe("");
    }
    for (const field of ["base", "locality", "preference"]) expect(career.location[field]).toBeTruthy();
    for (const field of ["heading", "text"]) expect(career.learning[field]).toBeTruthy();
    expect(career.supportAreas.length).toBeGreaterThan(0);
    for (const area of career.supportAreas) {
      expect(area.heading).toBeTruthy();
      expect(area.text).toBeTruthy();
    }
    expect(career.knowsAbout.length).toBeGreaterThan(0);
    for (const skill of career.knowsAbout) expect(typeof skill).toBe("string");
  });
});

describe("projects.json", () => {
  it("is a non-empty array", () => {
    expect(Array.isArray(projects)).toBe(true);
    expect(projects.length).toBeGreaterThan(0);
  });

  it("every project has required string fields", () => {
    for (const p of projects) {
      expect(typeof p.title, `title missing on "${p.title}"`).toBe("string");
      expect(p.title.trim()).not.toBe("");
      expect(typeof p.description).toBe("string");
      expect(typeof p.image).toBe("string");
      expect(typeof p.imageAlt).toBe("string");
    }
  });

  it("every project has numeric image dimensions", () => {
    for (const p of projects) {
      expect(typeof p.imageWidth, `imageWidth on "${p.title}"`).toBe("number");
      expect(typeof p.imageHeight, `imageHeight on "${p.title}"`).toBe("number");
      expect(p.imageWidth).toBeGreaterThan(0);
      expect(p.imageHeight).toBeGreaterThan(0);
    }
  });

  it("any project with a non-null link also has a non-empty linkLabel", () => {
    for (const p of projects) {
      if (p.link !== null && p.link !== undefined) {
        expect(typeof p.linkLabel, `linkLabel missing on "${p.title}"`).toBe("string");
        expect(p.linkLabel.trim()).not.toBe("");
      }
    }
  });

  it("paragraphs is an array of {label, text} objects", () => {
    for (const p of projects) {
      expect(Array.isArray(p.paragraphs), `paragraphs on "${p.title}"`).toBe(true);
      for (const para of p.paragraphs) {
        expect(typeof para.label).toBe("string");
        expect(typeof para.text).toBe("string");
      }
    }
  });

  it("category is one of the allowed filter values", () => {
    const CATEGORIES = ["infrastructure", "work", "software", "ai"];
    for (const p of projects) {
      expect(typeof p.category, `category on "${p.title}"`).toBe("string");
      expect(CATEGORIES, `category on "${p.title}"`).toContain(p.category);
    }
  });

  it("does not carry the removed summary or featured fields", () => {
    for (const p of projects) {
      expect(p, `summary on "${p.title}" should have been removed`).not.toHaveProperty("summary");
      expect(p, `featured on "${p.title}" should have been removed`).not.toHaveProperty("featured");
    }
  });

  it("stack and meta, when present, are non-empty strings", () => {
    for (const field of ["stack", "meta"]) {
      for (const p of projects) {
        if (p[field] === undefined || p[field] === null) continue;
        expect(typeof p[field], `${field} on "${p.title}"`).toBe("string");
        expect(p[field].trim(), `${field} on "${p.title}"`).not.toBe("");
      }
    }
  });

  it("imageClass, when present, is one of the allowed values", () => {
    const IMAGE_CLASSES = ["logo", "screenshot"];
    for (const p of projects) {
      if (p.imageClass === undefined || p.imageClass === null) continue;
      expect(IMAGE_CLASSES, `imageClass on "${p.title}"`).toContain(p.imageClass);
    }
  });

  it("imageLoading, when present, is one of the allowed values", () => {
    const IMAGE_LOADING = ["eager", "lazy"];
    for (const p of projects) {
      if (p.imageLoading === undefined || p.imageLoading === null) continue;
      expect(IMAGE_LOADING, `imageLoading on "${p.title}"`).toContain(p.imageLoading);
    }
  });
});

describe("infra.js", () => {
  const SECTIONS = ["infrastructure", "homelab", "ai-ops"];
  const KINDS = ["project", "service"];

  it("is a non-empty array", () => {
    expect(Array.isArray(infra)).toBe(true);
    expect(infra.length).toBeGreaterThan(0);
  });

  it("every entry has the required string fields", () => {
    for (const e of infra) {
      for (const field of ["slug", "name", "role", "status", "summary"]) {
        expect(typeof e[field], `${field} on "${e.name || e.slug}"`).toBe("string");
        expect(e[field].trim()).not.toBe("");
      }
    }
  });

  it("slugs are unique and url-safe", () => {
    const slugs = infra.map((e) => e.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) {
      expect(slug).toMatch(/^[a-z0-9-]+$/);
    }
  });

  it("section and kind are from the allowed sets", () => {
    for (const e of infra) {
      expect(SECTIONS, `section on "${e.slug}"`).toContain(e.section);
      expect(KINDS, `kind on "${e.slug}"`).toContain(e.kind);
    }
  });

  it("stack is a non-empty array of strings", () => {
    for (const e of infra) {
      expect(Array.isArray(e.stack), `stack on "${e.slug}"`).toBe(true);
      expect(e.stack.length).toBeGreaterThan(0);
      for (const tech of e.stack) {
        expect(typeof tech).toBe("string");
        expect(tech.trim()).not.toBe("");
      }
    }
  });

  it("details is an array of {label, text} objects", () => {
    for (const e of infra) {
      expect(Array.isArray(e.details), `details on "${e.slug}"`).toBe(true);
      for (const d of e.details) {
        expect(typeof d.label).toBe("string");
        expect(typeof d.text).toBe("string");
        expect(d.label.trim()).not.toBe("");
        expect(d.text.trim()).not.toBe("");
      }
    }
  });

  it("links is an array of {label, url} objects with root-relative or https urls", () => {
    for (const e of infra) {
      expect(Array.isArray(e.links), `links on "${e.slug}"`).toBe(true);
      for (const link of e.links) {
        expect(typeof link.label).toBe("string");
        expect(link.label.trim()).not.toBe("");
        expect(typeof link.url).toBe("string");
        expect(link.url).toMatch(/^(\/|https:\/\/)/);
      }
    }
  });

  it("featured is a boolean on every entry", () => {
    for (const e of infra) {
      expect(typeof e.featured, `featured on "${e.slug}"`).toBe("boolean");
    }
  });

  it("no entry copy contains em dashes", () => {
    const text = JSON.stringify(infra);
    expect(text).not.toContain("—");
  });
});

describe("source templates", () => {
  const srcDir = resolve(dirname(fileURLToPath(import.meta.url)), "../src");

  function findFiles(dir, ext) {
    const results = [];
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = resolve(dir, entry.name);
      if (entry.isDirectory()) {
        results.push(...findFiles(full, ext));
      } else if (entry.name.endsWith(ext)) {
        results.push(full);
      }
    }
    return results;
  }

  // Blog markdown is excluded: posts may quote real files verbatim inside
  // code blocks, and quoted code is not site copy.
  it("no .njk template contains em dashes", () => {
    const offenders = [];
    for (const file of findFiles(srcDir, ".njk")) {
      const content = readFileSync(file, "utf8");
      if (content.includes("—")) {
        offenders.push(file.replace(srcDir, "src"));
      }
    }
    expect(offenders, `Em dashes found in:\n${offenders.join("\n")}`).toHaveLength(0);
  });
});

describe("experience.json", () => {
  it("is a non-empty array", () => {
    expect(Array.isArray(experience)).toBe(true);
    expect(experience.length).toBeGreaterThan(0);
  });

  it("every entry has company, focusAreas, and description", () => {
    for (const e of experience) {
      expect(typeof e.company).toBe("string");
      expect(e.company.trim()).not.toBe("");
      expect(typeof e.focusAreas).toBe("string");
      expect(e.focusAreas.trim()).not.toBe("");
      expect(typeof e.description).toBe("string");
      expect(e.description.trim()).not.toBe("");
    }
  });

  it("highlights, when present, is a non-empty array of non-empty strings", () => {
    for (const e of experience) {
      if (e.highlights === undefined) continue;
      expect(Array.isArray(e.highlights), `highlights on "${e.company}" must be an array`).toBe(true);
      expect(e.highlights.length, `highlights on "${e.company}" must not be empty`).toBeGreaterThan(0);
      for (const h of e.highlights) {
        expect(typeof h).toBe("string");
        expect(h.trim()).not.toBe("");
      }
    }
  });
});

describe("skills.json", () => {
  it("is a non-empty array", () => {
    expect(Array.isArray(skills)).toBe(true);
    expect(skills.length).toBeGreaterThan(0);
  });

  it("every group has a heading and non-empty items array", () => {
    for (const group of skills) {
      expect(typeof group.heading).toBe("string");
      expect(group.heading.trim()).not.toBe("");
      expect(Array.isArray(group.items)).toBe(true);
      expect(group.items.length).toBeGreaterThan(0);
    }
  });

  it("every skill item has label and text strings", () => {
    for (const group of skills) {
      for (const item of group.items) {
        expect(typeof item.label).toBe("string");
        expect(typeof item.text).toBe("string");
        expect(item.label.trim()).not.toBe("");
        expect(item.text.trim()).not.toBe("");
      }
    }
  });
});

describe("tools.json", () => {
  it("is a non-empty array", () => {
    expect(Array.isArray(tools)).toBe(true);
    expect(tools.length).toBeGreaterThan(0);
  });

  it("every tool has non-empty name and category strings", () => {
    for (const tool of tools) {
      for (const field of ["name", "category"]) {
        expect(typeof tool[field], `${field} on "${tool.name}"`).toBe("string");
        expect(tool[field].trim(), `${field} on "${tool.name}"`).not.toBe("");
      }
    }
  });

  it("every category is uppercase", () => {
    for (const tool of tools) {
      expect(tool.category, `category on "${tool.name}"`).toBe(tool.category.toUpperCase());
    }
  });
});

describe("navigation.json", () => {
  it("is a non-empty array", () => {
    expect(Array.isArray(navigation)).toBe(true);
    expect(navigation.length).toBeGreaterThan(0);
  });

  it("every nav item has a non-empty label and a root-relative url", () => {
    for (const item of navigation) {
      expect(typeof item.label).toBe("string");
      expect(item.label.trim()).not.toBe("");
      expect(typeof item.url).toBe("string");
      expect(item.url).toMatch(/^\//);
    }
  });

  it("contains the core pages", () => {
    const urls = navigation.map((n) => n.url);
    expect(urls).toContain("/");
    expect(urls).toContain("/blog/");
    expect(urls).toContain("/contact/");
    expect(urls).toContain("/projects/");
  });

  it("has no duplicate urls", () => {
    const urls = navigation.map((n) => n.url);
    expect(new Set(urls).size).toBe(urls.length);
  });
});

describe("site.json", () => {
  it("has a non-empty name string", () => {
    expect(typeof site.name).toBe("string");
    expect(site.name.trim()).not.toBe("");
  });

  it("has a url starting with https://", () => {
    expect(typeof site.url).toBe("string");
    expect(site.url).toMatch(/^https:\/\//);
  });

  it("has an email containing @", () => {
    expect(typeof site.email).toBe("string");
    expect(site.email).toContain("@");
  });

  it("defines the canonical professional entity", () => {
    expect(typeof site.description).toBe("string");
    expect(site.description.trim()).not.toBe("");
    expect(site).not.toHaveProperty("jobTitle");
    expect(site.image).toMatch(/^\/images\//);
    expect(site.location).toEqual({
      city: "Washington Court House",
      region: "OH",
      country: "US",
    });
    expect(Array.isArray(site.knowsAbout)).toBe(true);
    expect(site.knowsAbout.length).toBeGreaterThan(0);
    expect(site).not.toHaveProperty("credentials");
  });

  it("has a social object with github and linkedin urls", () => {
    expect(site.social).toBeDefined();
    expect(site.social.github).toMatch(/^https:\/\/github\.com\//);
    expect(site.social.linkedin).toMatch(/^https:\/\//);
  });
});

describe("answers.json", () => {
  it("contains distinct, answer-first profile questions", () => {
    expect(Array.isArray(answers)).toBe(true);
    expect(answers.length).toBeGreaterThanOrEqual(5);
    const questions = new Set();
    for (const item of answers) {
      expect(typeof item.question).toBe("string");
      expect(item.question.trim()).toMatch(/\?$/);
      expect(typeof item.answer).toBe("string");
      expect(item.answer.trim().length).toBeGreaterThan(40);
      questions.add(item.question);
    }
    expect(questions.size).toBe(answers.length);
  });
});

describe("highlights.json", () => {
  it("is a non-empty array of curated blog links without em dashes", () => {
    expect(Array.isArray(highlights)).toBe(true);
    expect(highlights.length).toBeGreaterThan(0);
    const urls = new Set();
    for (const item of highlights) {
      for (const field of ["category", "title", "summary", "url"]) {
        expect(typeof item[field], `${field} on "${item.title}"`).toBe("string");
        expect(item[field].trim(), `${field} on "${item.title}"`).not.toBe("");
      }
      expect(item.category).toBe(item.category.toUpperCase());
      expect(item.url).toMatch(/^\/blog\/[a-z0-9-]+\/$/);
      urls.add(item.url);
    }
    expect(urls.size).toBe(highlights.length);
    expect(JSON.stringify(highlights)).not.toContain("—");
  });
});

describe("Infrastructure diagrams", () => {
  const entries = require("../src/_data/infra.js");
  for (const entry of entries.filter(e => e.diagram)) {
    it(`${entry.slug} has accessible, local diagram metadata`, () => {
      const d = entry.diagram;
      expect(d.src).toMatch(/^\/images\/infrastructure\/[a-z-]+\.svg$/);
      expect(d.alt.length).toBeGreaterThan(40);
      expect(d.caption.length).toBeGreaterThan(40);
      expect(d.width).toBeGreaterThan(0);
      expect(d.height).toBeGreaterThan(0);
      expect(d.sources.length).toBeGreaterThan(0);
      for (const source of d.sources) {
        expect(source.label.length).toBeGreaterThan(0);
        expect(source.url).toMatch(/^https:\/\/github.com\//);
      }
    });
  }
});
