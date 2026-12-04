import Link from 'next/link';

export default function NotFound() {
  return <main className="standalone-state"><h1>Page not found</h1><p>Return to your workspace to continue.</p><Link className="button button-primary" href="/dashboard">Open Dashboard</Link></main>;
}
