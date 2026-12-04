'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Brand, Button } from './ui/icon';
import { Card } from './ui/page-parts';

// D35: shown instead of the workspace while MongoDB is not reachable.
export function DatabaseSetup({ status, onRetry }) {
  const [checking, setChecking] = useState(false);
  const unavailable = status.db === 'unavailable';
  async function retry() { setChecking(true); try { await onRetry(); } finally { setChecking(false); } }
  return <main id="main-content" className="setup-page database-setup">
    <header className="setup-header"><Link href="/"><Brand/></Link><Link href="/#install">Setup guide</Link></header>
    <section className="database-setup-content">
      <span className="overline">Local database</span>
      <h1>{unavailable ? 'Start MongoDB to open your workspace' : 'Your workspace could not open'}</h1>
      <p className="muted">{unavailable ? 'ObairGo saves your profile, jobs and documents in MongoDB on this computer. It is not running or not reachable right now.' : status.message}</p>
      {unavailable && <Card title="Start MongoDB">
        <dl className="database-commands">
          <div><dt>macOS (Homebrew)</dt><dd><code>brew services start mongodb-community</code></dd></div>
          <div><dt>Linux</dt><dd><code>sudo systemctl start mongod</code></dd></div>
          <div><dt>Windows</dt><dd>Open Services and start <b>MongoDB Server</b>.</dd></div>
        </dl>
        <p className="caption muted">Not installed yet? Follow the MongoDB steps in the README. ObairGo uses the database in MONGODB_URI, or mongodb://127.0.0.1:27017/obairgo when it is not set.</p>
      </Card>}
      <Button variant="primary" onClick={retry} disabled={checking}>{checking ? 'Checking…' : 'Try again'}</Button>
    </section>
  </main>;
}
