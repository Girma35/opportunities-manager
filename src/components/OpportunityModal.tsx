import React, { useState } from 'react';
import { AlertTriangle, Link2, Loader2, X } from 'lucide-react';
import {
  OPPORTUNITY_CATEGORIES,
  OPPORTUNITY_STATUSES,
  type DifficultyLevel,
  type EligibilityStatus,
  type Opportunity,
  type OpportunityCategory,
  type OpportunityStatus,
  type PaymentType,
  type PriorityLevel,
  type RemoteAvailability,
} from '../types.ts';
import { api } from '../lib/api.ts';
import { todayStr } from '../lib/dateUtils.ts';

interface OpportunityModalProps {
  initialOpportunity?: Partial<Opportunity>;
  mode: 'create' | 'edit';
  onClose: () => void;
  onSave: (payload: Partial<Opportunity> & { allowDuplicate?: boolean; activityNote?: string }) => Promise<void>;
}

export const OpportunityModal: React.FC<OpportunityModalProps> = ({
  initialOpportunity,
  mode,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState(initialOpportunity?.title ?? '');
  const [organization, setOrganization] = useState(initialOpportunity?.organization ?? '');
  const [category, setCategory] = useState<OpportunityCategory>(initialOpportunity?.category ?? 'AI Training');
  const [subcategory, setSubcategory] = useState(initialOpportunity?.subcategory ?? '');
  const [originalUrl, setOriginalUrl] = useState(initialOpportunity?.originalUrl ?? '');
  const [applicationUrl, setApplicationUrl] = useState(initialOpportunity?.applicationUrl ?? '');
  const [discoverySource, setDiscoverySource] = useState(initialOpportunity?.discoverySource ?? 'Manual');
  const [dateDiscovered, setDateDiscovered] = useState(initialOpportunity?.dateDiscovered ?? todayStr());
  const [deadline, setDeadline] = useState(initialOpportunity?.deadline ?? '');
  const [location, setLocation] = useState(initialOpportunity?.location ?? '');
  const [remoteAvailability, setRemoteAvailability] = useState<RemoteAvailability>(
    initialOpportunity?.remoteAvailability ?? 'Remote',
  );
  const [countryEligibility, setCountryEligibility] = useState(initialOpportunity?.countryEligibility ?? '');
  const [skillsText, setSkillsText] = useState((initialOpportunity?.requiredSkills ?? []).join(', '));
  const [experienceRequirements, setExperienceRequirements] = useState(
    initialOpportunity?.experienceRequirements ?? '',
  );
  const [paymentType, setPaymentType] = useState<PaymentType>(initialOpportunity?.paymentType ?? 'Unknown');
  const [paymentAmount, setPaymentAmount] = useState(
    initialOpportunity?.paymentAmount !== null && initialOpportunity?.paymentAmount !== undefined
      ? String(initialOpportunity.paymentAmount)
      : '',
  );
  const [currency, setCurrency] = useState(initialOpportunity?.currency ?? 'USD');
  const [estimatedDuration, setEstimatedDuration] = useState(initialOpportunity?.estimatedDuration ?? '');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(initialOpportunity?.difficulty ?? 'Unknown');
  const [competitionPrize, setCompetitionPrize] = useState(initialOpportunity?.competitionPrize ?? '');
  const [priority, setPriority] = useState<PriorityLevel>(initialOpportunity?.priority ?? 'Medium');
  const [eligibilityStatus, setEligibilityStatus] = useState<EligibilityStatus>(
    initialOpportunity?.eligibilityStatus ?? 'Needs Verification',
  );
  const [currentStatus, setCurrentStatus] = useState<OpportunityStatus>(
    initialOpportunity?.currentStatus ?? 'Discovered',
  );
  const [nextAction, setNextAction] = useState(initialOpportunity?.nextAction ?? '');
  const [nextActionDate, setNextActionDate] = useState(initialOpportunity?.nextActionDate ?? '');
  const [followUpDate, setFollowUpDate] = useState(initialOpportunity?.followUpDate ?? '');
  const [description, setDescription] = useState(initialOpportunity?.description ?? '');
  const [personalNotes, setPersonalNotes] = useState(initialOpportunity?.personalNotes ?? '');
  const [manualScore, setManualScore] = useState(
    initialOpportunity?.personalRelevanceScore !== null &&
      initialOpportunity?.personalRelevanceScore !== undefined
      ? String(initialOpportunity.personalRelevanceScore)
      : '',
  );
  const [unverifiedFields, setUnverifiedFields] = useState<string[]>(initialOpportunity?.unverifiedFields ?? []);
  const [showAllFields, setShowAllFields] = useState(mode === 'edit' || Boolean(initialOpportunity?.originalUrl));

  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [duplicateConflict, setDuplicateConflict] = useState<{ id: string; title: string; organization: string } | null>(
    null,
  );
  const [activityNote, setActivityNote] = useState('');

  const handleExtractUrl = async () => {
    if (!originalUrl.trim()) {
      setError('Enter a URL to inspect first.');
      return;
    }
    setExtracting(true);
    setError(null);
    setDuplicateConflict(null);
    try {
      const res = await api.importUrl(originalUrl.trim());
      const d = res.draft;
      if (d.title && !title) setTitle(d.title);
      if (d.organization && !organization) setOrganization(d.organization);
      if (d.description && !description) setDescription(d.description);
      if (d.applicationUrl && !applicationUrl) setApplicationUrl(d.applicationUrl);
      if (d.deadline && !deadline) setDeadline(d.deadline);
      if (d.location && !location) setLocation(d.location);
      if (d.remoteAvailability !== 'Unknown') setRemoteAvailability(d.remoteAvailability);
      if (d.countryEligibility && !countryEligibility) setCountryEligibility(d.countryEligibility);
      if (d.paymentType !== 'Unknown') setPaymentType(d.paymentType);
      if (d.paymentAmount !== null) setPaymentAmount(String(d.paymentAmount));
      if (d.currency) setCurrency(d.currency);
      if (d.experienceRequirements && !experienceRequirements) setExperienceRequirements(d.experienceRequirements);
      if (d.requiredSkills.length > 0 && !skillsText) setSkillsText(d.requiredSkills.join(', '));
      if (d.category !== 'Other') setCategory(d.category);
      setDiscoverySource('URL Import');
      setUnverifiedFields(d.unverifiedFields);
      setShowAllFields(true);
      if (res.duplicate) {
        setDuplicateConflict(res.duplicate);
      }
      if (d.warnings.length > 0) {
        setError(d.warnings[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to extract metadata from URL.');
    } finally {
      setExtracting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent, forceAllowDuplicate = false) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Title is required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const parsedAmount = paymentAmount.trim() !== '' ? Number(paymentAmount) : null;
      const parsedManualScore = manualScore.trim() !== '' ? Number(manualScore) : null;
      await onSave({
        title: title.trim(),
        organization: organization.trim(),
        category,
        subcategory: subcategory.trim(),
        originalUrl: originalUrl.trim(),
        applicationUrl: applicationUrl.trim() || originalUrl.trim(),
        discoverySource: discoverySource.trim() || 'Manual',
        dateDiscovered,
        deadline,
        location: location.trim(),
        remoteAvailability,
        countryEligibility: countryEligibility.trim(),
        requiredSkills: skillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        experienceRequirements: experienceRequirements.trim(),
        paymentType,
        paymentAmount: parsedAmount !== null && !Number.isNaN(parsedAmount) ? parsedAmount : null,
        currency: currency.trim() || 'USD',
        estimatedDuration: estimatedDuration.trim(),
        difficulty,
        competitionPrize: competitionPrize.trim(),
        priority,
        personalRelevanceScore:
          parsedManualScore !== null && !Number.isNaN(parsedManualScore) ? parsedManualScore : null,
        eligibilityStatus,
        currentStatus,
        nextAction: nextAction.trim(),
        nextActionDate,
        followUpDate,
        description: description.trim(),
        personalNotes: personalNotes.trim(),
        isVerified: unverifiedFields.length === 0,
        unverifiedFields,
        allowDuplicate: forceAllowDuplicate,
        activityNote: activityNote.trim() || undefined,
      });
      onClose();
    } catch (err) {
      const typedErr = err as Error & { status?: number; duplicate?: { id: string; title: string; organization: string } };
      if (typedErr.status === 409 && typedErr.duplicate) {
        setDuplicateConflict(typedErr.duplicate);
      }
      setError(typedErr.message || 'Failed to save opportunity.');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full px-3 py-2 text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600';
  const labelClass = 'block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg w-full max-w-3xl max-h-[90vh] flex flex-col shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
              {mode === 'create' ? 'Add Opportunity' : 'Edit Opportunity'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Enter just the essentials or expand all fields. Missing fields remain unverified unless confirmed.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => handleSubmit(e, false)} className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {duplicateConflict && (
            <div className="p-3 rounded-md border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-xs text-red-900 dark:text-red-200 flex flex-wrap items-center justify-between gap-2">
              <span>
                Duplicate match: <strong>{duplicateConflict.title}</strong> ({duplicateConflict.organization || 'No org'})
              </span>
              <button
                type="button"
                onClick={(e) => handleSubmit(e, true)}
                className="px-2.5 py-1 rounded bg-red-600 text-white font-medium hover:bg-red-700"
              >
                Save Anyway
              </button>
            </div>
          )}

          {/* Quick URL Import Bar */}
          {mode === 'create' && (
            <div className="p-3 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
              <label className={labelClass}>Paste URL to auto-extract verified page metadata (optional)</label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={originalUrl}
                  onChange={(e) => setOriginalUrl(e.target.value)}
                  placeholder="https://..."
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={handleExtractUrl}
                  disabled={extracting}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  {extracting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Link2 className="w-3.5 h-3.5" />}
                  <span>{extracting ? 'Extracting...' : 'Extract'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Core Quick Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className={labelClass}>Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., AI Coding Model Evaluator, Kaggle LLM Science Exam, ML Engineer"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Organization / Platform</label>
              <input
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder="e.g., Outlier, DataAnnotation, Kaggle, Anthropic"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as OpportunityCategory)}
                className={inputClass}
              >
                {OPPORTUNITY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass}>Status</label>
              <select
                value={currentStatus}
                onChange={(e) => setCurrentStatus(e.target.value as OpportunityStatus)}
                className={inputClass}
              >
                {OPPORTUNITY_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass}>Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className={inputClass}
              >
                {(['Critical', 'High', 'Medium', 'Low'] as PriorityLevel[]).map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass}>Deadline</label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Eligibility Status</label>
              <select
                value={eligibilityStatus}
                onChange={(e) => setEligibilityStatus(e.target.value as EligibilityStatus)}
                className={inputClass}
              >
                {(['Eligible', 'Likely Eligible', 'Needs Verification', 'Ineligible', 'Unknown'] as EligibilityStatus[]).map(
                  (el) => (
                    <option key={el} value={el}>
                      {el}
                    </option>
                  ),
                )}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => setShowAllFields((v) => !v)}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              {showAllFields ? 'Hide extended fields' : 'Show all opportunity fields (payment, skills, next action, URLs)'}
            </button>
          </div>

          {showAllFields && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div>
                <label className={labelClass}>Subcategory</label>
                <input
                  type="text"
                  value={subcategory}
                  onChange={(e) => setSubcategory(e.target.value)}
                  placeholder="e.g., RLHF, Tabular ML, Evaluation"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Discovery Source</label>
                <input
                  type="text"
                  value={discoverySource}
                  onChange={(e) => setDiscoverySource(e.target.value)}
                  placeholder="Manual, URL Import, LinkedIn, Kaggle..."
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Original URL</label>
                <input
                  type="url"
                  value={originalUrl}
                  onChange={(e) => setOriginalUrl(e.target.value)}
                  placeholder="https://..."
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Application URL</label>
                <input
                  type="url"
                  value={applicationUrl}
                  onChange={(e) => setApplicationUrl(e.target.value)}
                  placeholder="https://..."
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Location</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Global, US, EU..."
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Remote Availability</label>
                <select
                  value={remoteAvailability}
                  onChange={(e) => setRemoteAvailability(e.target.value as RemoteAvailability)}
                  className={inputClass}
                >
                  {(['Remote', 'Hybrid', 'On-site', 'Unknown'] as RemoteAvailability[]).map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Country Eligibility</label>
                <input
                  type="text"
                  value={countryEligibility}
                  onChange={(e) => setCountryEligibility(e.target.value)}
                  placeholder="e.g., Worldwide, US/UK/CA/EU"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Date Discovered</label>
                <input
                  type="date"
                  value={dateDiscovered}
                  onChange={(e) => setDateDiscovered(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Payment Type</label>
                <select
                  value={paymentType}
                  onChange={(e) => setPaymentType(e.target.value as PaymentType)}
                  className={inputClass}
                >
                  {(
                    [
                      'Hourly',
                      'Per Task',
                      'Monthly',
                      'Annual Salary',
                      'Fixed Contract',
                      'Prize Pool',
                      'Unpaid / Learning',
                      'Unknown',
                    ] as PaymentType[]
                  ).map((pt) => (
                    <option key={pt} value={pt}>
                      {pt}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className={labelClass}>Payment Amount</label>
                  <input
                    type="number"
                    step="any"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    placeholder="e.g., 35"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Currency</label>
                  <input
                    type="text"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    placeholder="USD"
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Estimated Duration</label>
                <input
                  type="text"
                  value={estimatedDuration}
                  onChange={(e) => setEstimatedDuration(e.target.value)}
                  placeholder="e.g., 10-20 hrs/wk, 3 months"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                  className={inputClass}
                >
                  {(['Entry', 'Intermediate', 'Advanced', 'Expert', 'Unknown'] as DifficultyLevel[]).map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Competition Prize (if applicable)</label>
                <input
                  type="text"
                  value={competitionPrize}
                  onChange={(e) => setCompetitionPrize(e.target.value)}
                  placeholder="e.g., $50,000 total prize pool"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Manual Score Override (0–100, optional)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={manualScore}
                  onChange={(e) => setManualScore(e.target.value)}
                  placeholder="Leave blank for auto-score"
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Required Skills (comma-separated)</label>
                <input
                  type="text"
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  placeholder="Python, PyTorch, LLM Evaluation, SQL"
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Experience Requirements</label>
                <input
                  type="text"
                  value={experienceRequirements}
                  onChange={(e) => setExperienceRequirements(e.target.value)}
                  placeholder="e.g., Strong Python coding + assessment test"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Next Action</label>
                <input
                  type="text"
                  value={nextAction}
                  onChange={(e) => setNextAction(e.target.value)}
                  placeholder="Verify country eligibility & take assessment"
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={labelClass}>Next Action Date</label>
                  <input
                    type="date"
                    value={nextActionDate}
                    onChange={(e) => setNextActionDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Follow-up Date</label>
                  <input
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Personal Notes</label>
                <textarea
                  rows={2}
                  value={personalNotes}
                  onChange={(e) => setPersonalNotes(e.target.value)}
                  className={inputClass}
                />
              </div>
              {mode === 'edit' && (
                <div className="sm:col-span-2">
                  <label className={labelClass}>Activity Log Note (optional)</label>
                  <input
                    type="text"
                    value={activityNote}
                    onChange={(e) => setActivityNote(e.target.value)}
                    placeholder="Reason for edit or status update..."
                    className={inputClass}
                  />
                </div>
              )}
            </div>
          )}

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold rounded-md bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50"
            >
              {saving ? 'Saving...' : mode === 'create' ? 'Save Opportunity' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
