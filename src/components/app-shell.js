'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Brand, Icon } from './ui/icon';
import { Dialog } from './ui/dialog';
import { useWorkspace } from './workspace-provider';

const navigation = [['Dashboard','imgIcon','/dashboard'],['Jobs','imgIcon1','/jobs'],['Organisations','imgIconBuilding','/organisations'],['Applications','imgIcon2','/applications'],['Tags','imgIconTag','/tags'],['Connectors','imgIcon3','/connectors']];

export function AppShell({ children }) {
  const pathname = usePathname();
  const { state, update, ready } = useWorkspace();
  const router = useRouter();
  // A new workspace goes straight to onboarding (D17).
  const needsSetup = ready && !state.onboarded;
  useEffect(() => { if (needsSetup) router.replace('/onboarding'); }, [needsSetup, router]);
  const [menu, setMenu] = useState(false);
  const [appearance, setAppearance] = useState(false);
  const { theme } = state.preferences;
  const initials = state.profile.name.split(/\s+/).filter(Boolean).slice(0,2).map(s=>s[0]).join('').toUpperCase() || 'ME';
  const changeTheme = value => update(s => ({ ...s, preferences: { ...s.preferences, theme: value } }));
  const nav = <nav aria-label="Main navigation"><span className="overline">Workspace</span>{navigation.map(([label,icon,href]) => { const active = pathname.startsWith(href) || (href === '/applications' && pathname.startsWith('/documents')); return <Link key={href} href={href} className={`nav-item ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined} title={label} onClick={() => setMenu(false)}><Icon name={icon} size={18}/><span>{label}</span></Link>; })}</nav>;
  return <div className="app-shell">
    <a href="#main-content" className="skip-link">Skip to content</a>
    <aside className="sidebar" aria-label="Workspace sidebar"><Link href="/" className="brand-link"><Brand/></Link>{nav}<div className="sidebar-footer"><button className="appearance-button" onClick={() => setAppearance(true)} aria-haspopup="dialog" title="Appearance"><Icon name="imgIconSun" size={18}/><span>Appearance</span></button><Link href="/profile" aria-label="Your profile" aria-current={pathname === '/profile' ? 'page' : undefined} title="Your profile" className={`profile-summary ${pathname==='/profile'?'profile-active':''}`}><span className="avatar">{initials}</span><span className="profile-copy"><strong>{state.profile.name || 'Your profile'}</strong>{state.profile.name && <small>Your profile</small>}</span></Link></div></aside>
    <div className="app-body"><header className="mobile-header"><button className="text-button" onClick={() => setMenu(true)} aria-haspopup="dialog">Menu</button><Link href="/"><Brand/></Link><Link href="/profile" className="avatar" aria-label="Your profile">{initials}</Link></header>{needsSetup ? null : children}</div>
    {menu && <Dialog title="Your workspace" className="navigation-dialog" onClose={()=>setMenu(false)}>{nav}<Link className="appearance-button" href="/profile" onClick={()=>setMenu(false)}>Your profile</Link><button type="button" className="appearance-button" onClick={() => { setMenu(false); setAppearance(true); }}>Appearance</button><Link className="appearance-button" href="/" onClick={()=>setMenu(false)}>Home</Link></Dialog>}
    {appearance && <Dialog title="Appearance" className="appearance-dialog" onClose={() => setAppearance(false)}>
      <p className="muted">Choose a theme for your workspace. System follows your device.</p>
      <fieldset className="theme-options"><legend className="sr-only">Workspace theme</legend>
        {['light', 'dark', 'system'].map(value => <label key={value} className={theme === value ? 'selected' : ''}>
          <span className={`theme-swatch swatch-${value}`} aria-hidden="true"><i/><b/><b/></span>
          <span className="swatch-label"><input type="radio" name="theme" value={value} checked={theme === value} onChange={() => changeTheme(value)}/>{value[0].toUpperCase() + value.slice(1)}</span>
        </label>)}
      </fieldset>
      <div className="appearance-footer"><Link href="/appearance" onClick={() => setAppearance(false)}>All appearance settings <span aria-hidden="true">→</span></Link></div>
    </Dialog>}
  </div>;
}
