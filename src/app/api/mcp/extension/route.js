import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { EXTENSION_FILE } from '@/lib/claude-connector';
import { route } from '@/lib/server/http';
import { buildExtension } from '@/lib/server/mcp-extension';

// "Connect ObairGo to Claude" (D79): the Claude Desktop extension for this ObairGo folder.
// Built on each download, so it always points at this folder and at the Node.js running ObairGo.
export const GET = route(async () => {
  const { version } = JSON.parse(await readFile(path.join(process.cwd(), 'package.json'), 'utf8'));
  const file = await buildExtension({ version });
  return new Response(file, {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${EXTENSION_FILE}"`,
      'Cache-Control': 'no-store',
    },
  });
});
