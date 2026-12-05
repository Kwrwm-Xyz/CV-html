// Builds public/Kwrwmsat-Basumatary-CV.pdf from public/cv.html using headless Chrome or Edge.
// Usage: npm run build:cv
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const candidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);

const browser = candidates.find((p) => fs.existsSync(p));
if (!browser) {
  console.error('Chrome or Edge not found. Set CHROME_PATH to your browser executable.');
  process.exit(1);
}

const source = path.join(__dirname, '..', 'public', 'cv.html');
const output = path.join(__dirname, '..', 'public', 'Kwrwmsat-Basumatary-CV.pdf');

execFileSync(browser, [
  '--headless=new',
  '--disable-gpu',
  '--no-pdf-header-footer',
  '--virtual-time-budget=8000', // give web fonts and images time to load
  `--print-to-pdf=${output}`,
  pathToFileURL(source).href,
], { stdio: 'inherit' });

console.log(`CV PDF written to ${path.relative(process.cwd(), output)}`);
