import { AppShell } from '@/components/app-shell';
import { OrganisationDetail } from '@/components/organisations/organisations';

export const metadata = { title: 'Organisation · ObairGo' };
export default async function OrganisationPage({ params }) {
  const { id } = await params;
  return <AppShell><OrganisationDetail id={decodeURIComponent(id)}/></AppShell>;
}
