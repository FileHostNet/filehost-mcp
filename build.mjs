// Builds dist/filehost-mcp.mjs: server.mjs with the JavaScript client (../js/filehost.mjs) in place of
// its "// @include filehost.mjs" line, the same file the site serves at /sdk/filehost-mcp.mjs.
import { readFileSync, writeFileSync, mkdirSync, chmodSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dir = path.dirname(fileURLToPath(import.meta.url));
import { existsSync } from 'node:fs';

// In its own repository the client sits next to this file (vendor/filehost.mjs); in the FileHost.net repository it is ../js.
const clientPath = existsSync(path.join(dir, 'vendor', 'filehost.mjs')) ? path.join(dir, 'vendor', 'filehost.mjs') : path.join(dir, '..', 'js', 'filehost.mjs');
const client = readFileSync(clientPath, 'utf8');
const server = readFileSync(path.join(dir, 'server.mjs'), 'utf8').replace(/^\/\/ @include filehost\.mjs\r?\n/m,
    () => '// ---- filehost.mjs (the official JavaScript client) ----\n' + client + '// ---- end of filehost.mjs ----\n');
mkdirSync(path.join(dir, 'dist'), { recursive: true });
const out = path.join(dir, 'dist', 'filehost-mcp.mjs');
writeFileSync(out, server.replace(/\r\n/g, '\n'));
try { chmodSync(out, 0o755); } catch {}
console.log('built', out);
