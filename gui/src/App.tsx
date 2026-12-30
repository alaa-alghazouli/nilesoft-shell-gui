import {
  CheckCircle2,
  Code2,
  Filter,
  Home,
  Image as ImageIcon,
  ListTree,
  Palette,
  Redo2,
  Save,
  Settings,
  Undo2,
  X,
} from 'lucide-react';
import { StudioProvider, useStudio } from './state/store';
import { DashboardPage } from './pages/DashboardPage';
import { MenusPage } from './pages/MenusPage';
import { CleanupPage } from './pages/CleanupPage';
import { ThemePage } from './pages/ThemePage';
import { IconsPage } from './pages/IconsPage';
import { SettingsPage } from './pages/SettingsPage';
import { DeveloperPage } from './pages/DeveloperPage';
import { OnboardingWizard } from './components/OnboardingWizard';
import type { PageId } from './types/schema';

function StudioShell() {
  const {
    ready,
    config,
    activePage,
    setActivePage,
    canUndo,
    canRedo,
    undo,
    redo,
    dirty,
    applying,
    applyNow,
    toasts,
    dismissToast,
  } = useStudio();

  if (!ready) {
    return (
      <div className="flex h-full items-center justify-center text-sm" style={{ color: 'var(--text-muted)' }}>
        Loading Nilesoft Shell Studio…
      </div>
    );
  }

  const navItems: Array<{ id: PageId; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: 'Home', icon: <Home size={17} aria-hidden="true" /> },
    { id: 'menus', label: 'Menus', icon: <ListTree size={17} aria-hidden="true" /> },
    { id: 'cleanup', label: 'Clean Up', icon: <Filter size={17} aria-hidden="true" /> },
    { id: 'theme', label: 'Appearance', icon: <Palette size={17} aria-hidden="true" /> },
    { id: 'icons', label: 'Icons', icon: <ImageIcon size={17} aria-hidden="true" /> },
    { id: 'settings', label: 'Settings', icon: <Settings size={17} aria-hidden="true" /> },
    ...(config.developerMode
      ? [{ id: 'developer' as const, label: 'Developer', icon: <Code2 size={17} aria-hidden="true" /> }]
      : []),
  ];

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage />;
      case 'menus':
        return <MenusPage />;
      case 'cleanup':
        return <CleanupPage />;
      case 'theme':
        return <ThemePage />;
      case 'icons':
        return <IconsPage />;
      case 'settings':
        return <SettingsPage />;
      case 'developer':
        return config.developerMode ? <DeveloperPage /> : <DashboardPage />;
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col md:flex-row">
      {/* Sidebar */}
      <aside
        className="flex shrink-0 flex-col border-b md:w-56 md:border-r md:border-b-0"
        style={{ background: 'var(--surface-panel)', borderColor: 'var(--border-color)' }}
      >
        <div className="flex items-center gap-2.5 px-4 py-4">
          <img src="/favicon.png" alt="" width={26} height={26} className="rounded" aria-hidden="true" />
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">Shell Studio</div>
            <div className="truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {config.activeProfile}
            </div>
          </div>
        </div>

        <nav aria-label="Primary" className="flex flex-1 gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:overflow-visible">
          {navItems.map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setActivePage(item.id)}
                className="flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors"
                style={{
                  background: active ? 'var(--accent-soft)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--text-primary)',
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="hidden border-t p-3 text-[11px] md:block" style={{ borderColor: 'var(--border-color)', color: 'var(--text-muted)' }}>
          {config.developerMode ? 'Developer Mode' : 'Simple Mode'}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Top Action Bar */}
        <header
          className="flex shrink-0 items-center justify-between gap-3 border-b px-5 py-2.5"
          style={{ background: 'var(--surface-panel)', borderColor: 'var(--border-color)' }}
        >
          <div className="flex items-center gap-2 text-xs">
            {dirty ? (
              <span style={{ color: 'var(--status-warn)' }}>● Unsaved changes</span>
            ) : (
              <span className="inline-flex items-center gap-1" style={{ color: 'var(--status-ok)' }}>
                <CheckCircle2 size={13} aria-hidden="true" /> Saved
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button type="button" className="studio-btn p-1.5" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo (Ctrl+Z)">
              <Undo2 size={15} />
            </button>
            <button type="button" className="studio-btn p-1.5" onClick={redo} disabled={!canRedo} aria-label="Redo" title="Redo (Ctrl+Shift+Z)">
              <Redo2 size={15} />
            </button>
            <button
              type="button"
              className="studio-btn studio-btn-primary text-xs"
              disabled={applying}
              onClick={() => void applyNow()}
            >
              <Save size={14} />
              <span>{applying ? 'Saving…' : 'Save & Apply'}</span>
            </button>
          </div>
        </header>

        <main className="scroller min-h-0 flex-1 overflow-y-auto p-5 md:p-6">
          {renderPage()}
        </main>
      </div>

      {/* Live Region Toasts */}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="studio-card pointer-events-auto flex items-start justify-between gap-2 p-3 text-xs shadow-xl"
            style={{
              borderColor:
                t.tone === 'error'
                  ? 'var(--status-err)'
                  : t.tone === 'warning'
                  ? 'var(--status-warn)'
                  : t.tone === 'success'
                  ? 'var(--status-ok)'
                  : 'var(--accent)',
            }}
          >
            <span>{t.message}</span>
            <button type="button" aria-label="Dismiss notification" className="opacity-60 hover:opacity-100" onClick={() => dismissToast(t.id)}>
              <X size={13} />
            </button>
          </div>
        ))}
      </div>

      <OnboardingWizard />
    </div>
  );
}

export function App() {
  return (
    <StudioProvider>
      <StudioShell />
    </StudioProvider>
  );
}

export default App;
