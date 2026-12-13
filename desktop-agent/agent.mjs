import { spawn } from 'node:child_process';
import { WebSocket } from 'ws';
import { resolve, relative, isAbsolute, dirname } from 'node:path';
import { readdir, stat, readFile, mkdir, writeFile, realpath } from 'node:fs/promises';

const relayUrl = process.env.POCKET_RELAY_URL;
const room = process.env.POCKET_ROOM;
const code = process.env.POCKET_PAIRING_SECRET;
const t3 = process.env.T3_CLI || 't3';
const roots = (process.env.POCKET_ROOTS || process.cwd()).split(';').map(x => x.trim()).filter(Boolean).map(resolve);
if (!relayUrl || !room || !code) throw new Error('Set POCKET_RELAY_URL, POCKET_ROOM, and POCKET_PAIRING_SECRET');
const wsUrl = new URL(relayUrl); if (wsUrl.protocol === 'https:') wsUrl.protocol = 'wss:'; else if (wsUrl.protocol === 'http:') wsUrl.protocol = 'ws:'; wsUrl.pathname = '/relay'; wsUrl.search = new URLSearchParams({ role: 'host', room, code }).toString();
let socket;
function connect() {
  socket = new WebSocket(wsUrl, { maxPayload: 12 * 1024 * 1024 });
  socket.on('open', () => console.log('Connected to Pocket relay'));
  socket.on('message', raw => handle(JSON.parse(raw.toString())).catch(error => send({ type: 'error', error: String(error) })));
  socket.on('close', () => setTimeout(connect, 2000));
  socket.on('error', () => {});
}
function send(data) { if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(data)); }
function runT3(args) {
  return new Promise((resolveRun, reject) => {
    const child = spawn(t3, args, { windowsHide: true, shell: false, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    child.stdout.on('data', d => out += d); child.stderr.on('data', d => err += d);
    child.on('error', reject); child.on('close', exitCode => exitCode === 0 ? resolveRun(out) : reject(new Error(err || `t3 exited ${exitCode}`)));
  });
}
async function safePath(input, allowNew = false) {
  const target = resolve(input || roots[0]);
  const allowed = (root, path) => { const rel = relative(root, path); return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel)); };
  const root = roots.find(candidate => allowed(candidate, target));
  if (!root) throw new Error('Path is outside configured project roots');
  let actual;
  try { actual = await realpath(target); } catch (error) {
    if (!allowNew) throw error;
    const parent = await realpath(dirname(target));
    if (!allowed(root, parent)) throw new Error('Path is outside configured project roots');
    return target;
  }
  if (!allowed(await realpath(root), actual)) throw new Error('Symlink target is outside configured project roots');
  return actual;
}
async function handle(msg) {
  if (!msg?.id) return;
  try {
    let result;
    if (msg.method === 'projects.list') result = roots;
    else if (msg.method === 'threads.list') result = await runT3(['thread', 'list', '--json']);
    else if (msg.method === 'threads.show') result = await runT3(['thread', 'show', msg.params.threadId, '--json']);
    else if (msg.method === 'threads.send') result = await runT3(['thread', 'send', msg.params.threadId, msg.params.text, '--wait', '--json']);
    else if (msg.method === 'threads.new') { const project = roots.includes(resolve(msg.params.project || '')) ? resolve(msg.params.project) : roots[0]; result = await runT3(['thread', 'start', project, msg.params.prompt || msg.params.title, '--title', msg.params.title, '--json']); }
    else if (msg.method === 'files.list') result = (await readdir(await safePath(msg.params.path), { withFileTypes: true })).map(item => ({ name: item.name, path: resolve(msg.params.path || roots[0], item.name), directory: item.isDirectory() }));
    else if (msg.method === 'files.read') {
      const file = await safePath(msg.params.path); const info = await stat(file);
      if (info.size > 8 * 1024 * 1024) throw new Error('File exceeds 8 MB limit');
      result = { name: file.split(/[\\/]/).pop(), data: (await readFile(file)).toString('base64') };
    } else if (msg.method === 'files.write') {
      const file = await safePath(msg.params.path, true); const bytes = Buffer.from(msg.params.data, 'base64');
      if (bytes.length > 8 * 1024 * 1024) throw new Error('File exceeds 8 MB limit');
      await mkdir(dirname(file), { recursive: true }); await writeFile(file, bytes); result = { saved: file, bytes: bytes.length };
    } else throw new Error('Unknown method');
    send({ id: msg.id, result });
  } catch (error) { send({ id: msg.id, error: String(error.message || error) }); }
}
connect();
