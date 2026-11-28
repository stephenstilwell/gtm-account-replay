import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const files = {
  'index.html': 'text/html',
  'styles.css': 'text/css',
  'app.mjs': 'text/javascript',
  'model.mjs': 'text/javascript',
  'demo.mjs': 'text/javascript',
};

const port = Number(process.env.REPLAY_PORT || 4175);
createServer(async (request, response) => {
  const pathname = request.url.split('?')[0].replace(/^\/(?:account-replay\/)?/, '');
  const file = pathname || 'index.html';
  if (!['GET', 'HEAD'].includes(request.method) || !Object.hasOwn(files, file)) {
    response.writeHead(404).end();
    return;
  }
  try {
    const content = await readFile(new URL(`./docs/${file}`, import.meta.url));
    response.writeHead(200, { 'Content-Type': `${files[file]}; charset=utf-8` });
    response.end(request.method === 'HEAD' ? undefined : content);
  } catch {
    response.writeHead(500).end();
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Account Replay is available at http://127.0.0.1:${port}/account-replay/`);
});
