const { Resolver } = require('node:dns/promises');
const { mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } = require('node:fs');
const { dirname, resolve } = require('node:path');
const { connect } = require('node:tls');
const { setTimeout: delay } = require('node:timers/promises');
const { url: siteUrl } = require('../src/_data/site.json');

function externalLinks(build, site) {
  const urls = new Set();
  for (const entry of readdirSync(build, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.html')) continue;
    const html = readFileSync(resolve(entry.parentPath, entry.name), 'utf8');
    for (const [, , href] of html.matchAll(/<a\b[^>]*\shref\s*=\s*(["'])(https?:\/\/[^"']+)\1/gi)) {
      const url = URL.parse(href.replace(/&amp;|&#38;/g, '&'));
      if (!url || url.hostname === site.hostname || url.username || url.password) continue;
      url.hash = '';
      urls.add(url.href);
    }
  }
  return [...urls];
}

async function httpStatus(url, redirect = 'follow') {
  const response = await fetch(url, { redirect, signal: AbortSignal.timeout(7000) });
  await response.body?.cancel();
  return response.status;
}

async function checkDns(hostname) {
  const resolver = new Resolver({ timeout: 3000, tries: 1 });
  try {
    await Promise.any([resolver.resolve4(hostname), resolver.resolve6(hostname)]);
  } catch (error) {
    throw new Error(error.errors.map((cause) => cause.code).join(', '));
  }
}

function checkTls(hostname) {
  return new Promise((done, reject) => {
    const socket = connect({ host: hostname, port: 443, servername: hostname });
    socket.setTimeout(7000, () => socket.destroy(new Error('TLS handshake timed out')));
    socket.once('error', reject);
    socket.once('secureConnect', () => {
      const expiry = Date.parse(socket.getPeerCertificate().valid_to);
      socket.destroy();
      if (!Number.isFinite(expiry) || expiry - Date.now() < 14 * 86_400_000) {
        reject(new Error('certificate expires within 14 days or has an invalid expiry'));
      } else done();
    });
  });
}

async function confirmed(probe) {
  try {
    await probe();
  } catch {
    await delay(2000);
    await probe();
  }
}

async function main() {
  const [statePath, build = '_site'] = process.argv.slice(2);
  if (!statePath) throw new Error('Usage: node scripts/check-site-health.cjs STATE_FILE [BUILD_DIR]');
  const site = new URL(siteUrl);
  const urls = externalLinks(build, site);
  const results = new Map();
  await Promise.all(Object.entries({
    [`DNS ${site.hostname}`]: () => checkDns(site.hostname),
    [`TLS ${site.hostname}`]: () => checkTls(site.hostname),
    [`Uptime ${site.origin}`]: async () => {
      const status = await httpStatus(site, 'manual');
      if (status !== 200) throw new Error(`expected HTTP 200, received ${status}`);
    },
  }).map(async ([key, probe]) => {
    try {
      await confirmed(probe);
      results.set(key, 'healthy');
    } catch (error) {
      results.set(key, error.cause?.code ?? error.message);
    }
  }));

  let unverified = 0;
  for (let index = 0; index < urls.length; index += 8) {
    await Promise.all(urls.slice(index, index + 8).map(async (url) => {
      try {
        const status = await httpStatus(url);
        const repeatedStatus = [404, 410].includes(status) ? await httpStatus(url) : status;
        if ([404, 410].includes(status) && [404, 410].includes(repeatedStatus)) {
          results.set(`Link ${url}`, `HTTP ${repeatedStatus} on a repeated request`);
        } else if (repeatedStatus >= 200 && repeatedStatus < 300) {
          results.set(`Link ${url}`, 'healthy');
        } else {
          results.set(`Link ${url}`, null);
          unverified++;
        }
      } catch {
        results.set(`Link ${url}`, null);
        unverified++;
      }
    }));
  }

  let previous;
  try {
    previous = new Set(JSON.parse(readFileSync(statePath, 'utf8')));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    previous = new Set();
  }
  const active = [];
  for (const [key, result] of results) {
    if (result === 'healthy') {
      if (previous.has(key)) console.log(`Recovered: ${key}`);
    } else if (result !== null || previous.has(key)) {
      active.push(key);
      if (!previous.has(key)) {
        console.error(`New failure: ${key}: ${result}`);
        process.exitCode = 2;
      }
    }
  }
  mkdirSync(dirname(statePath), { recursive: true });
  const next = `${statePath}.${process.pid}.tmp`;
  writeFileSync(next, JSON.stringify(active.sort()) + '\n');
  renameSync(next, statePath);
  console.log(`Checked ${urls.length} external URLs (${unverified} unverified). ${active.length} active failures.`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
