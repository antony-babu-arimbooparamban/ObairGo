import '@fontsource/poppins/300.css';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import './globals.css';
import './pages.css';
import './typography.css';
import './public-pages.css';
import '@/components/skote-workspace.css';
import './skote-public.css';
import { WorkspaceProvider } from '@/components/workspace-provider';

export const metadata = {
  title: 'ObairGo — Your next application starts here',
  description: 'Your personal job workspace. Understand your match and prepare a tailored application with AI you control.',
};

export default function RootLayout({ children }) {
  // Browser extensions (e.g. Google Analytics Opt-out) add attributes to <html> before React loads; ignore those on this one tag only.
  return <html lang="en" suppressHydrationWarning><body><WorkspaceProvider>{children}</WorkspaceProvider></body></html>;
}
