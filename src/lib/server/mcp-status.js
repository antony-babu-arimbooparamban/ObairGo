// The Claude connector's status for the Connectors card (D79). The MCP server writes it; the web app reads it.
// One record in `settings`: _id 'mcp'.

const STATUS = 'mcp';
export const HEARTBEAT_MS = 60_000;
const RUNNING_MS = HEARTBEAT_MS * 2.5;
const clip = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '');

export async function recordMcpStart(db, { client, version = '', now = new Date() } = {}) {
  await db.collection('settings').updateOne({ _id: STATUS }, {
    $set: { client: { name: clip(client?.name, 100), version: clip(client?.version, 40) }, version: clip(version, 40), startedAt: now, seenAt: now },
    // $min also fills it in when a heartbeat or a tool call wrote the record first.
    $min: { firstConnectedAt: now },
  }, { upsert: true });
}

export async function recordMcpSeen(db, now = new Date()) {
  await db.collection('settings').updateOne({ _id: STATUS }, { $set: { seenAt: now } }, { upsert: true });
}

export async function recordMcpUse(db, tool, now = new Date()) {
  await db.collection('settings').updateOne({ _id: STATUS }, { $set: { lastUsedAt: now, lastTool: clip(tool, 60), seenAt: now } }, { upsert: true });
}

// `running` means Claude Desktop has ObairGo open now (a heartbeat within the last 2.5 minutes).
export async function readMcpStatus(db, now = new Date()) {
  const record = await db.collection('settings').findOne({ _id: STATUS });
  if (!record?.firstConnectedAt) return { connected: false, running: false };
  const seen = record.seenAt ? new Date(record.seenAt) : null;
  return {
    connected: true,
    running: Boolean(seen && now - seen < RUNNING_MS),
    client: record.client || null,
    firstConnectedAt: record.firstConnectedAt, startedAt: record.startedAt || null, seenAt: record.seenAt || null,
    lastUsedAt: record.lastUsedAt || null, lastTool: record.lastTool || '',
  };
}
