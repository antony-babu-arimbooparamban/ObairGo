import Link from 'next/link';
import { Icon } from './icon';

export function PageHeading({ title, description, children }) { return <header className="page-heading"><div><h1>{title}</h1>{description && <p>{description}</p>}</div><div className="heading-actions">{children}</div></header>; }
export function Card({ id, title, subtitle, children, className = '', action }) { return <section id={id} className={`panel ${className}`}><header className="panel-heading"><div>{title && <h2>{title}</h2>}{subtitle && <p>{subtitle}</p>}</div>{action}</header>{children}</section>; }
export function Notice({ title, children, kind = 'brand', action }) { return <div className={`notice notice-${kind}`}><div><strong>{title}</strong>{children && <p>{children}</p>}</div>{action}</div>; }
export function LinkButton({ href, children, icon, variant = 'secondary', ...props }) { return <Link href={href} className={`button button-${variant}`} {...props}>{icon && <Icon name={icon} themed={false} />}{children}</Link>; }
export function EmptyState({ title, description, children }) { return <section className="empty-state"><h2>{title}</h2><p>{description}</p>{children}</section>; }
export function SourceBadge({ source }) { return <span className={`source-badge source-${source === 'From resume' ? 'resume' : source === 'AI suggestion' ? 'ai' : source === 'Needs you' ? 'missing' : 'user'}`}>{source}</span>; }
