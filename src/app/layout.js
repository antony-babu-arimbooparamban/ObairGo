import './globals.css';
import './pages.css';
import './typography.css';
import { WorkspaceProvider } from '@/components/workspace-provider';

export const metadata = {
  title: 'ObairGo — Your next application starts here',
  description: 'Your personal job workspace. Understand your match and prepare a tailored application with AI you control.',
};

export default function RootLayout({ children }) {
  return <html lang="en"><body><WorkspaceProvider>{children}</WorkspaceProvider></body></html>;
}
