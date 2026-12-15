import React, { useState } from 'react';
import { CalendarPlus, ExternalLink, MessageSquarePlus, Plus, Trash2, X } from 'lucide-react';
import type {
  Application,
  ApplicationInteraction,
  ApplicationStatus,
  Opportunity,
  WorkspaceData,
} from '../types.ts';
import { formatDateShort, safeExternalHref, todayStr } from '../lib/dateUtils.ts';
import { suggestFollowUpDate } from '../lib/followUpHelper.ts';

interface ApplicationsViewProps {
  data: WorkspaceData;
  prefillOpportunity: Opportunity | null;
  onClearPrefill: () => void;
  onCreateApplication: (payload: Partial<Application>) => Promise<void>;
  onUpdateApplication: (
    id: string,
    patch: Partial<Application> & { newInteraction?: ApplicationInteraction },
  ) => Promise<void>;
  onDeleteApplication: (id: string) => Promise<void>;
  onScheduleFollowUpFromApp: (app: Application) => Promise<void>;
}

const APP_STATUSES: ApplicationStatus[] = [
  'Drafting',
  'Submitted',
  'Under Review',
  'Assessment Invited',
  'Assessment Completed',
  'Interview Scheduled',
  'Interview Completed',
  'Offer / Accepted',
  'Rejected',
  'Withdrawn',
  'No Response',
];

export const ApplicationsView: React.FC<ApplicationsViewProps> = ({
  data,
  prefillOpportunity,
  onClearPrefill,
  onCreateApplication,
  onUpdateApplication,
  onDeleteApplication,
  onScheduleFollowUpFromApp,
}) => {
  const [showForm, setShowForm] = useState(Boolean(prefillOpportunity));
  const [selectedApp, setSelectedApp] = useState<Application | null>(null);

  // Create form state
  const [opportunityId, setOpportunityId] = useState(prefillOpportunity?.id ?? '');
  const [opportunityTitle, setOpportunityTitle] = useState(prefillOpportunity?.title ?? '');
  const [organization, setOrganization] = useState(prefillOpportunity?.organization ?? '');
  const [applicationUrl, setApplicationUrl] = useState(
    prefillOpportunity?.applicationUrl || prefillOpportunity?.originalUrl || '',
  );
  const [dateApplied, setDateApplied] = useState(todayStr());
  const [applicationMethod, setApplicationMethod] = useState('Online Portal');
  const [resumeVersion, setResumeVersion] = useState('');
  const [coverLetterSummary, setCoverLetterSummary] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [applicationStatus, setApplicationStatus] = useState<ApplicationStatus>('Submitted');
  const [assessmentRequirements, setAssessmentRequirements] = useState('');
  const [nextFollowUpDate, setNextFollowUpDate] = useState(
    suggestFollowUpDate(todayStr(), prefillOpportunity?.category, data.settings.defaultFollowUpDays),
  );
  const [personalNotes, setPersonalNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Interaction logger state
  const [interactionType, setInteractionType] = useState<ApplicationInteraction['type']>('Note');
  const [interactionSummary, setInteractionSummary] = useState('');
  const [interactionDetails, setInteractionDetails] = useState('');
  const [newInterviewDate, setNewInterviewDate] = useState('');

  const handleLinkOppChange = (id: string) => {
    setOpportunityId(id);
    const found = data.opportunities.find((o) => o.id === id);
    if (found) {
      setOpportunityTitle(found.title);
      setOrganization(found.organization);
      setApplicationUrl(found.applicationUrl || found.originalUrl);
      setNextFollowUpDate(suggestFollowUpDate(dateApplied, found.category, data.settings.defaultFollowUpDays));
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opportunityTitle.trim()) return;
    setSaving(true);
    try {
      await onCreateApplication({
        opportunityId,
        opportunityTitle: opportunityTitle.trim(),
        organization: organization.trim(),
        applicationUrl: applicationUrl.trim(),
        dateApplied,
        applicationMethod: applicationMethod.trim(),
        resumeVersion: resumeVersion.trim(),
        coverLetterSummary: coverLetterSummary.trim(),
        contactPerson: contactPerson.trim(),
        contactEmail: contactEmail.trim(),
        applicationStatus,
        assessmentRequirements: assessmentRequirements.trim(),
        nextFollowUpDate,
        personalNotes: personalNotes.trim(),
      });
      setShowForm(false);
      onClearPrefill();
      setOpportunityId('');
      setOpportunityTitle('');
      setOrganization('');
      setApplicationUrl('');
      setResumeVersion('');
      setCoverLetterSummary('');
      setContactPerson('');
      setContactEmail('');
      setAssessmentRequirements('');
      setPersonalNotes('');
    } finally {
      setSaving(false);
    }
  };

  const activeApp = selectedApp ? data.applications.find((a) => a.id === selectedApp.id) ?? selectedApp : null;

  const handleAddInteraction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeApp || !interactionSummary.trim()) return;
    await onUpdateApplication(activeApp.id, {
      lastCommunicationDate: todayStr(),
      newInteraction: {
        id: `int_${Date.now()}`,
        timestamp: new Date().toISOString(),
        type: interactionType,
        summary: interactionSummary.trim(),
        details: interactionDetails.trim(),
      },
    });
    setInteractionSummary('');
    setInteractionDetails('');
  };

  const handleAddInterviewDate = async () => {
    if (!activeApp || !newInterviewDate) return;
    const updatedDates = [...activeApp.interviewDates, newInterviewDate];
    await onUpdateApplication(activeApp.id, {
      interviewDates: updatedDates,
      applicationStatus: 'Interview Scheduled',
      newInteraction: {
        id: `int_${Date.now()}`,
        timestamp: new Date().toISOString(),
        type: 'Interview',
        summary: `Interview scheduled for ${newInterviewDate}`,
        details: 'Added interview date to application record.',
      },
    });
    setNewInterviewDate('');
  };

  const inputClass =
    'w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600';

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
            Application Tracker ({data.applications.length})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Log every submission, resume version, assessment, interview, and communication timeline.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>{showForm ? 'Close Form' : 'Log Application'}</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4"
        >
          <h3 className="font-display font-semibold text-sm">Record New Application</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block text-slate-500 mb-1">Link Existing Opportunity</label>
              <select
                value={opportunityId}
                onChange={(e) => handleLinkOppChange(e.target.value)}
                className={inputClass}
              >
                <option value="">Standalone / Select opportunity...</option>
                {data.opportunities.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.title} ({o.organization || 'No org'})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Opportunity / Role Title *</label>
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
              <label className="block text-slate-500 mb-1">Application URL</label>
              <input
                type="url"
                value={applicationUrl}
                onChange={(e) => setApplicationUrl(e.target.value)}
                placeholder="https://..."
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Date Applied</label>
              <input type="date" value={dateApplied} onChange={(e) => setDateApplied(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Application Method</label>
              <input
                type="text"
                value={applicationMethod}
                onChange={(e) => setApplicationMethod(e.target.value)}
                placeholder="Online Portal, Email, Referral..."
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Resume / Portfolio Version Used</label>
              <input
                type="text"
                value={resumeVersion}
                onChange={(e) => setResumeVersion(e.target.value)}
                placeholder="e.g., ML-Resume-v3.2"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Application Status</label>
              <select
                value={applicationStatus}
                onChange={(e) => setApplicationStatus(e.target.value as ApplicationStatus)}
                className={inputClass}
              >
                {APP_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Next Follow-up Date</label>
              <input
                type="date"
                value={nextFollowUpDate}
                onChange={(e) => setNextFollowUpDate(e.target.value)}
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
              <label className="block text-slate-500 mb-1">Assessment Requirements</label>
              <input
                type="text"
                value={assessmentRequirements}
                onChange={(e) => setAssessmentRequirements(e.target.value)}
                placeholder="Coding eval, rubric test, take-home..."
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-slate-500 mb-1">Cover Letter / Response Submitted</label>
              <textarea
                rows={2}
                value={coverLetterSummary}
                onChange={(e) => setCoverLetterSummary(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-slate-500 mb-1">Personal Notes</label>
              <textarea
                rows={2}
                value={personalNotes}
                onChange={(e) => setPersonalNotes(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                onClearPrefill();
              }}
              className="px-3.5 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Application'}
            </button>
          </div>
        </form>
      )}

      {data.applications.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-10 text-center space-y-3">
          <div className="text-sm font-medium">No applications logged yet</div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Log an application when you submit a form or complete an onboarding assessment to preserve a permanent timeline.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400">
                  <th className="px-4 py-2.5 font-medium">Opportunity</th>
                  <th className="px-4 py-2.5 font-medium">Applied</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Resume / Method</th>
                  <th className="px-4 py-2.5 font-medium">Next Follow-up</th>
                  <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.applications.map((app) => (
                  <tr key={app.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setSelectedApp(app)}
                        className="font-medium text-slate-900 dark:text-slate-100 hover:text-blue-600 text-left"
                      >
                        {app.opportunityTitle}
                      </button>
                      <div className="text-[11px] text-slate-500">{app.organization || '—'}</div>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                      {formatDateShort(app.dateApplied)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <select
                        value={app.applicationStatus}
                        onChange={(e) =>
                          onUpdateApplication(app.id, {
                            applicationStatus: e.target.value as ApplicationStatus,
                          })
                        }
                        className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        {APP_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {app.resumeVersion || app.applicationMethod}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                      {app.nextFollowUpDate ? formatDateShort(app.nextFollowUpDate) : '—'}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onScheduleFollowUpFromApp(app)}
                          className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                          title="Create follow-up task"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          <span>Follow-up</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedApp(app)}
                          className="text-slate-600 dark:text-slate-300 hover:text-blue-600"
                        >
                          Timeline
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteApplication(app.id)}
                          className="text-slate-400 hover:text-red-600"
                          aria-label="Delete application"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Application Detail & Interaction Timeline Drawer */}
      {activeApp && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50">
          <div className="w-full max-w-xl bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-slate-500 font-mono">
                  Applied {formatDateShort(activeApp.dateApplied)} · {activeApp.applicationMethod}
                </div>
                <h3 className="font-display font-semibold text-lg mt-1">{activeApp.opportunityTitle}</h3>
                <div className="text-xs text-slate-500">{activeApp.organization}</div>
              </div>
              <button type="button" onClick={() => setSelectedApp(null)} className="p-1 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs border border-slate-200 dark:border-slate-800 rounded-lg p-4">
              <div>
                <div className="text-slate-400">Status</div>
                <div className="font-medium mt-0.5">{activeApp.applicationStatus}</div>
              </div>
              <div>
                <div className="text-slate-400">Resume / Portfolio</div>
                <div className="font-medium mt-0.5">{activeApp.resumeVersion || '—'}</div>
              </div>
              <div>
                <div className="text-slate-400">Contact</div>
                <div className="font-medium mt-0.5">
                  {activeApp.contactPerson || '—'} {activeApp.contactEmail ? `(${activeApp.contactEmail})` : ''}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Last Communication</div>
                <div className="font-mono mt-0.5">{formatDateShort(activeApp.lastCommunicationDate)}</div>
              </div>
              <div className="col-span-2">
                <div className="text-slate-400">Assessment Requirements</div>
                <div className="mt-0.5">{activeApp.assessmentRequirements || 'None recorded'}</div>
              </div>
              <div className="col-span-2">
                <div className="text-slate-400">Outcome</div>
                <input
                  type="text"
                  defaultValue={activeApp.outcome}
                  onBlur={(e) => {
                    if (e.target.value !== activeApp.outcome) {
                      onUpdateApplication(activeApp.id, { outcome: e.target.value });
                    }
                  }}
                  placeholder="Record final outcome or feedback..."
                  className="mt-1 w-full px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              {safeExternalHref(activeApp.applicationUrl) && (
                <div className="col-span-2">
                  <a
                    href={safeExternalHref(activeApp.applicationUrl)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    <span>Open Application Link</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>

            {/* Schedule Interview Date */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-2 text-xs">
              <div className="font-semibold">Interview Dates</div>
              {activeApp.interviewDates.length > 0 && (
                <div className="font-mono text-slate-600 dark:text-slate-300">
                  {activeApp.interviewDates.join(' · ')}
                </div>
              )}
              <div className="flex gap-2">
                <input
                  type="date"
                  value={newInterviewDate}
                  onChange={(e) => setNewInterviewDate(e.target.value)}
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={handleAddInterviewDate}
                  className="px-3 py-1.5 rounded bg-slate-900 dark:bg-blue-600 text-white font-medium whitespace-nowrap"
                >
                  Add Interview
                </button>
              </div>
            </div>

            {/* Log New Interaction */}
            <form
              onSubmit={handleAddInteraction}
              className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3 text-xs"
            >
              <div className="font-semibold flex items-center gap-1.5">
                <MessageSquarePlus className="w-4 h-4" />
                <span>Log Interaction</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={interactionType}
                  onChange={(e) => setInteractionType(e.target.value as ApplicationInteraction['type'])}
                  className={inputClass}
                >
                  <option value="Note">Note</option>
                  <option value="Email">Email</option>
                  <option value="Follow-up">Follow-up</option>
                  <option value="Assessment">Assessment</option>
                  <option value="Interview">Interview</option>
                </select>
                <input
                  type="text"
                  required
                  value={interactionSummary}
                  onChange={(e) => setInteractionSummary(e.target.value)}
                  placeholder="Summary (e.g., Completed coding screen)"
                  className={`col-span-2 ${inputClass}`}
                />
              </div>
              <textarea
                rows={2}
                value={interactionDetails}
                onChange={(e) => setInteractionDetails(e.target.value)}
                placeholder="Details, questions asked, or next steps..."
                className={inputClass}
              />
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded bg-blue-600 text-white font-semibold hover:bg-blue-700"
              >
                Add to Timeline
              </button>
            </form>

            {/* Timeline */}
            <div className="space-y-2">
              <div className="text-xs font-semibold">Application Timeline</div>
              <ul className="space-y-2">
                {activeApp.timeline.map((item) => (
                  <li
                    key={item.id}
                    className="p-3 rounded-md border border-slate-100 dark:border-slate-800 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between text-slate-500">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {item.type} · {item.summary}
                      </span>
                      <span className="font-mono text-[11px]">{item.timestamp.slice(0, 16).replace('T', ' ')}</span>
                    </div>
                    {item.details && <div className="text-slate-600 dark:text-slate-300">{item.details}</div>}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
