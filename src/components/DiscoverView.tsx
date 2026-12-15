import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  Loader2,
  Plus,
  Search,
  Upload,
} from 'lucide-react';
import {
  OPPORTUNITY_CATEGORIES,
  OPPORTUNITY_STATUSES,
  type Opportunity,
  type OpportunityCategory,
  type OpportunityStatus,
  type PaymentType,
  type WorkspaceData,
} from '../types.ts';
import { api } from '../lib/api.ts';
import { parseCsv } from '../lib/csv.ts';
import { calculateOpportunityScore } from '../lib/scoring.ts';
import { formatDateShort, safeExternalHref, todayStr } from '../lib/dateUtils.ts';

interface DiscoverViewProps {
  data: WorkspaceData;
  onCreateOpportunity: (payload: Partial<Opportunity> & { allowDuplicate?: boolean }) => Promise<void>;
  onBulkImport: (items: Array<Partial<Opportunity>>, skipDuplicates: boolean) => Promise<{
    created: Opportunity[];
    skipped: Array<{ title: string; reason: string }>;
  }>;
  onOpenFullModal: (prefill?: Partial<Opportunity>) => void;
  onSelectOpportunity: (opp: Opportunity) => void;
}

export const DiscoverView: React.FC<DiscoverViewProps> = ({
  data,
  onCreateOpportunity,
  onBulkImport,
  onOpenFullModal,
  onSelectOpportunity,
}) => {
  const [activeTab, setActiveTab] = useState<'browse' | 'url' | 'csv'>('browse');

  // Search & Filter states
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [orgFilter, setOrgFilter] = useState<string>('ALL');
  const [remoteFilter, setRemoteFilter] = useState<string>('ALL');
  const [paymentFilter, setPaymentFilter] = useState<string>('ALL');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [deadlineFilter, setDeadlineFilter] = useState<string>('ALL');
  const [expFilter, setExpFilter] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'deadline' | 'priority' | 'relevance'>('relevance');

  // URL Import states
  const [urlInput, setUrlInput] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [extractedDraft, setExtractedDraft] = useState<{
    originalUrl: string;
    applicationUrl: string;
    title: string;
    organization: string;
    description: string;
    experienceRequirements: string;
    countryEligibility: string;
    paymentType: PaymentType;
    paymentAmount: number | null;
    currency: string;
    deadline: string;
    location: string;
    remoteAvailability: Opportunity['remoteAvailability'];
    category: OpportunityCategory;
    requiredSkills: string[];
    extractedFields: string[];
    unverifiedFields: string[];
    warnings: string[];
    duplicate: { id: string; title: string; organization: string } | null;
  } | null>(null);
  const [savingUrlDraft, setSavingUrlDraft] = useState(false);

  // CSV Import states
  const [csvRows, setCsvRows] = useState<Array<Partial<Opportunity>>>([]);
  const [csvRawSummary, setCsvRawSummary] = useState('');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [csvResult, setCsvResult] = useState<string | null>(null);
  const [importingCsv, setImportingCsv] = useState(false);

  const organizations = useMemo(() => {
    const set = new Set<string>();
    data.opportunities.forEach((o) => {
      if (o.organization) set.add(o.organization);
    });
    return Array.from(set).sort();
  }, [data.opportunities]);

  const scoredOpportunities = useMemo(() => {
    const today = todayStr();
    return data.opportunities
      .map((opp) => ({
        opp,
        score: calculateOpportunityScore(opp, data.settings.scoringWeights, data.opportunities, data.applications),
      }))
      .filter(({ opp }) => {
        if (query.trim()) {
          const q = query.toLowerCase();
          const match =
            opp.title.toLowerCase().includes(q) ||
            opp.organization.toLowerCase().includes(q) ||
            opp.description.toLowerCase().includes(q) ||
            opp.requiredSkills.some((s) => s.toLowerCase().includes(q));
          if (!match) return false;
        }
        if (categoryFilter !== 'ALL' && opp.category !== categoryFilter) return false;
        if (orgFilter !== 'ALL' && opp.organization !== orgFilter) return false;
        if (remoteFilter !== 'ALL' && opp.remoteAvailability !== remoteFilter) return false;
        if (paymentFilter !== 'ALL' && opp.paymentType !== paymentFilter) return false;
        if (difficultyFilter !== 'ALL' && opp.difficulty !== difficultyFilter) return false;
        if (statusFilter !== 'ALL' && opp.currentStatus !== statusFilter) return false;
        if (expFilter.trim() && !opp.experienceRequirements.toLowerCase().includes(expFilter.toLowerCase())) return false;
        if (deadlineFilter === 'WITH_DEADLINE' && !opp.deadline) return false;
        if (deadlineFilter === 'UPCOMING_14') {
          if (!opp.deadline || opp.deadline < today) return false;
          const diff = (new Date(opp.deadline).getTime() - new Date(today).getTime()) / 86400000;
          if (diff > 14) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'newest') return b.opp.dateDiscovered.localeCompare(a.opp.dateDiscovered);
        if (sortBy === 'deadline') {
          if (!a.opp.deadline && !b.opp.deadline) return 0;
          if (!a.opp.deadline) return 1;
          if (!b.opp.deadline) return -1;
          return a.opp.deadline.localeCompare(b.opp.deadline);
        }
        if (sortBy === 'priority') {
          const order = { Critical: 0, High: 1, Medium: 2, Low: 3 };
          return order[a.opp.priority] - order[b.opp.priority];
        }
        return b.score.totalScore - a.score.totalScore;
      });
  }, [
    data.opportunities,
    data.applications,
    data.settings.scoringWeights,
    query,
    categoryFilter,
    orgFilter,
    remoteFilter,
    paymentFilter,
    difficultyFilter,
    statusFilter,
    deadlineFilter,
    expFilter,
    sortBy,
  ]);

  const handleUrlInspect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setExtracting(true);
    setUrlError(null);
    setExtractedDraft(null);
    try {
      const res = await api.importUrl(urlInput.trim());
      setExtractedDraft({ ...res.draft, duplicate: res.duplicate });
    } catch (err) {
      setUrlError(err instanceof Error ? err.message : 'Unable to extract metadata from URL.');
    } finally {
      setExtracting(false);
    }
  };

  const handleSaveExtractedDraft = async (allowDuplicate = false) => {
    if (!extractedDraft) return;
    setSavingUrlDraft(true);
    setUrlError(null);
    try {
      await onCreateOpportunity({
        title: extractedDraft.title || 'Untitled Opportunity',
        organization: extractedDraft.organization,
        description: extractedDraft.description,
        category: extractedDraft.category,
        originalUrl: extractedDraft.originalUrl,
        applicationUrl: extractedDraft.applicationUrl,
        discoverySource: 'URL Import',
        deadline: extractedDraft.deadline,
        location: extractedDraft.location,
        remoteAvailability: extractedDraft.remoteAvailability,
        countryEligibility: extractedDraft.countryEligibility,
        requiredSkills: extractedDraft.requiredSkills,
        experienceRequirements: extractedDraft.experienceRequirements,
        paymentType: extractedDraft.paymentType,
        paymentAmount: extractedDraft.paymentAmount,
        currency: extractedDraft.currency,
        isVerified: extractedDraft.unverifiedFields.length === 0,
        unverifiedFields: extractedDraft.unverifiedFields,
        currentStatus: 'To Research',
        allowDuplicate,
      });
      setExtractedDraft(null);
      setUrlInput('');
      setActiveTab('browse');
    } catch (err) {
      setUrlError(err instanceof Error ? err.message : 'Failed to save extracted opportunity.');
    } finally {
      setSavingUrlDraft(false);
    }
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseCsv(text);
    const mapped: Array<Partial<Opportunity>> = parsed.rows.map((r) => {
      const getVal = (...keys: string[]) => {
        for (const k of keys) {
          const found = Object.keys(r).find((rk) => rk.toLowerCase().trim() === k.toLowerCase());
          if (found && r[found]) return r[found];
        }
        return '';
      };
      const rawAmt = Number(getVal('paymentAmount', 'payment_amount', 'amount', 'pay'));
      return {
        title: getVal('title', 'name', 'role', 'opportunity'),
        organization: getVal('organization', 'company', 'platform', 'org'),
        category: (getVal('category') as OpportunityCategory) || 'Other',
        originalUrl: getVal('originalUrl', 'url', 'link'),
        applicationUrl: getVal('applicationUrl', 'apply_url', 'url', 'link'),
        deadline: getVal('deadline', 'due_date'),
        location: getVal('location'),
        remoteAvailability: (getVal('remoteAvailability', 'remote') as Opportunity['remoteAvailability']) || 'Unknown',
        countryEligibility: getVal('countryEligibility', 'eligibility'),
        paymentType: (getVal('paymentType', 'payment_type') as PaymentType) || 'Unknown',
        paymentAmount: !Number.isNaN(rawAmt) && rawAmt > 0 ? rawAmt : null,
        currency: getVal('currency') || 'USD',
        description: getVal('description', 'notes'),
        discoverySource: 'CSV Import',
        currentStatus: (getVal('currentStatus', 'status') as OpportunityStatus) || 'Discovered',
        isVerified: false,
      };
    });
    setCsvRows(mapped.filter((m) => m.title));
    setCsvRawSummary(`Parsed ${mapped.filter((m) => m.title).length} valid rows from ${file.name}`);
    setCsvResult(null);
  };

  const handleRunCsvImport = async () => {
    if (csvRows.length === 0) return;
    setImportingCsv(true);
    try {
      const res = await onBulkImport(csvRows, skipDuplicates);
      setCsvResult(`Imported ${res.created.length} opportunities. Skipped ${res.skipped.length}.`);
      setCsvRows([]);
    } catch (err) {
      setCsvResult(err instanceof Error ? err.message : 'CSV import failed.');
    } finally {
      setImportingCsv(false);
    }
  };

  const inputClass =
    'px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600';

  return (
    <div className="space-y-6">
      {/* Discovery Action Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
          <button
            type="button"
            onClick={() => setActiveTab('browse')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              activeTab === 'browse'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            Search & Filter ({scoredOpportunities.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('url')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              activeTab === 'url'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            URL Import
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('csv')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              activeTab === 'csv'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            CSV Import
          </button>
        </div>

        <button
          type="button"
          onClick={() => onOpenFullModal()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Manual Entry</span>
        </button>
      </div>

      {/* Method B: URL Import */}
      {activeTab === 'url' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-5">
          <div>
            <h2 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
              Import Opportunity from URL
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Paste a direct link to a job post, AI training platform, or ML competition. Only verifiable metadata is extracted; missing fields are explicitly marked unverified.
            </p>
          </div>

          <form onSubmit={handleUrlInspect} className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              required
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://www.kaggle.com/competitions/... or https://..."
              className="flex-1 px-3 py-2 text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={extracting}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap disabled:opacity-50"
            >
              {extracting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
              <span>{extracting ? 'Inspecting URL...' : 'Inspect URL'}</span>
            </button>
          </form>

          {urlError && (
            <div className="p-3 rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3">
              <span>{urlError}</span>
              <button
                type="button"
                onClick={() => onOpenFullModal({ originalUrl: urlInput, applicationUrl: urlInput, discoverySource: 'Manual (URL Fallback)' })}
                className="px-3 py-1.5 rounded bg-amber-700 text-white font-medium whitespace-nowrap"
              >
                Enter Manually
              </button>
            </div>
          )}

          {extractedDraft && (
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Extracted Preview · Review before saving
                  </div>
                  <h3 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100 mt-0.5">
                    {extractedDraft.title || '(Title unverified)'}
                  </h3>
                </div>
                {extractedDraft.unverifiedFields.length > 0 && (
                  <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                    Unverified fields: {extractedDraft.unverifiedFields.join(', ')}
                  </span>
                )}
              </div>

              {extractedDraft.duplicate && (
                <div className="p-3 rounded-md border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-xs text-red-900 dark:text-red-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    Potential duplicate of existing record: <strong>{extractedDraft.duplicate.title}</strong>
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-slate-500 dark:text-slate-400 block mb-1">Title</label>
                  <input
                    type="text"
                    value={extractedDraft.title}
                    onChange={(e) => setExtractedDraft({ ...extractedDraft, title: e.target.value })}
                    className={`w-full ${inputClass}`}
                  />
                </div>
                <div>
                  <label className="text-slate-500 dark:text-slate-400 block mb-1">Organization</label>
                  <input
                    type="text"
                    value={extractedDraft.organization}
                    onChange={(e) => setExtractedDraft({ ...extractedDraft, organization: e.target.value })}
                    className={`w-full ${inputClass}`}
                  />
                </div>
                <div>
                  <label className="text-slate-500 dark:text-slate-400 block mb-1">Category</label>
                  <select
                    value={extractedDraft.category}
                    onChange={(e) =>
                      setExtractedDraft({ ...extractedDraft, category: e.target.value as OpportunityCategory })
                    }
                    className={`w-full ${inputClass}`}
                  >
                    {OPPORTUNITY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-slate-500 dark:text-slate-400 block mb-1">Deadline (Unverified if blank)</label>
                  <input
                    type="date"
                    value={extractedDraft.deadline}
                    onChange={(e) => setExtractedDraft({ ...extractedDraft, deadline: e.target.value })}
                    className={`w-full ${inputClass}`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-slate-500 dark:text-slate-400 block mb-1">Description</label>
                  <textarea
                    rows={3}
                    value={extractedDraft.description}
                    onChange={(e) => setExtractedDraft({ ...extractedDraft, description: e.target.value })}
                    className={`w-full ${inputClass}`}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onOpenFullModal({ ...extractedDraft, discoverySource: 'URL Import' })}
                  className="px-3.5 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Open in Full Editor
                </button>
                <button
                  type="button"
                  disabled={savingUrlDraft}
                  onClick={() => handleSaveExtractedDraft(Boolean(extractedDraft.duplicate))}
                  className="px-4 py-2 text-xs font-semibold rounded-md bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50"
                >
                  {savingUrlDraft ? 'Saving...' : extractedDraft.duplicate ? 'Confirm & Save Duplicate' : 'Confirm & Save'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* CSV Import */}
      {activeTab === 'csv' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                Import Opportunities from CSV
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Supported columns: title, organization, category, originalUrl, applicationUrl, deadline, location, remoteAvailability, countryEligibility, paymentType, paymentAmount, currency, description, status.
              </p>
            </div>
            <FileSpreadsheet className="w-5 h-5 text-slate-400 shrink-0" />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
              <Upload className="w-4 h-4" />
              <span>Choose CSV File</span>
              <input type="file" accept=".csv,text/csv" onChange={handleCsvUpload} className="hidden" />
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={skipDuplicates}
                onChange={(e) => setSkipDuplicates(e.target.checked)}
              />
              <span>Skip duplicates automatically</span>
            </label>
          </div>

          {csvRawSummary && <div className="text-xs text-slate-600 dark:text-slate-300">{csvRawSummary}</div>}
          {csvResult && (
            <div className="p-3 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
              {csvResult}
            </div>
          )}

          {csvRows.length > 0 && (
            <div className="space-y-3">
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-md max-h-64">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-3 py-2 font-medium">Title</th>
                      <th className="px-3 py-2 font-medium">Organization</th>
                      <th className="px-3 py-2 font-medium">Category</th>
                      <th className="px-3 py-2 font-medium">Deadline</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {csvRows.slice(0, 15).map((r, i) => (
                      <tr key={i}>
                        <td className="px-3 py-2 font-medium">{r.title}</td>
                        <td className="px-3 py-2 text-slate-500">{r.organization || '—'}</td>
                        <td className="px-3 py-2 text-slate-500">{r.category || 'Other'}</td>
                        <td className="px-3 py-2 font-mono text-slate-500">{r.deadline || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button
                type="button"
                disabled={importingCsv}
                onClick={handleRunCsvImport}
                className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {importingCsv ? 'Importing...' : `Import ${csvRows.length} Rows`}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Search & Filter Results */}
      {activeTab === 'browse' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search title, organization, description, or skills..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className={inputClass}
                aria-label="Sort opportunities"
              >
                <option value="relevance">Sort: Relevance Score</option>
                <option value="newest">Sort: Newest</option>
                <option value="deadline">Sort: Deadline</option>
                <option value="priority">Sort: Priority</option>
              </select>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
              <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className={inputClass}>
                <option value="ALL">All Categories</option>
                {OPPORTUNITY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select value={orgFilter} onChange={(e) => setOrgFilter(e.target.value)} className={inputClass}>
                <option value="ALL">All Orgs</option>
                {organizations.map((org) => (
                  <option key={org} value={org}>
                    {org}
                  </option>
                ))}
              </select>

              <select value={remoteFilter} onChange={(e) => setRemoteFilter(e.target.value)} className={inputClass}>
                <option value="ALL">Any Location</option>
                <option value="Remote">Remote</option>
                <option value="Hybrid">Hybrid</option>
                <option value="On-site">On-site</option>
              </select>

              <select value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)} className={inputClass}>
                <option value="ALL">Any Payment</option>
                <option value="Hourly">Hourly</option>
                <option value="Per Task">Per Task</option>
                <option value="Monthly">Monthly</option>
                <option value="Annual Salary">Annual Salary</option>
                <option value="Fixed Contract">Fixed Contract</option>
                <option value="Prize Pool">Prize Pool</option>
                <option value="Unpaid / Learning">Unpaid</option>
              </select>

              <select value={deadlineFilter} onChange={(e) => setDeadlineFilter(e.target.value)} className={inputClass}>
                <option value="ALL">Any Deadline</option>
                <option value="UPCOMING_14">Next 14 Days</option>
                <option value="WITH_DEADLINE">Has Deadline</option>
              </select>

              <select value={difficultyFilter} onChange={(e) => setDifficultyFilter(e.target.value)} className={inputClass}>
                <option value="ALL">Any Difficulty</option>
                <option value="Entry">Entry</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
                <option value="Expert">Expert</option>
              </select>

              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={inputClass}>
                <option value="ALL">All Statuses</option>
                {OPPORTUNITY_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={expFilter}
                onChange={(e) => setExpFilter(e.target.value)}
                placeholder="Experience..."
                className={inputClass}
              />
            </div>
          </div>

          {scoredOpportunities.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-10 text-center space-y-3">
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                No opportunities match the current filters
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Add an opportunity manually, import from a URL, or upload a CSV file to start building your discovery pipeline.
              </p>
              <button
                type="button"
                onClick={() => onOpenFullModal()}
                className="px-4 py-2 rounded-md bg-blue-600 text-white text-xs font-semibold"
              >
                Add Opportunity
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {scoredOpportunities.map(({ opp, score }) => {
                const href = safeExternalHref(opp.applicationUrl || opp.originalUrl);
                return (
                  <article
                    key={opp.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-col justify-between gap-3 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2">
                            <span>{opp.category}</span>
                            <span aria-hidden="true">·</span>
                            <span>{opp.organization || 'Organization unverified'}</span>
                            <span aria-hidden="true">·</span>
                            <span>{opp.remoteAvailability}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onSelectOpportunity(opp)}
                            className="mt-1 text-left font-display font-semibold text-sm text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400"
                          >
                            {opp.title}
                          </button>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono text-sm font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                            {score.totalScore}/100
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{opp.currentStatus}</div>
                        </div>
                      </div>

                      {opp.description && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{opp.description}</p>
                      )}

                      <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span>
                          Pay:{' '}
                          {opp.paymentAmount !== null
                            ? `${opp.currency || 'USD'} ${opp.paymentAmount.toLocaleString()} (${opp.paymentType})`
                            : opp.paymentType}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          Deadline: {opp.deadline ? formatDateShort(opp.deadline) : 'Unverified'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Eligibility: {opp.eligibilityStatus}</span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-500 dark:text-slate-400 truncate">
                        {score.summaryReasons[0]}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        {href && (
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-blue-600"
                          >
                            <span>Link</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => onSelectOpportunity(opp)}
                          className="font-medium text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          Inspect
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
