import { AppShell } from '@/components/app-shell';
import DocumentEditor from '@/components/documents/document-editor';
export const metadata={ title:'Document studio · ObairGo' };
export default async function DocumentPage({params,searchParams}){const{id}=await params;const query=await searchParams;return <AppShell><DocumentEditor id={id} initialHistory={query.history==='1'}/></AppShell>;}
