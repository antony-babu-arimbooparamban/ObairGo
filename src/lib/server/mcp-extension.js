// The Claude Desktop extension behind "Connect ObairGo to Claude" (D79): obairgo.mcpb, a ZIP with a manifest,
// the ObairGo icon and a tiny launcher. The launcher runs mcp/server.mjs from this ObairGo folder, so ObairGo
// updates reach Claude without installing the extension again.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import JSZip from 'jszip';
import { claudePrompts, claudeTools, promptText } from '../claude-connector.js';

export const launcher = `// Starts ObairGo's MCP server from the ObairGo folder on this computer.
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = process.env.OBAIRGO_DIR;
if (!dir) {
  console.error('[ObairGo] The ObairGo folder is not set. Download the extension again from ObairGo > Connectors.');
  process.exit(1);
}
await import(pathToFileURL(path.join(dir, 'mcp', 'server.mjs')).href);
`;

// `nodePath` is the Node.js that runs ObairGo, so Claude Desktop starts the server with a Node version ObairGo works with.
export function extensionManifest({ version, nodePath, projectDir, platform }) {
  return {
    manifest_version: '0.3',
    name: 'obairgo',
    display_name: 'ObairGo',
    version,
    description: 'Your ObairGo job workspace in Claude: jobs, keyword match and application files, saved on this computer.',
    long_description: 'Claude reads your saved jobs and profile, analyzes a job with ObairGo’s keyword rules, writes your ATS resume, cover letter and email with ObairGo’s honesty rules, and saves everything in your ObairGo workspace. The ObairGo web app shows the changes at once. Nothing leaves this computer except what Claude itself reads.',
    author: { name: 'ObairGo' },
    icon: 'icon.png',
    server: {
      type: 'node',
      entry_point: 'server/index.mjs',
      mcp_config: { command: nodePath, args: ['${__dirname}/server/index.mjs'], env: { OBAIRGO_DIR: projectDir } },
    },
    tools: claudeTools.map(({ name, description }) => ({ name, description })),
    prompts: claudePrompts.map(({ name, description }) => ({ name, description, arguments: ['job'], text: promptText(name, '${arguments.job}') })),
    keywords: ['jobs', 'resume', 'cover letter', 'ats'],
    license: 'Apache-2.0',
    compatibility: { platforms: [platform], runtimes: { node: '>=20.0.0' } },
  };
}

export async function buildExtension({ version, nodePath = process.execPath, projectDir = process.cwd(), platform = process.platform }) {
  const zip = new JSZip();
  const date = new Date('2026-01-01T00:00:00Z');
  zip.file('manifest.json', `${JSON.stringify(extensionManifest({ version, nodePath, projectDir, platform }), null, 2)}\n`, { date });
  zip.file('server/index.mjs', launcher, { date });
  zip.file('icon.png', await readFile(path.join(projectDir, 'mcp', 'icon.png')), { date });
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', platform: 'UNIX' });
}
