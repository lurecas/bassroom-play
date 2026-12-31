const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};
const routes = new Set([
  'index.html',
  'app.js',
  'audio.js',
  'music.js',
  'profile.js',
  'practice.js',
  'style.css',
  ...fs.readdirSync(path.join(__dirname, 'assets')).map((s) => 'assets/' + s),
]);
function serve(req, res) {
  const name = req.url.split('?')[0].slice(1) || 'index.html';
  if (!['GET', 'HEAD'].includes(req.method) || !routes.has(name)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  fs.readFile(path.join(__dirname, name), (err, buf) => {
    if (err) {
      res.writeHead(500);
      res.end();
      return;
    }
    res.writeHead(200, {
      'Content-Type': types[path.extname(name)],
      'Cache-Control': 'no-cache',
      'Permissions-Policy': 'microphone=(self), camera=()',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy':
        "default-src 'self'; connect-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
    });
    res.end(buf);
  });
}

function createServer() {
  return http.createServer(serve);
}
module.exports = { createServer };

// Importing the server for tests must never start the user's practice session.
if (require.main === module) {
  const server = createServer();
  const port = Number(process.env.PORT || 4531),
    host = '127.0.0.1';
  const url = 'http://' + host + ':' + port + '/';
  const launch = () => {
    if (process.argv.includes('--open') && process.platform === 'darwin') spawn('/usr/bin/open', [url]);
  };
  server.on('error', (e) => {
    if (e.code !== 'EADDRINUSE') throw e;
    const trouble = () => {
      console.error('Port ' + port + ' is occupied. Run PORT=4532 node server.cjs for another address.');
      process.exitCode = 1;
    };
    http
      .get(url, (r) => {
        let body = '';
        r.on('data', (d) => (body += d));
        r.on('end', () => {
          if (!body.includes('<title>Bassroom · Practice</title>')) return trouble();
          console.log(url);
          launch();
        });
      })
      .on('error', trouble);
  });
  server.listen(port, host, () => {
    console.log(
      'Bassroom is ready at ' + url + '\nKeep this window open while you play. Press Control-C to stop.',
    );
    launch();
  });
}
