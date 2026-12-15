import React, { useState } from 'react';
import { AlertCircle, ExternalLink, FlaskConical, Plus, Trash2, Trophy, X } from 'lucide-react';
import {
  COMPETITION_STATUSES,
  type CompetitionStatus,
  type DifficultyLevel,
  type MlCompetition,
  type WorkspaceData,
} from '../types.ts';
import { daysBetween, formatDateShort, safeExternalHref, todayStr } from '../lib/dateUtils.ts';

interface CompetitionsViewProps {
  data: WorkspaceData;
  onCreate: (payload: Partial<MlCompetition>) => Promise<void>;
  onUpdate: (id: string, patch: Partial<MlCompetition>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export const CompetitionsView: React.FC<CompetitionsViewProps> = ({ data, onCreate, onUpdate, onDelete }) => {
  const today = todayStr();
  const [showForm, setShowForm] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [workspaceTab, setWorkspaceTab] = useState<'overview' | 'experiments' | 'submissions' | 'lessons'>('overview');

  // Create form state
  const [name, setName] = useState('');
  const [platform, setPlatform] = useState('Kaggle');
  const [competitionUrl, setCompetitionUrl] = useState('');
  const [hostOrganization, setHostOrganization] = useState('');
  const [problemDescription, setProblemDescription] = useState('');
  const [datasetUrl, setDatasetUrl] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [submissionDeadline, setSubmissionDeadline] = useState('');
  const [prizeInfo, setPrizeInfo] = useState('');
  const [evaluationMetric, setEvaluationMetric] = useState('');
  const [hardwareRequirements, setHardwareRequirements] = useState('');
  const [requiredTools, setRequiredTools] = useState('PyTorch, Scikit-learn');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Intermediate');

  // Experiment log form
  const [expVersion, setExpVersion] = useState('');
  const [expHypothesis, setExpHypothesis] = useState('');
  const [expScore, setExpScore] = useState('');
  const [expNotes, setExpNotes] = useState('');

  // Submission log form
  const [subVersion, setSubVersion] = useState('');
  const [subScore, setSubScore] = useState('');
  const [subNotes, setSubNotes] = useState('');

  const active = selectedId ? data.competitions.find((c) => c.id === selectedId) ?? null : null;

  const approachingDeadlines = data.competitions.filter((c) => {
    if (!c.submissionDeadline || ['Completed', 'Won', 'Abandoned'].includes(c.status)) return false;
    const diff = daysBetween(today, c.submissionDeadline);
    return diff >= 0 && diff <= 14;
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await onCreate({
      name: name.trim(),
      platform: platform.trim(),
      competitionUrl: competitionUrl.trim(),
      hostOrganization: hostOrganization.trim(),
      problemDescription: problemDescription.trim(),
      datasetUrl: datasetUrl.trim(),
      startDate,
      submissionDeadline,
      prizeInfo: prizeInfo.trim(),
      evaluationMetric: evaluationMetric.trim(),
      hardwareRequirements: hardwareRequirements.trim(),
      requiredTools: requiredTools
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      difficulty,
      status: 'Discovered',
    });
    setShowForm(false);
    setName('');
    setCompetitionUrl('');
    setHostOrganization('');
    setProblemDescription('');
    setDatasetUrl('');
    setSubmissionDeadline('');
    setPrizeInfo('');
    setEvaluationMetric('');
    setHardwareRequirements('');
  };

  const handleAddExperiment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !expVersion.trim()) return;
    const newExp = {
      id: `exp_${Date.now()}`,
      date: today,
      modelVersion: expVersion.trim(),
      hypothesis: expHypothesis.trim(),
      validationScore: expScore.trim(),
      notes: expNotes.trim(),
    };
    await onUpdate(active.id, {
      experimentLogs: [newExp, ...active.experimentLogs],
    });
    setExpVersion('');
    setExpHypothesis('');
    setExpScore('');
    setExpNotes('');
  };

  const handleAddSubmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !subVersion.trim()) return;
    const newSub = {
      id: `sub_${Date.now()}`,
      date: today,
      modelVersion: subVersion.trim(),
      publicScore: subScore.trim(),
      notes: subNotes.trim(),
    };
    await onUpdate(active.id, {
      submissionHistory: [newSub, ...active.submissionHistory],
      personalScore: subScore.trim() || active.personalScore,
      status: active.status === 'Submission Ready' ? 'Submitted' : active.status,
    });
    setSubVersion('');
    setSubScore('');
    setSubNotes('');
  };

  const inputClass =
    'w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100';

  return (
    <div className="space-y-6">
      {/* Approaching Deadlines Banner */}
      {approachingDeadlines.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 rounded-lg p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-300">
            <AlertCircle className="w-4 h-4" />
            <span>Approaching Competition Deadlines (Next 14 Days)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {approachingDeadlines.map((c) => {
              const daysLeft = daysBetween(today, c.submissionDeadline);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className="text-left p-2.5 rounded bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900 flex items-center justify-between"
                >
                  <span className="font-medium truncate">{c.name}</span>
                  <span className="font-mono text-amber-700 dark:text-amber-400 shrink-0 ml-2">
                    {daysLeft === 0 ? 'Today' : `${daysLeft}d left`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-semibold text-base">ML Competitions & Experiment Workspace</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage competition pipelines, datasets, baseline & validation experiments, submissions, and post-mortems.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>{showForm ? 'Close' : 'Add Competition'}</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs"
        >
          <div className="sm:col-span-2">
            <label className="block text-slate-500 mb-1">Competition Name *</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Platform</label>
            <input type="text" value={platform} onChange={(e) => setPlatform(e.target.value)} placeholder="Kaggle, Zindi, DrivenData..." className={inputClass} />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Competition URL</label>
            <input type="url" value={competitionUrl} onChange={(e) => setCompetitionUrl(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Host Organization</label>
            <input type="text" value={hostOrganization} onChange={(e) => setHostOrganization(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Submission Deadline</label>
            <input type="date" value={submissionDeadline} onChange={(e) => setSubmissionDeadline(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Evaluation Metric</label>
            <input type="text" value={evaluationMetric} onChange={(e) => setEvaluationMetric(e.target.value)} placeholder="RMSE, F1, ROC-AUC, MAP@3..." className={inputClass} />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Prize Info</label>
            <input type="text" value={prizeInfo} onChange={(e) => setPrizeInfo(e.target.value)} placeholder="$25,000 / Medals" className={inputClass} />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Difficulty</label>
            <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)} className={inputClass}>
              <option value="Entry">Entry</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
              <option value="Expert">Expert</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Dataset URL</label>
            <input type="url" value={datasetUrl} onChange={(e) => setDatasetUrl(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Hardware Requirements</label>
            <input type="text" value={hardwareRequirements} onChange={(e) => setHardwareRequirements(e.target.value)} placeholder="16GB GPU / Kaggle T4" className={inputClass} />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Required Tools (comma-separated)</label>
            <input type="text" value={requiredTools} onChange={(e) => setRequiredTools(e.target.value)} className={inputClass} />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-slate-500 mb-1">Problem Description</label>
            <textarea rows={2} value={problemDescription} onChange={(e) => setProblemDescription(e.target.value)} className={inputClass} />
          </div>
          <div className="sm:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-3.5 py-2 rounded border border-slate-200 dark:border-slate-700">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded bg-blue-600 text-white font-semibold">
              Save Competition
            </button>
          </div>
        </form>
      )}

      {/* Competitions Grid */}
      {data.competitions.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-10 text-center space-y-2">
          <Trophy className="w-6 h-6 mx-auto text-slate-400" />
          <div className="text-sm font-medium">No ML competitions tracked yet</div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Add a competition to unlock a dedicated workspace for experiment logs, model versions, validation scores, and submission history.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.competitions.map((comp) => {
            const href = safeExternalHref(comp.competitionUrl);
            return (
              <div
                key={comp.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs text-slate-500">
                        {comp.platform} · {comp.difficulty} {comp.prizeInfo ? `· ${comp.prizeInfo}` : ''}
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedId(comp.id)}
                        className="font-display font-semibold text-base text-slate-900 dark:text-slate-100 hover:text-blue-600 text-left mt-0.5"
                      >
                        {comp.name}
                      </button>
                    </div>
                    <select
                      value={comp.status}
                      onChange={(e) => onUpdate(comp.id, { status: e.target.value as CompetitionStatus })}
                      className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      {COMPETITION_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  {comp.problemDescription && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{comp.problemDescription}</p>
                  )}

                  <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                    <div>
                      <div className="text-slate-400">Deadline</div>
                      <div className="font-mono tabular-nums">
                        {comp.submissionDeadline ? formatDateShort(comp.submissionDeadline) : '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Best Score</div>
                      <div className="font-mono tabular-nums">{comp.personalScore || '—'}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">Rank / Exps</div>
                      <div className="font-mono tabular-nums">
                        {comp.currentRanking || '—'} ({comp.experimentLogs.length})
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedId(comp.id)}
                      className="font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                    >
                      <FlaskConical className="w-3.5 h-3.5" />
                      <span>Open Workspace</span>
                    </button>
                    {href && (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-slate-500 hover:text-blue-600 inline-flex items-center gap-1"
                      >
                        <span>Site</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDelete(comp.id)}
                    className="text-slate-400 hover:text-red-600"
                    aria-label={`Delete ${comp.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Competition Workspace Drawer */}
      {active && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full overflow-y-auto p-6 space-y-5 text-xs">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-slate-500">
                  {active.platform} · Metric: {active.evaluationMetric || 'Unverified'}
                </div>
                <h3 className="font-display font-semibold text-lg mt-0.5">{active.name}</h3>
              </div>
              <button type="button" onClick={() => setSelectedId(null)} className="p-1 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md w-fit">
              {(
                [
                  { id: 'overview', label: 'Research & Dataset' },
                  { id: 'experiments', label: `Experiments (${active.experimentLogs.length})` },
                  { id: 'submissions', label: `Submissions (${active.submissionHistory.length})` },
                  { id: 'lessons', label: 'Lessons Learned' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setWorkspaceTab(tab.id)}
                  className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                    workspaceTab === tab.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {workspaceTab === 'overview' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
                  <div>
                    <label className="text-slate-400 block mb-1">Current Ranking</label>
                    <input
                      type="text"
                      defaultValue={active.currentRanking}
                      onBlur={(e) => onUpdate(active.id, { currentRanking: e.target.value })}
                      placeholder="e.g., Top 12% / #142"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Best Personal Score</label>
                    <input
                      type="text"
                      defaultValue={active.personalScore}
                      onBlur={(e) => onUpdate(active.id, { personalScore: e.target.value })}
                      placeholder="e.g., CV 0.842 / LB 0.838"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Team Info</label>
                    <input
                      type="text"
                      defaultValue={active.teamInfo}
                      onBlur={(e) => onUpdate(active.id, { teamInfo: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Hardware</label>
                    <input
                      type="text"
                      defaultValue={active.hardwareRequirements}
                      onBlur={(e) => onUpdate(active.id, { hardwareRequirements: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Dataset Notes & EDA Findings</label>
                  <textarea
                    rows={4}
                    defaultValue={active.datasetInfo}
                    onBlur={(e) => onUpdate(active.id, { datasetInfo: e.target.value })}
                    placeholder="Schema, class imbalance, leakage checks, validation split strategy..."
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">Research Notes & Rules</label>
                  <textarea
                    rows={5}
                    defaultValue={active.researchNotes}
                    onBlur={(e) => onUpdate(active.id, { researchNotes: e.target.value })}
                    placeholder="Key papers, top feature ideas, constraints..."
                    className={inputClass}
                  />
                </div>
              </div>
            )}

            {workspaceTab === 'experiments' && (
              <div className="space-y-4">
                <form onSubmit={handleAddExperiment} className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
                  <div className="font-semibold">Log Experiment & Model Version</div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={expVersion}
                      onChange={(e) => setExpVersion(e.target.value)}
                      placeholder="Model version (e.g., v0.3 LightGBM + target enc)"
                      className={inputClass}
                    />
                    <input
                      type="text"
                      value={expScore}
                      onChange={(e) => setExpScore(e.target.value)}
                      placeholder="Validation score (e.g., 5-fold CV 0.8512)"
                      className={inputClass}
                    />
                  </div>
                  <input
                    type="text"
                    value={expHypothesis}
                    onChange={(e) => setExpHypothesis(e.target.value)}
                    placeholder="Hypothesis tested..."
                    className={inputClass}
                  />
                  <textarea
                    rows={2}
                    value={expNotes}
                    onChange={(e) => setExpNotes(e.target.value)}
                    placeholder="Hyperparameters, feature engineering details, runtime..."
                    className={inputClass}
                  />
                  <button type="submit" className="px-3.5 py-2 rounded bg-blue-600 text-white font-semibold">
                    Add Experiment
                  </button>
                </form>

                <ul className="space-y-2">
                  {active.experimentLogs.map((exp) => (
                    <li key={exp.id} className="p-3.5 border border-slate-200 dark:border-slate-800 rounded-md space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{exp.modelVersion}</span>
                        <span className="font-mono text-blue-600 dark:text-blue-400">{exp.validationScore || '—'}</span>
                      </div>
                      {exp.hypothesis && <div className="text-slate-600 dark:text-slate-300">Hypothesis: {exp.hypothesis}</div>}
                      {exp.notes && <div className="text-slate-500">{exp.notes}</div>}
                      <div className="text-[11px] font-mono text-slate-400">{exp.date}</div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {workspaceTab === 'submissions' && (
              <div className="space-y-4">
                <form onSubmit={handleAddSubmission} className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
                  <div className="font-semibold">Record Submission</div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={subVersion}
                      onChange={(e) => setSubVersion(e.target.value)}
                      placeholder="Model / Ensemble version"
                      className={inputClass}
                    />
                    <input
                      type="text"
                      value={subScore}
                      onChange={(e) => setSubScore(e.target.value)}
                      placeholder="Public LB score"
                      className={inputClass}
                    />
                  </div>
                  <input
                    type="text"
                    value={subNotes}
                    onChange={(e) => setSubNotes(e.target.value)}
                    placeholder="Submission notes..."
                    className={inputClass}
                  />
                  <button type="submit" className="px-3.5 py-2 rounded bg-blue-600 text-white font-semibold">
                    Log Submission
                  </button>
                </form>

                <ul className="space-y-2">
                  {active.submissionHistory.map((sub) => (
                    <li key={sub.id} className="p-3 border border-slate-200 dark:border-slate-800 rounded-md flex items-center justify-between">
                      <div>
                        <div className="font-medium">{sub.modelVersion}</div>
                        {sub.notes && <div className="text-slate-500">{sub.notes}</div>}
                      </div>
                      <div className="text-right font-mono">
                        <div className="font-semibold">{sub.publicScore || 'Pending'}</div>
                        <div className="text-[11px] text-slate-400">{sub.date}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {workspaceTab === 'lessons' && (
              <div className="space-y-3">
                <label className="block font-semibold">Post-Competition Lessons Learned</label>
                <textarea
                  rows={8}
                  defaultValue={active.lessonsLearned}
                  onBlur={(e) => onUpdate(active.id, { lessonsLearned: e.target.value })}
                  placeholder="What worked, what failed, CV vs LB correlation, techniques to reuse..."
                  className={inputClass}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
