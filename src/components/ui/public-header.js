import Link from 'next/link';
import { Brand } from './icon';

export function PublicHeader({ welcome = false }) {
  return <header className="public-masthead">
    <nav aria-label="Main navigation">
      <Link href="/" className="masthead-brand" aria-label="ObairGo home" aria-current={welcome ? undefined : 'page'}><Brand/></Link>
      <Link href="/#how-it-works">How it works</Link>
      <Link href="/dashboard">Workspace</Link>
      <Link className="masthead-start" href={welcome ? '/onboarding/connect' : '/onboarding'}>Get started <span aria-hidden="true">↗</span></Link>
    </nav>
  </header>;
}
