import { AppShell } from '@/components/app-shell';
import TagsPage from '@/components/tags/tags-page';

export const metadata = { title: 'Tags · ObairGo' };
export default async function Tags({ searchParams }) {
  const query = await searchParams;
  return <AppShell><TagsPage initialGroup={typeof query.group === 'string' ? query.group : ''} initialTag={typeof query.tag === 'string' ? query.tag : ''}/></AppShell>;
}
