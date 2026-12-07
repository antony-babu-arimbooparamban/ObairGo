import './profile.css';
import { AppShell } from '@/components/app-shell';
import ProfileForm from '@/components/profile/profile-form';
export const metadata={ title:'Your profile · ObairGo' };
export default function ProfilePage(){return <AppShell><ProfileForm/></AppShell>;}
