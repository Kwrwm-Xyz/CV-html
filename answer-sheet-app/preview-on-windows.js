// Try the app on Windows before installing it on Android.
// Run:  node preview-on-windows.js   then open http://localhost:5178
// It serves the exact same screens that are packed into the APK (app/src/main/assets/www).
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, 'app', 'src', 'main', 'assets', 'www');
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png' };
const port = Number(process.env.PORT) || 5178;

http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const file = path.join(root, path.normalize(p));
  if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
}).listen(port, '127.0.0.1', () => console.log('Answer Sheet preview: http://localhost:' + port));
