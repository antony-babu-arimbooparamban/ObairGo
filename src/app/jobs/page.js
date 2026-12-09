import { AppShell } from '@/components/app-shell';
import JobsWorkspace from '@/components/jobs/jobs-workspace';

export const metadata={ title:'Jobs · ObairGo' };
export default async function JobsPage({searchParams}) {
  const query=await searchParams;
  return <AppShell><JobsWorkspace initialId={typeof query.job==='string'?query.job:''} initialStage={typeof query.stage==='string'?query.stage:'All'} initialAdd={Boolean(query.add)} initialMethod={['search','link'].includes(query.add)?query.add:'manual'} initialTag={typeof query.tag==='string'?query.tag:''}/></AppShell>;
}
