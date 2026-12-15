const { execFileSync } = require('node:child_process');
const { resolve } = require('node:path');
const career = require('../src/_data/career.json');

const pdf = resolve(__dirname, '../_site/files/Levi_Huff_Resume.pdf');
const normalize = (value) => value.replace(/\s+/g, ' ').trim();

try {
  const text = normalize(execFileSync('pdftotext', [pdf, '-'], { encoding: 'utf8' }));
  const facts = [career.headline, career.summary, career.location.base, career.location.preference,
    career.degree, career.institution, career.study, career.seeking];
  for (const fact of facts) {
    if (!text.includes(normalize(fact))) {
      console.error(`Resume is missing a shared career fact: ${fact}`);
      process.exitCode = 1;
    }
  }
  if (!process.exitCode) console.log('Built resume agrees with shared career facts.');
} catch (error) {
  console.error(`Unable to read the built resume using pdftotext: ${error.message}`);
  process.exitCode = 1;
}
