'use client';
import Link from 'next/link';
export default function ErrorPage({reset}){return <main id="main-content" className="standalone-state"><h1>Something went wrong</h1><p>Your saved browser data has not been removed. Retry this view or return to the Dashboard.</p><button className="button button-primary" onClick={reset}>Try again</button><Link href="/dashboard">Open Dashboard</Link></main>;}
