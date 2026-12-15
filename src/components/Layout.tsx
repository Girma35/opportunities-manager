import React, { useState } from 'react';
import {
  BarChart3,
  Bell,
  Bot,
  CalendarClock,
  CheckSquare,
  Compass,
  FileText,
  FolderKanban,
  LayoutDashboard,
  Menu,
  Moon,
  Plus,
  Send,
  Settings,
  Sun,
  Trophy,
  X,
} from 'lucide-react';
import type { AppNotification, NavSection } from '../types.ts';

interface LayoutProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenNewOpportunity: () => void;
  notifications: AppNotification[];
  onDismissNotification: (id: string) => void;
  counts: {
    opportunities: number;
    applications: number;
    followUpsDue: number;
    tasksOpen: number;
    competitionsActive: number;
  };
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'discover', label: 'Discover Opportunities', icon: Compass },
  { id: 'opportunities', label: 'All Opportunities', icon: FolderKanban },
  { id: 'applications', label: 'Applications', icon: Send },
  { id: 'followups', label: 'Follow-ups', icon: CalendarClock },
  { id: 'aitraining', label: 'AI Training', icon: Bot },
  { id: 'competitions', label: 'ML Competitions', icon: Trophy },
  { id: 'tasks', label: 'Daily Tasks', icon: CheckSquare },
  { id: 'notes', label: 'Notes and Research', icon: FileText },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Layout: React.FC<LayoutProps> = ({
  activeSection,
  onSelectSection,
  theme,
  onToggleTheme,
  onOpenNewOpportunity,
  notifications,
  onDismissNotification,
  counts,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const currentNav = NAV_ITEMS.find((n) => n.id === activeSection) ?? NAV_ITEMS[0];

  const getCountForNav = (id: NavSection): number | null => {
    if (id === 'opportunities' && counts.opportunities > 0) return counts.opportunities;
    if (id === 'applications' && counts.applications > 0) return counts.applications;
    if (id === 'followups' && counts.followUpsDue > 0) return counts.followUpsDue;
    if (id === 'tasks' && counts.tasksOpen > 0) return counts.tasksOpen;
    if (id === 'competitions' && counts.competitionsActive > 0) return counts.competitionsActive;
    return null;
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <span className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
          Opportunity OS
        </span>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
          aria-label="Close navigation menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          const badgeCount = getCountForNav(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectSection(item.id);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                active
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {badgeCount !== null && (
                <span
                  className={`font-mono text-xs tabular-nums shrink-0 ${
                    active ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-1">
        <div className="font-medium text-slate-700 dark:text-slate-300">1.75-Year Execution Track</div>
        <div>AI Training · ML Competitions · Jobs</div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[80vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-10">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline">Workspace</span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <h1 className="font-display font-semibold text-slate-900 dark:text-slate-100 truncate">
                {currentNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Notifications Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative p-2 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                aria-label={`Reminders (${notifications.length})`}
              >
                <Bell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="ml-1 font-mono text-xs font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                    {notifications.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setNotifOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 max-h-[70vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-lg z-40">
                    <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Reminders & Deadlines
                      </span>
                      <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {notifications.length} active
                      </span>
                    </div>
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                        No due follow-ups, approaching deadlines, or overdue tasks.
                      </div>
                    ) : (
                      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                        {notifications.map((n) => (
                          <li key={n.id} className="p-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectSection(n.targetSection);
                                  setNotifOpen(false);
                                }}
                                className="text-left flex-1 min-w-0"
                              >
                                <div className="flex items-center gap-2 text-xs font-medium">
                                  <span
                                    className={
                                      n.severity === 'critical'
                                        ? 'text-red-600 dark:text-red-400'
                                        : n.severity === 'warning'
                                          ? 'text-amber-700 dark:text-amber-400'
                                          : 'text-blue-600 dark:text-blue-400'
                                    }
                                  >
                                    {n.severity === 'critical' ? 'Urgent' : n.severity === 'warning' ? 'Due' : 'Notice'}
                                  </span>
                                  <span className="text-slate-300 dark:text-slate-700">·</span>
                                  <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">{n.date}</span>
                                </div>
                                <div className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                                  {n.title}
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{n.detail}</div>
                              </button>
                              <button
                                type="button"
                                onClick={() => onDismissNotification(n.id)}
                                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
                                title="Dismiss reminder"
                                aria-label="Dismiss reminder"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={onToggleTheme}
              className="p-2 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Primary CTA */}
            <button
              type="button"
              onClick={onOpenNewOpportunity}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
            >
              <Plus className="w-4 h-4" />
              <span>Add Opportunity</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
