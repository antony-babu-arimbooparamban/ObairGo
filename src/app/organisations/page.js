import { AppShell } from '@/components/app-shell';
import { OrganisationsList } from '@/components/organisations/organisations';

export const metadata = { title: 'Organisations · ObairGo' };
export default function OrganisationsPage() { return <AppShell><OrganisationsList/></AppShell>; }
