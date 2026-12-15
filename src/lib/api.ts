import type {
  AiTrainingPlatform,
  Application,
  DailyTask,
  FollowUp,
  MlCompetition,
  NoteItem,
  Opportunity,
  WorkspaceData,
  WorkspaceSettings,
} from '../types.ts';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
  });
  const text = await res.text();
  let json: unknown = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`Unexpected response from server (${res.status}).`);
  }
  if (!res.ok) {
    const errObj = json as { error?: string; duplicate?: { id: string; title: string; organization: string } };
    const err = new Error(errObj.error || `Request failed (${res.status})`) as Error & {
      status?: number;
      duplicate?: { id: string; title: string; organization: string };
    };
    err.status = res.status;
    err.duplicate = errObj.duplicate;
    throw err;
  }
  return json as T;
}

export const api = {
  getWorkspace: () => request<WorkspaceData>('/api/workspace'),
  importUrl: (url: string) =>
    request<{
      draft: {
        originalUrl: string;
        applicationUrl: string;
        title: string;
        organization: string;
        description: string;
        experienceRequirements: string;
        countryEligibility: string;
        paymentType: Opportunity['paymentType'];
        paymentAmount: number | null;
        currency: string;
        deadline: string;
        location: string;
        remoteAvailability: Opportunity['remoteAvailability'];
        category: Opportunity['category'];
        requiredSkills: string[];
        extractedFields: string[];
        unverifiedFields: string[];
        warnings: string[];
      };
      duplicate: { id: string; title: string; organization: string } | null;
    }>('/api/import-url', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),

  createOpportunity: (payload: Partial<Opportunity> & { allowDuplicate?: boolean }) =>
    request<{ opportunity: Opportunity; dailyLogs: WorkspaceData['dailyLogs'] }>('/api/opportunities', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  bulkImportOpportunities: (items: Array<Partial<Opportunity>>, skipDuplicates = true) =>
    request<{ created: Opportunity[]; skipped: Array<{ title: string; reason: string }>; dailyLogs: WorkspaceData['dailyLogs'] }>(
      '/api/opportunities/bulk-import',
      {
        method: 'POST',
        body: JSON.stringify({ items, skipDuplicates }),
      },
    ),

  updateOpportunity: (id: string, patch: Partial<Opportunity> & { activityNote?: string }) =>
    request<{ opportunity: Opportunity }>(`/api/opportunities/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  deleteOpportunity: (id: string) =>
    request<{ ok: boolean }>(`/api/opportunities/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  createApplication: (payload: Partial<Application>) =>
    request<{ application: Application; opportunities: Opportunity[]; dailyLogs: WorkspaceData['dailyLogs'] }>(
      '/api/applications',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  updateApplication: (id: string, patch: Partial<Application> & { newInteraction?: Application['timeline'][number] }) =>
    request<{ application: Application }>(`/api/applications/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  deleteApplication: (id: string) =>
    request<{ ok: boolean }>(`/api/applications/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  createFollowUp: (payload: Partial<FollowUp>) =>
    request<{ followUp: FollowUp }>('/api/follow-ups', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateFollowUp: (id: string, patch: Partial<FollowUp>) =>
    request<{ followUp: FollowUp; applications: Application[]; dailyLogs: WorkspaceData['dailyLogs'] }>(
      `/api/follow-ups/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(patch),
      },
    ),

  deleteFollowUp: (id: string) =>
    request<{ ok: boolean }>(`/api/follow-ups/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  createAiTraining: (payload: Partial<AiTrainingPlatform>) =>
    request<{ item: AiTrainingPlatform }>('/api/ai-training', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAiTraining: (id: string, patch: Partial<AiTrainingPlatform>) =>
    request<{ item: AiTrainingPlatform }>(`/api/ai-training/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  deleteAiTraining: (id: string) =>
    request<{ ok: boolean }>(`/api/ai-training/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  createCompetition: (payload: Partial<MlCompetition>) =>
    request<{ competition: MlCompetition; dailyLogs: WorkspaceData['dailyLogs'] }>('/api/competitions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCompetition: (id: string, patch: Partial<MlCompetition>) =>
    request<{ competition: MlCompetition; dailyLogs: WorkspaceData['dailyLogs'] }>(
      `/api/competitions/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(patch),
      },
    ),

  deleteCompetition: (id: string) =>
    request<{ ok: boolean }>(`/api/competitions/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  createTask: (payload: Partial<DailyTask>) =>
    request<{ task: DailyTask }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTask: (id: string, patch: Partial<DailyTask>) =>
    request<{ task: DailyTask; spawnedTask: DailyTask | null; dailyLogs: WorkspaceData['dailyLogs'] }>(
      `/api/tasks/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(patch),
      },
    ),

  deleteTask: (id: string) =>
    request<{ ok: boolean }>(`/api/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  createNote: (payload: Partial<NoteItem>) =>
    request<{ note: NoteItem }>('/api/notes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateNote: (id: string, patch: Partial<NoteItem>) =>
    request<{ note: NoteItem }>(`/api/notes/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  deleteNote: (id: string) =>
    request<{ ok: boolean }>(`/api/notes/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  updateSettings: (patch: Partial<WorkspaceSettings>) =>
    request<{ settings: WorkspaceSettings }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  incrementDailyLog: (
    field:
      | 'opportunitiesResearched'
      | 'applicationsSubmitted'
      | 'followUpsCompleted'
      | 'competitionActivities'
      | 'learningActivities'
      | 'tasksCompleted',
    delta = 1,
  ) =>
    request<{ dailyLogs: WorkspaceData['dailyLogs'] }>('/api/daily-logs/increment', {
      method: 'POST',
      body: JSON.stringify({ field, delta }),
    }),

  restoreBackup: (data: WorkspaceData) =>
    request<WorkspaceData>('/api/backup/restore', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  resetWorkspace: () => request<WorkspaceData>('/api/workspace/reset', { method: 'POST' }),
};
