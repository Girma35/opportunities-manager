import React, { useMemo, useState } from 'react';
import { Calendar, Check, Copy, Mail, Plus, RefreshCw, Trash2 } from 'lucide-react';
import type { Application, FollowUp, WorkspaceData } from '../types.ts';
import { addDays, daysBetween, formatDateShort, todayStr } from '../lib/dateUtils.ts';
import { buildDraftFromApplication, generateFollowUpDraft, suggestFollowUpDate } from '../lib/followUpHelper.ts';

interface FollowUpsViewProps {
  data: WorkspaceData;
  onCreateFollowUp: (payload: Partial<FollowUp>) => Promise<void>;
  onUpdateFollowUp: (id: string, patch: Partial<FollowUp>) => Promise<void>;
  onDeleteFollowUp: (id: string) => Promise<void>;
}

export const FollowUpsView: React.FC<FollowUpsViewProps> = ({
  data,
  onCreateFollowUp,
  onUpdateFollowUp,
  onDeleteFollowUp,
}) => {
  const today = todayStr();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // New follow-up form
  const [appId, setAppId] = useState('');
  const [opportunityTitle, setOpportunityTitle] = useState('');
  const [organization, setOrganization] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [dueDate, setDueDate] = useState(addDays(today, data.settings.defaultFollowUpDays));

  // Composer / Completion state for selected follow-up
  const selected = data.followUps.find((f) => f.id === selectedId) ?? null;
  const [draftText, setDraftText] = useState('');
  const [commNotes, setCommNotes] = useState('');
  const [customDate, setCustomDate] = useState('');

  const handleSelectFollowUp = (f: FollowUp) => {
    setSelectedId(f.id);
    const linkedApp = data.applications.find((a) => a.id === f.applicationId);
    setDraftText(
      f.draftMessage ||
        (linkedApp
          ? buildDraftFromApplication(linkedApp, data.settings.userName)
          : generateFollowUpDraft({
              opportunityTitle: f.opportunityTitle,
              organization: f.organization,
              contactPerson: f.contactPerson,
              senderName: data.settings.userName,
            })),
    );
    setCommNotes(f.communicationNotes || '');
    setCustomDate(f.dueDate);
  };

  // Automatically identify applications needing follow-up that don't yet have an open follow-up item
  const suggestedFromApps = useMemo(() => {
    return data.applications.filter((app) => {
      if (!['Submitted', 'Under Review', 'Assessment Completed', 'Interview Completed'].includes(app.applicationStatus)) {
        return false;
      }
      const hasOpen = data.followUps.some(
        (f) => f.applicationId === app.id && (f.status === 'Pending' || f.status === 'Rescheduled'),
      );
      if (hasOpen) return false;
      const daysSince = daysBetween(app.lastCommunicationDate || app.dateApplied, today);
      return daysSince >= 4 || (app.nextFollowUpDate && app.nextFollowUpDate <= addDays(today, 3));
    });
  }, [data.applications, data.followUps, today]);

  const overdue = data.followUps.filter((f) => f.status !== 'Completed' && f.status !== 'Skipped' && f.dueDate < today);
  const dueToday = data.followUps.filter((f) => f.status !== 'Completed' && f.status !== 'Skipped' && f.dueDate === today);
  const upcoming = data.followUps.filter((f) => f.status !== 'Completed' && f.status !== 'Skipped' && f.dueDate > today);
  const completed = data.followUps.filter((f) => f.status === 'Completed');

  const handleSelectAppForNew = (id: string) => {
    setAppId(id);
    const app = data.applications.find((a) => a.id === id);
    if (app) {
      setOpportunityTitle(app.opportunityTitle);
      setOrganization(app.organization);
      setContactPerson(app.contactPerson);
      setContactEmail(app.contactEmail);
      const linkedOpp = data.opportunities.find((o) => o.id === app.opportunityId);
      setDueDate(
        app.nextFollowUpDate ||
          suggestFollowUpDate(app.dateApplied, linkedOpp?.category, data.settings.defaultFollowUpDays),
      );
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opportunityTitle.trim() || !dueDate) return;
    const app = data.applications.find((a) => a.id === appId);
    const draft = app
      ? buildDraftFromApplication(app, data.settings.userName)
      : generateFollowUpDraft({
          opportunityTitle: opportunityTitle.trim(),
          organization: organization.trim(),
          contactPerson: contactPerson.trim(),
          senderName: data.settings.userName,
        });
    await onCreateFollowUp({
      applicationId: appId,
      opportunityId: app?.opportunityId || '',
      opportunityTitle: opportunityTitle.trim(),
      organization: organization.trim(),
      contactPerson: contactPerson.trim(),
      contactEmail: contactEmail.trim(),
      dueDate,
      suggestedDate: dueDate,
      draftMessage: draft,
    });
    setShowNewForm(false);
    setAppId('');
    setOpportunityTitle('');
    setOrganization('');
    setContactPerson('');
    setContactEmail('');
  };

  const handleQuickCreateFromApp = async (app: Application) => {
    const linkedOpp = data.opportunities.find((o) => o.id === app.opportunityId);
    const suggested =
      app.nextFollowUpDate ||
      suggestFollowUpDate(app.dateApplied, linkedOpp?.category, data.settings.defaultFollowUpDays);
    await onCreateFollowUp({
      applicationId: app.id,
      opportunityId: app.opportunityId,
      opportunityTitle: app.opportunityTitle,
      organization: app.organization,
      contactPerson: app.contactPerson,
      contactEmail: app.contactEmail,
      dueDate: suggested,
      suggestedDate: suggested,
      draftMessage: buildDraftFromApplication(app, data.settings.userName),
    });
  };

  const handleCopyDraft = async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const renderGroup = (title: string, items: FollowUp[], accent: 'red' | 'amber' | 'neutral' | 'emerald') => (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <span
          className={`text-xs font-semibold ${
            accent === 'red'
              ? 'text-red-600 dark:text-red-400'
              : accent === 'amber'
                ? 'text-amber-700 dark:text-amber-400'
                : accent === 'emerald'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-700 dark:text-slate-300'
          }`}
        >
          {title}
        </span>
        <span className="font-mono text-xs text-slate-500 tabular-nums">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <div className="p-4 text-xs text-slate-400">None</div>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((f) => (
            <li
              key={f.id}
              className={`p-3.5 text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                selected?.id === f.id
                  ? 'bg-blue-50/70 dark:bg-blue-950/30'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
              onClick={() => handleSelectFollowUp(f)}
            >
              <div className="min-w-0">
                <div className="font-medium text-slate-900 dark:text-slate-100 truncate">{f.opportunityTitle}</div>
                <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                  {f.organization || 'No org'} · Due <span className="font-mono">{formatDateShort(f.dueDate)}</span>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                {f.status !== 'Completed' && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateFollowUp(f.id, {
                        status: 'Completed',
                        recordedMessage: f.draftMessage,
                      })
                    }
                    className="p-1.5 rounded text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                    title="Mark Completed"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDeleteFollowUp(f.id)}
                  className="p-1.5 rounded text-slate-400 hover:text-red-600"
                  title="Delete follow-up"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  const inputClass =
    'w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-semibold text-base">Follow-up Execution Hub</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track due follow-ups, generate honest drafts from your application logs, and record every outreach manually. Messages are never sent automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>{showNewForm ? 'Close' : 'Schedule Follow-up'}</span>
        </button>
      </div>

      {/* Auto-detected Applications needing follow-up */}
      {suggestedFromApps.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 rounded-lg p-4 space-y-3">
          <div className="text-xs font-semibold text-amber-800 dark:text-amber-300">
            Applications Detected Needing Follow-up ({suggestedFromApps.length})
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {suggestedFromApps.map((app) => (
              <div
                key={app.id}
                className="p-3 rounded border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-medium truncate">{app.opportunityTitle}</div>
                  <div className="text-slate-500">
                    {app.organization} · Applied {formatDateShort(app.dateApplied)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleQuickCreateFromApp(app)}
                  className="px-3 py-1.5 rounded bg-slate-900 dark:bg-blue-600 text-white font-medium whitespace-nowrap shrink-0"
                >
                  Queue Follow-up
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* New Follow-up Form */}
      {showNewForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs"
        >
          <div>
            <label className="block text-slate-500 mb-1">From Application (optional)</label>
            <select value={appId} onChange={(e) => handleSelectAppForNew(e.target.value)} className={inputClass}>
              <option value="">Select application...</option>
              {data.applications.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.opportunityTitle} ({a.organization})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Opportunity Title *</label>
            <input
              type="text"
              required
              value={opportunityTitle}
              onChange={(e) => setOpportunityTitle(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Organization</label>
            <input
              type="text"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Contact Person</label>
            <input
              type="text"
              value={contactPerson}
              onChange={(e) => setContactPerson(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Contact Email</label>
            <input
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Follow-up Date *</label>
            <input type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputClass} />
          </div>
          <div className="sm:col-span-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="px-3.5 py-2 rounded border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded bg-blue-600 text-white font-semibold">
              Save Follow-up
            </button>
          </div>
        </form>
      )}

      {/* Main Split: Queues + Draft Composer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-4">
          {renderGroup('Overdue Follow-ups', overdue, 'red')}
          {renderGroup('Due Today', dueToday, 'amber')}
          {renderGroup('Upcoming Follow-ups', upcoming, 'neutral')}
          {renderGroup('Completed Follow-ups', completed, 'emerald')}
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          {!selected ? (
            <div className="py-16 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
              <Mail className="w-6 h-6 mx-auto text-slate-400" />
              <div>Select a follow-up item on the left to review or edit its draft message, reschedule, or log completion.</div>
            </div>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                    {selected.opportunityTitle}
                  </h3>
                  <div className="text-slate-500 mt-0.5">
                    {selected.organization || 'No org'}
                    {selected.contactPerson ? ` · ${selected.contactPerson}` : ''}
                    {selected.contactEmail ? ` (${selected.contactEmail})` : ''}
                  </div>
                </div>
                <span className="font-mono text-slate-500">
                  Suggested: {formatDateShort(selected.suggestedDate)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-500 mb-1">Custom Follow-up Date</label>
                  <div className="flex gap-2">
                    <input
                      type="date"
                      value={customDate}
                      onChange={(e) => setCustomDate(e.target.value)}
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateFollowUp(selected.id, {
                          dueDate: customDate,
                          status: 'Rescheduled',
                        })
                      }
                      className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap inline-flex items-center gap-1"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Reschedule</span>
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">Quick Re-draft</label>
                  <button
                    type="button"
                    onClick={() => {
                      const linkedApp = data.applications.find((a) => a.id === selected.applicationId);
                      setDraftText(
                        linkedApp
                          ? buildDraftFromApplication(linkedApp, data.settings.userName)
                          : generateFollowUpDraft({
                              opportunityTitle: selected.opportunityTitle,
                              organization: selected.organization,
                              contactPerson: selected.contactPerson,
                              senderName: data.settings.userName,
                            }),
                      );
                    }}
                    className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Regenerate Draft from Record</span>
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-slate-500">Draft Follow-up Message (Manual Send Only)</label>
                  <button
                    type="button"
                    onClick={() => handleCopyDraft(draftText, selected.id)}
                    className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copiedId === selected.id ? 'Copied' : 'Copy Draft'}</span>
                  </button>
                </div>
                <textarea
                  rows={8}
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  className={`${inputClass} font-sans leading-relaxed`}
                />
              </div>

              <div>
                <label className="block text-slate-500 mb-1">Communication Notes / Response</label>
                <textarea
                  rows={3}
                  value={commNotes}
                  onChange={(e) => setCommNotes(e.target.value)}
                  placeholder="Record how and when you sent the message, or any reply received..."
                  className={inputClass}
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateFollowUp(selected.id, {
                      draftMessage: draftText,
                      communicationNotes: commNotes,
                    })
                  }
                  className="px-3.5 py-2 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Save Draft & Notes
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateFollowUp(selected.id, {
                      status: 'Completed',
                      draftMessage: draftText,
                      recordedMessage: draftText,
                      communicationNotes: commNotes,
                    })
                  }
                  className="px-4 py-2 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                >
                  Mark Follow-up Completed
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
