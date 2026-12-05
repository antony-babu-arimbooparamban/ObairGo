// ObairGo's MCP server for Claude Desktop (D74). Claude starts it through the obairgo.mcpb extension, which
// runs this file from the ObairGo folder, so ObairGo updates reach Claude without installing again (D79).
// stdout carries the MCP messages; anything for people goes to stderr, which Claude Desktop keeps in its logs.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectDir = process.env.OBAIRGO_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Fonts for PDF export and .env.local are found from the project folder.
process.chdir(projectDir);

const { readEnvValue } = await import('../src/lib/server/env-file.js');
if (!process.env.MONGODB_URI) {
  const uri = await readEnvValue(path.join(projectDir, '.env.local'), 'MONGODB_URI');
  if (uri) process.env.MONGODB_URI = uri;
}

const { StdioServerTransport } = await import('@modelcontextprotocol/server/stdio');
const { getDb } = await import('../src/lib/server/db.js');
const { createObairgoServer } = await import('../src/lib/server/mcp-server.js');
const { HEARTBEAT_MS, recordMcpSeen, recordMcpStart } = await import('../src/lib/server/mcp-status.js');

const { version } = JSON.parse(await readFile(path.join(projectDir, 'package.json'), 'utf8'));
const server = createObairgoServer({ getDb, version });
const note = message => err => console.error(`[ObairGo] ${message}: ${err?.message || err}`);

server.server.oninitialized = () => {
  getDb().then(db => recordMcpStart(db, { client: server.server.getClientVersion(), version })).catch(note('MongoDB is not reachable'));
};
// While Claude Desktop keeps ObairGo open, the Connectors card shows it as running.
setInterval(() => { getDb().then(db => recordMcpSeen(db)).catch(() => {}); }, HEARTBEAT_MS).unref();

// Claude Desktop closes stdin when it quits or turns the extension off; the MongoDB client would keep the process alive.
const stop = () => process.exit(0);
process.stdin.on('end', stop);
process.stdin.on('close', stop);

await server.connect(new StdioServerTransport());
console.error(`[ObairGo] MCP server ${version} ready (folder: ${projectDir}).`);
