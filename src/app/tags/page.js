import { AppShell } from '@/components/app-shell';
import TagsPage from '@/components/tags/tags-page';

export const metadata = { title: 'Tags · ObairGo' };
export default function Tags() { return <AppShell><TagsPage/></AppShell>; }
