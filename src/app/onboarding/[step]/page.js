import { notFound } from 'next/navigation';
import Onboarding from '@/components/onboarding/onboarding';
export const metadata={ title:'Set up your workspace · ObairGo' };
export default async function SetupPage({params}){const{step}=await params;if(!['connect','upload','review'].includes(step))notFound();return <Onboarding step={step}/>;}
