import React, { useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import type { ScoringWeights, WorkspaceData, WorkspaceSettings } from '../types.ts';
import { downloadTextFile, toCsv } from '../lib/csv.ts';

interface SettingsViewProps {
  data: WorkspaceData;
  onUpdateSettings: (patch: Partial<WorkspaceSettings>) => Promise<void>;
  onRestoreBackup: (backup: WorkspaceData) => Promise<void>;
  onResetWorkspace: () => Promise<void>;
}

const DEFAULT_WEIGHTS: ScoringWeights = {
  relevance: 25,
  eligibility: 20,
  payment: 20,
  skillGrowth: 15,
  timeFit: 8,
  competitionLevel: 6,
  deadlineUrgency: 6,
};

export const SettingsView: React.FC<SettingsViewProps> = ({
  data,
  onUpdateSettings,
  onRestoreBackup,
  onResetWorkspace,
}) => {
  const [userName, setUserName] = useState(data.settings.userName);
  const [goalSummary, setGoalSummary] = useState(data.settings.targetGoalSummary);
  const [weights, setWeights] = useState<ScoringWeights>(data.settings.scoringWeights);
  const [deadlineDays, setDeadlineDays] = useState(String(data.settings.deadlineWarningDays));
  const [followUpDays, setFollowUpDays] = useState(String(data.settings.defaultFollowUpDays));
  const [dailyTarget, setDailyTarget] = useState(String(data.settings.dailyTaskTarget));
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const totalWeight =
    weights.relevance +
    weights.eligibility +
    weights.payment +
    weights.skillGrowth +
    weights.timeFit +
    weights.competitionLevel +
    weights.deadlineUrgency;

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateSettings({
      userName: userName.trim() || 'Personal Workspace',
      targetGoalSummary: goalSummary.trim(),
      scoringWeights: weights,
      deadlineWarningDays: Number(deadlineDays) || 7,
      defaultFollowUpDays: Number(followUpDays) || 5,
      dailyTaskTarget: Number(dailyTarget) || 3,
    });
    setStatusMsg('Settings saved.');
    setTimeout(() => setStatusMsg(null), 2500);
  };

  const handleExportCsv = (type: 'opportunities' | 'applications' | 'aitraining' | 'competitions' | 'tasks') => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    if (type === 'opportunities') {
      const headers = [
        'id',
        'title',
        'organization',
        'category',
        'currentStatus',
        'priority',
        'eligibilityStatus',
        'paymentType',
        'paymentAmount',
        'currency',
        'deadline',
        'remoteAvailability',
        'countryEligibility',
        'originalUrl',
        'applicationUrl',
        'dateDiscovered',
      ];
      downloadTextFile(`opportunities-${dateStamp}.csv`, toCsv(headers, data.opportunities as unknown as Array<Record<string, unknown>>));
    } else if (type === 'applications') {
      const headers = [
        'id',
        'opportunityTitle',
        'organization',
        'dateApplied',
        'applicationStatus',
        'applicationMethod',
        'resumeVersion',
        'nextFollowUpDate',
        'outcome',
      ];
      downloadTextFile(`applications-${dateStamp}.csv`, toCsv(headers, data.applications as unknown as Array<Record<string, unknown>>));
    } else if (type === 'aitraining') {
      const headers = [
        'id',
        'platform',
        'category',
        'taskType',
        'qualificationStatus',
        'workAvailability',
        'hourlyRate',
        'currency',
        'hoursWorked',
        'earnings',
      ];
      downloadTextFile(`ai-training-${dateStamp}.csv`, toCsv(headers, data.aiTraining as unknown as Array<Record<string, unknown>>));
    } else if (type === 'competitions') {
      const headers = [
        'id',
        'name',
        'platform',
        'status',
        'submissionDeadline',
        'evaluationMetric',
        'personalScore',
        'currentRanking',
        'prizeInfo',
      ];
      downloadTextFile(`competitions-${dateStamp}.csv`, toCsv(headers, data.competitions as unknown as Array<Record<string, unknown>>));
    } else {
      const headers = ['id', 'title', 'category', 'priority', 'dueDate', 'status', 'estimatedMinutes', 'recurrence'];
      downloadTextFile(`tasks-${dateStamp}.csv`, toCsv(headers, data.tasks as unknown as Array<Record<string, unknown>>));
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as WorkspaceData;
      await onRestoreBackup(parsed);
      setStatusMsg('Backup restored successfully.');
    } catch {
      setStatusMsg('Invalid backup JSON file.');
    }
  };

  const inputClass =
    'w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100';

  return (
    <div className="space-y-6 max-w-4xl">
      {statusMsg && (
        <div className="p-3 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
          {statusMsg}
        </div>
      )}

      {/* Workspace & Scoring Preferences */}
      <form
        onSubmit={handleSaveSettings}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-5 text-xs"
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <h2 className="font-display font-semibold text-base">Workspace & Scoring Settings</h2>
            <p className="text-slate-500 mt-0.5">Configure theme, reminder thresholds, and scoring weights.</p>
          </div>
          <button
            type="button"
            onClick={() => onUpdateSettings({ theme: data.settings.theme === 'dark' ? 'light' : 'dark' })}
            className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 font-medium"
          >
            Theme: {data.settings.theme === 'dark' ? 'Dark' : 'Light'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-slate-500 mb-1">Profile / Signature Name (used in follow-up drafts)</label>
            <input type="text" value={userName} onChange={(e) => setUserName(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Daily Task Target</label>
            <input type="number" min={1} max={20} value={dailyTarget} onChange={(e) => setDailyTarget(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Deadline Warning Window (days)</label>
            <input type="number" min={1} max={60} value={deadlineDays} onChange={(e) => setDeadlineDays(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Default Follow-up Offset (days)</label>
            <input type="number" min={1} max={30} value={followUpDays} onChange={(e) => setFollowUpDays(e.target.value)} className={inputClass} />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-slate-500 mb-1">Long-Term Focus Summary (1.75 Years)</label>
            <textarea rows={2} value={goalSummary} onChange={(e) => setGoalSummary(e.target.value)} className={inputClass} />
          </div>
        </div>

        {/* Adjustable Opportunity Scoring Weights */}
        <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-sm">Opportunity Scoring Weights (Total: {totalWeight})</span>
            <button
              type="button"
              onClick={() => setWeights(DEFAULT_WEIGHTS)}
              className="text-blue-600 dark:text-blue-400 hover:underline"
            >
              Reset Defaults
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(
              [
                { key: 'relevance', label: 'Goal Relevance' },
                { key: 'eligibility', label: 'Eligibility' },
                { key: 'payment', label: 'Payment Potential' },
                { key: 'skillGrowth', label: 'Skill Development' },
                { key: 'timeFit', label: 'Time Requirements' },
                { key: 'competitionLevel', label: 'Competition Level' },
                { key: 'deadlineUrgency', label: 'Deadline Urgency' },
              ] as const
            ).map((item) => (
              <div key={item.key} className="space-y-1">
                <div className="flex justify-between">
                  <span>{item.label}</span>
                  <span className="font-mono tabular-nums">{weights[item.key]}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  value={weights[item.key]}
                  onChange={(e) => setWeights({ ...weights, [item.key]: Number(e.target.value) })}
                  className="w-full accent-blue-600"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-semibold">
            Save Settings
          </button>
        </div>
      </form>

      {/* Export & Backup Strategy */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4 text-xs">
        <div>
          <h2 className="font-display font-semibold text-base">Data Export & Backup</h2>
          <p className="text-slate-500 mt-0.5">
            Automatic daily snapshots are stored on the server in addition to manual CSV and full JSON backups.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href="/api/backup/export"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-slate-900 dark:bg-blue-600 text-white font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Full JSON Backup</span>
          </a>
          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
            <Upload className="w-3.5 h-3.5" />
            <span>Restore JSON Backup</span>
            <input type="file" accept=".json,application/json" onChange={handleRestoreFile} className="hidden" />
          </label>
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="text-slate-500 mb-2">Export individual tables to CSV:</div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'opportunities', label: 'Opportunities CSV' },
                { id: 'applications', label: 'Applications CSV' },
                { id: 'aitraining', label: 'AI Training CSV' },
                { id: 'competitions', label: 'Competitions CSV' },
                { id: 'tasks', label: 'Tasks CSV' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => handleExportCsv(btn.id)}
                className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="text-slate-500">Reset all workspace data to empty state</span>
          {confirmReset ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await onResetWorkspace();
                  setConfirmReset(false);
                  setStatusMsg('Workspace reset.');
                }}
                className="px-3 py-1.5 rounded bg-red-600 text-white font-semibold"
              >
                Confirm Clear All
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 hover:underline"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear Workspace</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
