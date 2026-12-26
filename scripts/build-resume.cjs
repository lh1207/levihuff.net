/** Build a tagged, single-column resume from the shared career data.
 * npm ci && npx playwright install chromium && node scripts/build-resume.cjs
 * PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH can select an installed Chromium.
 */
const { chromium } = require('@playwright/test');
const { resolve } = require('node:path');
const career = require('../src/_data/career.json');
const experience = require('../src/_data/experience.json');
const site = require('../src/_data/site.json');
const skills = require('../src/_data/skills.json');
const escape = (value) => String(value).replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const clean = (value) => escape(value.replace(/[–—]/g, '-').replace(/·/g, '|'));
const p = (value) => `<p>${clean(value)}</p>`;
const link = (url, label) => `<a href="${escape(url)}">${clean(label)}</a>`;

async function main() {
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  });
  try {
    const page = await browser.newPage();
    // No remote assets: generation works offline with the installed browser.
    await page.route('**/*', (route) => route.abort());
    await page.setContent(`<!doctype html><html lang="en-US"><head>
      <meta charset="utf-8"><title>Levi Huff - IT support resume</title>
      <style>
        @page { size: letter; margin: 30pt 36pt; }
        body { font: 9.5pt/13pt Arial, sans-serif; color: #111; margin: 0; }
        h1 { font-size: 21pt; line-height: 24pt; margin: 0 0 6pt; text-align: center; }
        .contact { font-size: 9pt; line-height: 12pt; text-align: center; margin: 0 0 6pt; }
        h2 { font-size: 10.5pt; line-height: 13pt; color: #684600; margin: 10pt 0 4pt; break-after: avoid; }
        h3 { font-size: 9.5pt; line-height: 12pt; margin: 5pt 0 3pt; break-after: avoid; }
        p { margin: 0 0 4pt; }
        ul { margin: 0 0 4pt; padding-left: 12pt; }
        li { margin: 0 0 4pt; }
        .entry { break-inside: avoid; }
        a { color: #111; text-decoration: underline; }
      </style></head><body>
      <h1>${clean(site.name)}</h1>
      <p class="contact">${clean(career.headline)}</p>
      <p class="contact">${link(`mailto:${site.email}`, site.email)} | ${link(site.url, 'levihuff.net')} | ${link(site.social.github, 'github.com/lh1207')} | ${link(site.social.linkedin, 'LinkedIn')}</p>
      <p class="contact">${clean(career.location.base)}</p>
      ${p(career.summary + ' ' + career.seeking)}${p(career.location.preference)}
      <h2>Education and current study</h2>
      <p><strong>${clean(career.degree)}</strong> | ${clean(career.institution)}</p>${p(career.study)}
      <h2>Support skills</h2>
      ${skills[0].items.map((item) => `<p><strong>${clean(item.label)}</strong>: ${clean(item.text)}</p>`).join('')}
      ${p('PowerShell | Hyper-V, AD DS, DNS and DHCP lab configuration | Docker Compose | Git')}
      <h2>Experience</h2>
      ${experience.slice(0, 3).map((entry) => `<div class="entry"><h3>${clean(entry.company + ' | ' + entry.focusAreas)}</h3>${p(entry.description)}${entry.company !== 'Kroger' && entry.highlights?.length ? `<ul>${entry.highlights.map((value) => `<li>${clean(value)}</li>`).join('')}</ul>` : ''}</div>`).join('')}
      ${p('Additional experience: UC Conference & Event Services, event staff (2023-2024); UC RED Housing, desk assistant (2021).')}
      <h2>Selected technical projects</h2>
      <div class="entry"><h3>Windows and Active Directory lab | Personal project</h3>
      <p>PowerShell scripts for Hyper-V setup, with recorded AD, DNS and DHCP configuration checks. ${link('https://github.com/lh1207/ad-pxe-lab', 'github.com/lh1207/ad-pxe-lab')}</p></div>
      <div class="entry"><h3>AeroAssist | Software project contributor</h3>
      <p>Added Docker configuration to an ASP.NET ticketing application. The source includes ticket API operations and SQL Server integration. ${link('https://github.com/lh1207/AeroAssist', 'github.com/lh1207/AeroAssist')}</p></div>
      </body></html>`);
    const output = resolve(__dirname, '../src/files/Levi_Huff_Resume.pdf');
    await page.pdf({ path: output, preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
    console.log(output);
  } finally {
    await browser.close();
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
