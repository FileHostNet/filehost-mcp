#!/usr/bin/env node
/**
 * FileHost.net MCP server: lets AI agents and assistants that support the Model Context Protocol
 * upload, import and manage your files with your API key.
 *
 * One file, no dependencies, Node.js 18+. Download it and add it to your MCP client's settings:
 *
 *   curl -O https://filehost.net/sdk/filehost-mcp.mjs
 *
 *   {
 *     "mcpServers": {
 *       "filehost": {
 *         "command": "node",
 *         "args": ["/full/path/to/filehost-mcp.mjs"],
 *         "env": { "FILEHOST_API_KEY": "YOUR_API_KEY" }
 *       }
 *     }
 *   }
 *
 * Create a read-only key in Settings > API if the agent should only look, not change anything.
 *
 * upload_file sends videos only, and never hidden files or keys. To allow other files, or to keep uploads to
 * some folders, list the folders in FILEHOST_UPLOAD_DIRS (separated by ":", on Windows by ";").
 * Reference: https://filehost.net/api-docs (Markdown: /api-docs.md, OpenAPI: /openapi.json)
 * License: MIT
 */

// @include filehost.mjs

const SERVER_NAME = 'filehost';
const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

const str = (description) => ({ type: 'string', description });
const int = (description) => ({ type: 'integer', description });
const codesArg = { description: 'File code, or several codes', anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }] };
const folderArg = str('Folder ID (as returned by folder tools; "0" = top level)');
const READ = { readOnlyHint: true, openWorldHint: true };
const WRITE = { readOnlyHint: false, destructiveHint: false, openWorldHint: true };
const DELETE = { readOnlyHint: false, destructiveHint: true, openWorldHint: true };

const VIDEO_FILE = /\.(3gp|asf|avi|divx|flv|m2ts|m2v|m4v|mkv|mov|mp4|mpeg|mpg|mts|mxf|ogg|ogv|qt|rm|rmvb|ts|vob|webm|wmv|xvid)$/i;
const SECRET_FILE = /(^|[\\/])(id_(rsa|dsa|ecdsa|ed25519)[^\\/]*|[^\\/]*\.(pem|key|ppk|p12|pfx|jks|keystore|kdbx?|env|ovpn|gpg|asc))$/i;

/** .ts and .mts are also TypeScript: a video of that kind starts with 0x47, or has it after a 4-byte time code. */
async function looksLikeVideo(path) {
    if (!/\.m?ts$/i.test(path)) return true;
    const { open } = await import('node:fs/promises');
    const file = await open(path);
    try {
        const { buffer } = await file.read(Buffer.alloc(5), 0, 5, 0);
        return buffer[0] === 0x47 || buffer[4] === 0x47;
    } finally {
        await file.close();
    }
}

/**
 * The real path of a file the agent may upload. Uploads get a public link, and an agent can be talked into
 * things by what it reads, so hidden files and keys never leave the computer, and files that are not videos
 * only from the folders the owner lists in FILEHOST_UPLOAD_DIRS.
 */
async function uploadPath(input) {
    const [{ realpath, stat }, { delimiter, isAbsolute, relative, resolve, sep }] = await Promise.all([import('node:fs/promises'), import('node:path')]);
    const dirs = [];
    for (const dir of (process.env.FILEHOST_UPLOAD_DIRS || '').split(delimiter).map((d) => d.trim()).filter(Boolean)) {
        const real = await realpath(resolve(dir)).catch(() => null);
        if (real) dirs.push(real);
    }
    // Links are followed first: what counts is the file behind them.
    const path = await realpath(resolve(String(input || ''))).catch(() => null);
    if (!path || !(await stat(path)).isFile()) throw new Error('File not found: ' + input);
    const inside = dirs.map((dir) => relative(dir, path)).find((rel) => rel && rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel));
    if (process.env.FILEHOST_UPLOAD_DIRS && inside === undefined) {
        throw new Error('Not uploaded: the file is outside the folders allowed in FILEHOST_UPLOAD_DIRS.');
    }
    if ((inside ?? path).split(sep).some((part) => part.length > 1 && part.startsWith('.')) || SECRET_FILE.test(path)) {
        throw new Error('Not uploaded: hidden files and keys are never uploaded.');
    }
    if (inside === undefined && !(VIDEO_FILE.test(path) && await looksLikeVideo(path))) {
        throw new Error('Not uploaded: only videos are, unless the owner lists the folder of the file in FILEHOST_UPLOAD_DIRS.');
    }
    return path;
}

/** name => [description, input properties, required, annotations, handler(client, args)] */
const TOOLS = {
    account_info: ['Account details: email, balance, storage used and left, upload level and premium expiry.', {}, [], READ,
        (fh) => fh.accountInfo()],
    account_stats: ['Daily views and earnings, for the last N days (default 7, max 120) or a date range.',
        { last: int('Number of days'), from_date: str('YYYY-MM-DD'), to_date: str('YYYY-MM-DD') }, [], READ,
        (fh, a) => fh.accountStats({ last: a.last, fromDate: a.from_date, toDate: a.to_date })],
    upload_file: ['Upload a video from this computer. Anyone with the link can open it, so ask the user before calling this. Other kinds of files only work from folders the user allowed (FILEHOST_UPLOAD_DIRS). Large files are sent in resumable parts. Returns the file info with file_code, watch and embed links.',
        { path: str('Absolute path of the local file'), title: str('Title (default: the file name)'), folder_id: folderArg }, ['path'], WRITE,
        async (fh, a) => fh.upload(await uploadPath(a.path), { title: a.title, folderId: a.folder_id })],
    remote_upload: ['Import a file from a public http(s) URL (direct links and supported video sites). Returns a transfer code; check it with remote_upload_status.',
        { url: str('Public http or https address'), title: str('Title of the new file'), folder_id: folderArg }, ['url'], WRITE,
        (fh, a) => fh.remoteUpload(a.url, { folderId: a.folder_id, title: a.title })],
    remote_upload_status: ['State of a remote upload by its transfer code (ru...).', { code: str('Transfer code') }, ['code'], READ,
        (fh, a) => fh.remoteStatus(a.code)],
    remote_upload_list: ['Remote uploads that are queued, running or failed.', {}, [], READ,
        (fh) => fh.remoteList()],
    clone_file: ['Copy your own file, or another user\'s public file when its owner allows copies, into your account.',
        { file_code: str('File code to copy'), folder_id: folderArg }, ['file_code'], WRITE,
        (fh, a) => fh.clone(a.file_code, { folderId: a.folder_id })],
    list_files: ['List files, newest first, page by page.',
        { page: int('Page (default 1)'), per_page: int('Files per page (default 50, max 200)'), folder_id: folderArg,
            created: str('Only files uploaded after this UTC time (YYYY-MM-DD HH:MM:SS or YYYY-MM-DD), or within the last N minutes') }, [], READ,
        (fh, a) => fh.fileList({ page: a.page, perPage: a.per_page, folderId: a.folder_id, created: a.created })],
    search_files: ['Search your videos by title.',
        { search_term: str('Words to look for'), page: int('Page'), per_page: int('Results per page (max 200)'), folder_id: folderArg }, ['search_term'], READ,
        (fh, a) => fh.search(a.search_term, { page: a.page, perPage: a.per_page, folderId: a.folder_id })],
    file_info: ['Details of files: title, size, length, views, processing state, watch and embed links.', { file_codes: codesArg }, ['file_codes'], READ,
        (fh, a) => fh.fileInfo(a.file_codes)],
    file_status: ['Whether files exist and are active.', { file_codes: codesArg }, ['file_codes'], READ,
        (fh, a) => fh.fileCheck(a.file_codes)],
    rename_file: ['Change the title of a file.', { file_code: str('File code'), title: str('New title') }, ['file_code', 'title'], WRITE,
        (fh, a) => fh.fileRename(a.file_code, a.title)],
    move_file: ['Move a file into a folder ("0" = top level).', { file_code: str('File code'), folder_id: folderArg }, ['file_code', 'folder_id'], WRITE,
        (fh, a) => fh.fileMove(a.file_code, a.folder_id)],
    delete_files: ['Delete files for good. Ask the user before calling this.', { file_codes: codesArg }, ['file_codes'], DELETE,
        (fh, a) => fh.fileDelete(a.file_codes)],
    list_folders: ['List the folders and files inside a folder (default: top level).',
        { folder_id: folderArg, only_folders: { type: 'boolean', description: 'Only list folders' } }, [], READ,
        (fh, a) => fh.folderList({ folderId: a.folder_id, onlyFolders: a.only_folders })],
    create_folder: ['Create a folder.', { name: str('Folder name'), parent_id: str('Parent folder ID ("0" = top level)') }, ['name'], WRITE,
        (fh, a) => fh.folderCreate(a.name, { parentId: a.parent_id })],
    rename_folder: ['Rename a folder.', { folder_id: folderArg, name: str('New name') }, ['folder_id', 'name'], WRITE,
        (fh, a) => fh.folderRename(a.folder_id, a.name)],
    delete_folder: ['Delete an empty folder. Ask the user before calling this.', { folder_id: folderArg }, ['folder_id'], DELETE,
        (fh, a) => fh.folderDelete(a.folder_id)],
    embed_url: ['Build the embed player address of a video, optionally with a remote poster image and subtitles.',
        { file_code: str('File code'), poster: str('Poster image URL'),
            subtitles: { type: 'array', description: 'Subtitle files', items: { type: 'object', properties: { url: str('.vtt or .srt URL'), label: str('Language or label') }, required: ['url', 'label'] } } },
        ['file_code'], { readOnlyHint: true, openWorldHint: false },
        async (fh, a) => fh.embedUrl(a.file_code, { poster: a.poster, subtitles: a.subtitles || [] })],
};

function toolList() {
    return Object.entries(TOOLS).map(([name, [description, properties, required, annotations]]) => ({
        name,
        description,
        inputSchema: { type: 'object', properties, required, additionalProperties: false },
        annotations: { title: name.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()), ...annotations },
    }));
}

let client = null;
function getClient() {
    if (!client) client = new FileHost(process.env.FILEHOST_API_KEY, { baseUrl: process.env.FILEHOST_BASE_URL });
    return client;
}

async function callTool(name, args) {
    const tool = TOOLS[name];
    if (!tool) return { content: [{ type: 'text', text: 'Unknown tool: ' + name }], isError: true };
    try {
        const result = await tool[4](getClient(), args || {});
        const text = typeof result === 'string' ? result : JSON.stringify(result, null, 2);
        return { content: [{ type: 'text', text: text ?? 'OK' }] };
    } catch (err) {
        const status = err && err.status ? ' (HTTP ' + err.status + ')' : '';
        return { content: [{ type: 'text', text: (err && err.message ? err.message : String(err)) + status }], isError: true };
    }
}

function reply(id, result) {
    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\n');
}

function fail(id, code, message) {
    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, error: { code, message } }) + '\n');
}

async function handle(msg) {
    const { id, method, params } = msg;
    const isRequest = id !== undefined && id !== null;
    switch (method) {
        case 'initialize': {
            const asked = params && params.protocolVersion;
            reply(id, {
                protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
                capabilities: { tools: { listChanged: false } },
                serverInfo: { name: SERVER_NAME, title: 'FileHost.net', version: VERSION },
                instructions: 'Tools for a FileHost.net video and file hosting account. Upload local files or import public URLs, then share the watch link (download_url) or embed link (protected_embed). Videos need a few minutes of processing before canplay is "1". Ask the user before deleting anything.',
            });
            return;
        }
        case 'ping':
            if (isRequest) reply(id, {});
            return;
        case 'tools/list':
            reply(id, { tools: toolList() });
            return;
        case 'tools/call':
            reply(id, await callTool(params && params.name, params && params.arguments));
            return;
        case 'resources/list':
            reply(id, { resources: [] });
            return;
        case 'prompts/list':
            reply(id, { prompts: [] });
            return;
        default:
            if (isRequest) fail(id, -32601, 'Method not found: ' + method);
    }
}

let buffer = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
    buffer += chunk;
    let nl;
    while ((nl = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (!line) continue;
        let msg;
        try {
            msg = JSON.parse(line);
        } catch {
            fail(null, -32700, 'Parse error');
            continue;
        }
        for (const m of Array.isArray(msg) ? msg : [msg]) {
            if (m === null || typeof m !== 'object') {
                fail(null, -32600, 'Invalid Request');
                continue;
            }
            handle(m).catch((err) => m.id !== undefined && fail(m.id, -32603, String(err && err.message ? err.message : err)));
        }
    }
});
process.stdin.on('end', () => process.exit(0));
