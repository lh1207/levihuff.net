const { execFileSync } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const { url: canonicalOrigin } = require('../src/_data/site.json');

const pagePaths = ['/', '/about/', '/projects/', '/blog/', '/infrastructure/', '/contact/'];
const retryDelays = [5000, 15000, 30000, 45000, 60000];

function linkTargets(html, rel) {
  // Inspect the quoted link attributes emitted by the site's base layout.
  const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] ?? '';
  return [...head.matchAll(/<link\b[^>]*>/gi)]
    .map(([tag]) => Object.fromEntries(
      [...tag.matchAll(/\s(rel|href)\s*=\s*(["'])(.*?)\2/gi)]
        .map(([, name, , value]) => [name.toLowerCase(), value]),
    ))
    .filter((link) => link.rel === rel)
    .map((link) => link.href);
}

async function check(origin, { path, type, expected, inspect }) {
  const url = new URL(path, origin);
  try {
    const response = await fetch(url, {
      redirect: 'manual',
      headers: { 'Cache-Control': 'no-cache' },
      signal: AbortSignal.timeout(8000),
    });
    const mime = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    if (response.status !== 200 || !type.includes(mime)) {
      await response.body?.cancel();
      throw new Error(`received HTTP ${response.status}, ${mime ?? 'no content type'}`);
    }
    inspect(Buffer.from(await response.arrayBuffer()));
    return { url };
  } catch (error) {
    return { url, failure: `expected HTTP 200, ${type.join(' or ')}, ${expected}; ${error.message}` };
  }
}

async function main() {
  const maxAttempts = retryDelays.length + 1;
  const [base = canonicalOrigin, markerArg, attemptsArg = String(maxAttempts)] = process.argv.slice(2);
  const origin = new URL(base);
  if (!['http:', 'https:'].includes(origin.protocol) || origin.href !== `${origin.origin}/`) {
    throw new Error('Base URL must be an HTTP(S) origin');
  }
  const marker = markerArg ?? execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
  if (!/^(?:[a-f0-9]{7,40}|dev)$/.test(marker)) throw new Error('Expected a Git hash or dev marker');
  const attempts = Number(attemptsArg);
  if (!Number.isInteger(attempts) || attempts < 1 || attempts > maxAttempts) {
    throw new Error(`Attempts must be an integer between 1 and ${maxAttempts}`);
  }

  const cssPath = `/css/styles.css?v=${marker}`;
  const checks = pagePaths.map((path) => {
    const canonical = new URL(path, canonicalOrigin).href;
    return {
      path,
      type: ['text/html'],
      expected: `canonical ${canonical} and stylesheet ${cssPath}`,
      inspect(body) {
        const html = body.toString();
        const canonicals = linkTargets(html, 'canonical');
        const stylesheets = linkTargets(html, 'stylesheet');
        if (canonicals.length !== 1 || canonicals[0] !== canonical || !stylesheets.includes(cssPath)) {
          throw new Error(`found canonical links ${JSON.stringify(canonicals)} and stylesheets ${JSON.stringify(stylesheets)}`);
        }
      },
    };
  });

  const xml = ['text/xml', 'application/xml'];
  const assets = [
    [cssPath, ['text/css'], 'non-empty CSS', /\S/],
    ['/files/Levi_Huff_Resume.pdf', ['application/pdf'], 'PDF header', /^%PDF-/],
    ['/sitemap.xml', xml, 'sitemap root element', /<urlset\b/],
    ['/feed.xml', [...xml, 'application/atom+xml'], 'Atom feed root element', /<feed\b/],
    ['/llms.txt', ['text/plain'], 'non-empty text', /\S/],
  ];
  for (const [path, type, expected, pattern] of assets) {
    checks.push({ path, type, expected, inspect(body) {
      if (!pattern.test(body.toString())) throw new Error('response body did not match');
    } });
  }

  for (let attempt = 1; attempt <= attempts; attempt++) {
    const results = await Promise.all(checks.map((target) => check(origin, target)));
    const failures = results.filter((result) => result.failure);
    if (!failures.length) {
      console.log(`Smoke check passed for all ${checks.length} URLs at ${origin.origin} (${marker}).`);
      return;
    }
    console.error(`Smoke check attempt ${attempt}/${attempts} failed:`);
    for (const { url, failure } of failures) console.error(`- ${url.href}: ${failure}`);
    if (attempt < attempts) await delay(retryDelays[attempt - 1]);
  }
  process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
