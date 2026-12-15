import { useEffect, useMemo, useState } from 'react';
import { Layout } from './components/Layout.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { DiscoverView } from './components/DiscoverView.tsx';
import { OpportunitiesView } from './components/OpportunitiesView.tsx';
import { ApplicationsView } from './components/ApplicationsView.tsx';
import { FollowUpsView } from './components/FollowUpsView.tsx';
import { AiTrainingView } from './components/AiTrainingView.tsx';
import { CompetitionsView } from './components/CompetitionsView.tsx';
import { TasksView } from './components/TasksView.tsx';
import { NotesView } from './components/NotesView.tsx';
import { AnalyticsView } from './components/AnalyticsView.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { OpportunityModal } from './components/OpportunityModal.tsx';
import { api } from './lib/api.ts';
import { computeNotifications } from './lib/recommendations.ts';
import { buildDraftFromApplication, suggestFollowUpDate } from './lib/followUpHelper.ts';
import { todayStr } from './lib/dateUtils.ts';
import type {
  AiTrainingPlatform,
  Application,
  ApplicationInteraction,
  DailyTask,
  FollowUp,
  MlCompetition,
  NavSection,
  NoteItem,
  Opportunity,
  WorkspaceData,
  WorkspaceSettings,
} from './types.ts';

export default function App() {
  const [data, setData] = useState<WorkspaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');

  // Opportunity Modal & Selection states
  const [oppModalState, setOppModalState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    initial?: Partial<Opportunity>;
    editId?: string;
  }>({ open: false, mode: 'create' });

  const [selectedOpportunity, setSelectedOpportunity] = useState<Opportunity | null>(null);
  const [prefillAppOpp, setPrefillAppOpp] = useState<Opportunity | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    api
      .getWorkspace()
      .then((ws) => {
        setData(ws);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load workspace.');
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const theme = data?.settings.theme ?? 'light';
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [data?.settings.theme]);

  const notifications = useMemo(() => (data ? computeNotifications(data) : []), [data]);

  const counts = useMemo(() => {
    if (!data) {
      return { opportunities: 0, applications: 0, followUpsDue: 0, tasksOpen: 0, competitionsActive: 0 };
    }
    const today = todayStr();
    return {
      opportunities: data.opportunities.length,
      applications: data.applications.length,
      followUpsDue: data.followUps.filter(
        (f) => (f.status === 'Pending' || f.status === 'Rescheduled') && f.dueDate <= today,
      ).length,
      tasksOpen: data.tasks.filter((t) => t.status !== 'Completed').length,
      competitionsActive: data.competitions.filter(
        (c) => !['Completed', 'Won', 'Abandoned'].includes(c.status),
      ).length,
    };
  }, [data]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-6 flex items-center justify-center">
        <div className="w-full max-w-4xl space-y-4">
          <div className="h-8 w-48 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
          <div className="grid grid-cols-5 gap-4">
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="h-24 bg-slate-200 dark:bg-slate-800 rounded-lg animate-pulse" />
            ))}
          </div>
          <div className="h-64 bg-slate-200 dark:bg-slate-800 rounded-lg animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-md bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900 rounded-lg p-6 space-y-3 text-sm">
          <div className="font-semibold text-red-600 dark:text-red-400">Workspace Failed to Load</div>
          <p className="text-slate-600 dark:text-slate-300">{error || 'Unable to connect to local API.'}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded bg-blue-600 text-white text-xs font-semibold"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // Mutation handlers
  const handleToggleTheme = async () => {
    const nextTheme = data.settings.theme === 'dark' ? 'light' : 'dark';
    setData({ ...data, settings: { ...data.settings, theme: nextTheme } });
    await api.updateSettings({ theme: nextTheme });
  };

  const handleDismissNotification = async (id: string) => {
    const updatedIds = [...(data.settings.dismissedNotificationIds || []), id];
    const res = await api.updateSettings({ dismissedNotificationIds: updatedIds });
    setData({ ...data, settings: res.settings });
  };

  const handleCreateOpportunity = async (payload: Partial<Opportunity> & { allowDuplicate?: boolean }) => {
    const res = await api.createOpportunity(payload);
    setData({
      ...data,
      opportunities: [res.opportunity, ...data.opportunities],
      dailyLogs: res.dailyLogs,
    });
    showToast(`Saved "${res.opportunity.title}"`);
  };

  const handleUpdateOpportunity = async (id: string, patch: Partial<Opportunity> & { activityNote?: string }) => {
    const res = await api.updateOpportunity(id, patch);
    setData({
      ...data,
      opportunities: data.opportunities.map((o) => (o.id === id ? res.opportunity : o)),
    });
    showToast('Opportunity updated');
  };

  const handleDeleteOpportunity = async (id: string) => {
    await api.deleteOpportunity(id);
    setData({ ...data, opportunities: data.opportunities.filter((o) => o.id !== id) });
    if (selectedOpportunity?.id === id) setSelectedOpportunity(null);
    showToast('Opportunity deleted');
  };

  const handleBulkImport = async (items: Array<Partial<Opportunity>>, skipDuplicates: boolean) => {
    const res = await api.bulkImportOpportunities(items, skipDuplicates);
    setData({
      ...data,
      opportunities: [...res.created, ...data.opportunities],
      dailyLogs: res.dailyLogs,
    });
    showToast(`Imported ${res.created.length} opportunities`);
    return { created: res.created, skipped: res.skipped };
  };

  const handleCreateApplication = async (payload: Partial<Application>) => {
    const res = await api.createApplication(payload);
    setData({
      ...data,
      applications: [res.application, ...data.applications],
      opportunities: res.opportunities,
      dailyLogs: res.dailyLogs,
    });
    showToast(`Application logged for ${res.application.opportunityTitle}`);
  };

  const handleUpdateApplication = async (
    id: string,
    patch: Partial<Application> & { newInteraction?: ApplicationInteraction },
  ) => {
    const res = await api.updateApplication(id, patch);
    setData({
      ...data,
      applications: data.applications.map((a) => (a.id === id ? res.application : a)),
    });
    showToast('Application updated');
  };

  const handleDeleteApplication = async (id: string) => {
    await api.deleteApplication(id);
    setData({ ...data, applications: data.applications.filter((a) => a.id !== id) });
    showToast('Application deleted');
  };

  const handleCreateFollowUp = async (payload: Partial<FollowUp>) => {
    const res = await api.createFollowUp(payload);
    setData({ ...data, followUps: [res.followUp, ...data.followUps] });
    showToast('Follow-up scheduled');
  };

  const handleUpdateFollowUp = async (id: string, patch: Partial<FollowUp>) => {
    const res = await api.updateFollowUp(id, patch);
    setData({
      ...data,
      followUps: data.followUps.map((f) => (f.id === id ? res.followUp : f)),
      applications: res.applications,
      dailyLogs: res.dailyLogs,
    });
    showToast(patch.status === 'Completed' ? 'Follow-up marked complete' : 'Follow-up updated');
  };

  const handleDeleteFollowUp = async (id: string) => {
    await api.deleteFollowUp(id);
    setData({ ...data, followUps: data.followUps.filter((f) => f.id !== id) });
  };

  const handleScheduleFollowUpFromApp = async (app: Application) => {
    const linkedOpp = data.opportunities.find((o) => o.id === app.opportunityId);
    const due =
      app.nextFollowUpDate ||
      suggestFollowUpDate(app.dateApplied, linkedOpp?.category, data.settings.defaultFollowUpDays);
    await handleCreateFollowUp({
      applicationId: app.id,
      opportunityId: app.opportunityId,
      opportunityTitle: app.opportunityTitle,
      organization: app.organization,
      contactPerson: app.contactPerson,
      contactEmail: app.contactEmail,
      dueDate: due,
      suggestedDate: due,
      draftMessage: buildDraftFromApplication(app, data.settings.userName),
    });
    setActiveSection('followups');
  };

  const handleCreateAiTraining = async (payload: Partial<AiTrainingPlatform>) => {
    const res = await api.createAiTraining(payload);
    setData({ ...data, aiTraining: [res.item, ...data.aiTraining] });
    showToast(`Added ${res.item.platform}`);
  };

  const handleUpdateAiTraining = async (id: string, patch: Partial<AiTrainingPlatform>) => {
    const res = await api.updateAiTraining(id, patch);
    setData({ ...data, aiTraining: data.aiTraining.map((i) => (i.id === id ? res.item : i)) });
    showToast('AI Training record updated');
  };

  const handleDeleteAiTraining = async (id: string) => {
    await api.deleteAiTraining(id);
    setData({ ...data, aiTraining: data.aiTraining.filter((i) => i.id !== id) });
  };

  const handleCreateCompetition = async (payload: Partial<MlCompetition>) => {
    const res = await api.createCompetition(payload);
    setData({
      ...data,
      competitions: [res.competition, ...data.competitions],
      dailyLogs: res.dailyLogs,
    });
    showToast(`Added competition "${res.competition.name}"`);
  };

  const handleUpdateCompetition = async (id: string, patch: Partial<MlCompetition>) => {
    const res = await api.updateCompetition(id, patch);
    setData({
      ...data,
      competitions: data.competitions.map((c) => (c.id === id ? res.competition : c)),
      dailyLogs: res.dailyLogs,
    });
    showToast('Competition workspace updated');
  };

  const handleDeleteCompetition = async (id: string) => {
    await api.deleteCompetition(id);
    setData({ ...data, competitions: data.competitions.filter((c) => c.id !== id) });
  };

  const handleCreateTask = async (payload: Partial<DailyTask>) => {
    const res = await api.createTask(payload);
    setData({ ...data, tasks: [res.task, ...data.tasks] });
    showToast('Task created');
  };

  const handleUpdateTask = async (id: string, patch: Partial<DailyTask>) => {
    const res = await api.updateTask(id, patch);
    let nextTasks = data.tasks.map((t) => (t.id === id ? res.task : t));
    if (res.spawnedTask) {
      nextTasks = [res.spawnedTask, ...nextTasks];
    }
    setData({ ...data, tasks: nextTasks, dailyLogs: res.dailyLogs });
  };

  const handleDeleteTask = async (id: string) => {
    await api.deleteTask(id);
    setData({ ...data, tasks: data.tasks.filter((t) => t.id !== id) });
  };

  const handleCreateNote = async (payload: Partial<NoteItem>) => {
    const res = await api.createNote(payload);
    setData({ ...data, notes: [res.note, ...data.notes] });
    showToast('Note created');
  };

  const handleUpdateNote = async (id: string, patch: Partial<NoteItem>) => {
    const res = await api.updateNote(id, patch);
    setData({ ...data, notes: data.notes.map((n) => (n.id === id ? res.note : n)) });
    showToast('Note saved');
  };

  const handleDeleteNote = async (id: string) => {
    await api.deleteNote(id);
    setData({ ...data, notes: data.notes.filter((n) => n.id !== id) });
  };

  const handleIncrementLog = async (
    field:
      | 'opportunitiesResearched'
      | 'applicationsSubmitted'
      | 'followUpsCompleted'
      | 'competitionActivities'
      | 'learningActivities'
      | 'tasksCompleted',
    delta = 1,
  ) => {
    const res = await api.incrementDailyLog(field, delta);
    setData({ ...data, dailyLogs: res.dailyLogs });
  };

  const handleUpdateSettings = async (patch: Partial<WorkspaceSettings>) => {
    const res = await api.updateSettings(patch);
    setData({ ...data, settings: res.settings });
  };

  const handleRestoreBackup = async (backup: WorkspaceData) => {
    const restored = await api.restoreBackup(backup);
    setData(restored);
    showToast('Backup restored');
  };

  const handleResetWorkspace = async () => {
    const empty = await api.resetWorkspace();
    setData(empty);
    showToast('Workspace cleared');
  };

  return (
    <Layout
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      theme={data.settings.theme}
      onToggleTheme={handleToggleTheme}
      onOpenNewOpportunity={() => setOppModalState({ open: true, mode: 'create' })}
      notifications={notifications}
      onDismissNotification={handleDismissNotification}
      counts={counts}
    >
      {activeSection === 'dashboard' && (
        <DashboardView
          data={data}
          onNavigate={setActiveSection}
          onOpenNewOpportunity={() => setOppModalState({ open: true, mode: 'create' })}
          onCreateTask={handleCreateTask}
          onUpdateTask={handleUpdateTask}
          onDeleteTask={handleDeleteTask}
          onIncrementLog={handleIncrementLog}
        />
      )}

      {activeSection === 'discover' && (
        <DiscoverView
          data={data}
          onCreateOpportunity={handleCreateOpportunity}
          onBulkImport={handleBulkImport}
          onOpenFullModal={(prefill) =>
            setOppModalState({ open: true, mode: 'create', initial: prefill })
          }
          onSelectOpportunity={(opp) => {
            setSelectedOpportunity(opp);
            setActiveSection('opportunities');
          }}
        />
      )}

      {activeSection === 'opportunities' && (
        <OpportunitiesView
          data={data}
          selectedOpportunity={selectedOpportunity}
          onSelectOpportunity={setSelectedOpportunity}
          onUpdateOpportunity={handleUpdateOpportunity}
          onDeleteOpportunity={handleDeleteOpportunity}
          onEditOpportunity={(opp) =>
            setOppModalState({ open: true, mode: 'edit', initial: opp, editId: opp.id })
          }
          onCreateApplicationFromOpp={(opp) => {
            setPrefillAppOpp(opp);
            setSelectedOpportunity(null);
            setActiveSection('applications');
          }}
          onOpenNewOpportunity={() => setOppModalState({ open: true, mode: 'create' })}
        />
      )}

      {activeSection === 'applications' && (
        <ApplicationsView
          data={data}
          prefillOpportunity={prefillAppOpp}
          onClearPrefill={() => setPrefillAppOpp(null)}
          onCreateApplication={handleCreateApplication}
          onUpdateApplication={handleUpdateApplication}
          onDeleteApplication={handleDeleteApplication}
          onScheduleFollowUpFromApp={handleScheduleFollowUpFromApp}
        />
      )}

      {activeSection === 'followups' && (
        <FollowUpsView
          data={data}
          onCreateFollowUp={handleCreateFollowUp}
          onUpdateFollowUp={handleUpdateFollowUp}
          onDeleteFollowUp={handleDeleteFollowUp}
        />
      )}

      {activeSection === 'aitraining' && (
        <AiTrainingView
          data={data}
          onCreate={handleCreateAiTraining}
          onUpdate={handleUpdateAiTraining}
          onDelete={handleDeleteAiTraining}
        />
      )}

      {activeSection === 'competitions' && (
        <CompetitionsView
          data={data}
          onCreate={handleCreateCompetition}
          onUpdate={handleUpdateCompetition}
          onDelete={handleDeleteCompetition}
        />
      )}

      {activeSection === 'tasks' && (
        <TasksView
          data={data}
          onCreateTask={handleCreateTask}
          onUpdateTask={handleUpdateTask}
          onDeleteTask={handleDeleteTask}
        />
      )}

      {activeSection === 'notes' && (
        <NotesView
          data={data}
          onCreateNote={handleCreateNote}
          onUpdateNote={handleUpdateNote}
          onDeleteNote={handleDeleteNote}
        />
      )}

      {activeSection === 'analytics' && <AnalyticsView data={data} />}

      {activeSection === 'settings' && (
        <SettingsView
          data={data}
          onUpdateSettings={handleUpdateSettings}
          onRestoreBackup={handleRestoreBackup}
          onResetWorkspace={handleResetWorkspace}
        />
      )}

      {oppModalState.open && (
        <OpportunityModal
          mode={oppModalState.mode}
          initialOpportunity={oppModalState.initial}
          onClose={() => setOppModalState({ open: false, mode: 'create' })}
          onSave={async (payload) => {
            if (oppModalState.mode === 'edit' && oppModalState.editId) {
              await handleUpdateOpportunity(oppModalState.editId, payload);
            } else {
              await handleCreateOpportunity(payload);
            }
          }}
        />
      )}

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}
    </Layout>
  );
}
