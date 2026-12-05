// Runs once when the server starts. Next.js also builds this file for the Edge runtime,
// so Node-only code lives in instrumentation-node.js and is imported only on Node.js.
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { registerNode } = await import('./instrumentation-node.js');
    await registerNode();
  }
}
