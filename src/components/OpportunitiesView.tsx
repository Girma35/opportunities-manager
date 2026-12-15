import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, History, Send, Trash2, X } from 'lucide-react';
import {
  OPPORTUNITY_CATEGORIES,
  OPPORTUNITY_STATUSES,
  type Opportunity,
  type OpportunityStatus,
  type WorkspaceData,
} from '../types.ts';
import { calculateOpportunityScore } from '../lib/scoring.ts';
import { formatDateShort, safeExternalHref } from '../lib/dateUtils.ts';

interface OpportunitiesViewProps {
  data: WorkspaceData;
  selectedOpportunity: Opportunity | null;
  onSelectOpportunity: (opp: Opportunity | null) => void;
  onUpdateOpportunity: (id: string, patch: Partial<Opportunity> & { activityNote?: string }) => Promise<void>;
  onDeleteOpportunity: (id: string) => Promise<void>;
  onEditOpportunity: (opp: Opportunity) => void;
  onCreateApplicationFromOpp: (opp: Opportunity) => void;
  onOpenNewOpportunity: () => void;
}

const PAGE_SIZE = 15;

export const OpportunitiesView: React.FC<OpportunitiesViewProps> = ({
  data,
  selectedOpportunity,
  onSelectOpportunity,
  onUpdateOpportunity,
  onDeleteOpportunity,
  onEditOpportunity,
  onCreateApplicationFromOpp,
  onOpenNewOpportunity,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    return data.opportunities
      .map((o) => ({
        opp: o,
        score: calculateOpportunityScore(o, data.settings.scoringWeights, data.opportunities, data.applications),
      }))
      .filter(({ opp }) => {
        if (search.trim()) {
          const q = search.toLowerCase();
          if (
            !opp.title.toLowerCase().includes(q) &&
            !opp.organization.toLowerCase().includes(q) &&
            !opp.id.toLowerCase().includes(q)
          ) {
            return false;
          }
        }
        if (statusFilter !== 'ALL' && opp.currentStatus !== statusFilter) return false;
        if (categoryFilter !== 'ALL' && opp.category !== categoryFilter) return false;
        return true;
      });
  }, [data.opportunities, data.applications, data.settings.scoringWeights, search, statusFilter, categoryFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const activeOpp = selectedOpportunity
    ? data.opportunities.find((o) => o.id === selectedOpportunity.id) ?? selectedOpportunity
    : null;
  const activeScore = activeOpp
    ? calculateOpportunityScore(activeOpp, data.settings.scoringWeights, data.opportunities, data.applications)
    : null;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Filter by title, org, or ID..."
            className="w-full sm:w-64 px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="ALL">All Categories</option>
            {OPPORTUNITY_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          >
            <option value="ALL">All Statuses</option>
            {OPPORTUNITY_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
          {filtered.length} records
        </div>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-10 text-center space-y-3">
          <div className="text-sm font-medium">No opportunities recorded yet</div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track AI training platforms, ML competitions, technical contracts, and jobs in one place.
          </p>
          <button
            type="button"
            onClick={onOpenNewOpportunity}
            className="px-4 py-2 rounded-md bg-blue-600 text-white text-xs font-semibold"
          >
            Add First Opportunity
          </button>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="px-4 py-2.5">Opportunity</th>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Eligibility</th>
                  <th className="px-4 py-2.5">Deadline</th>
                  <th className="px-4 py-2.5 text-right">Score</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {pageItems.map(({ opp, score }) => (
                  <tr
                    key={opp.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-4 py-3 max-w-xs">
                      <button
                        type="button"
                        onClick={() => onSelectOpportunity(opp)}
                        className="text-left font-medium text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 block truncate"
                      >
                        {opp.title}
                      </button>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {opp.organization || 'Unverified org'} · {opp.priority}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">{opp.category}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <select
                        value={opp.currentStatus}
                        onChange={(e) =>
                          onUpdateOpportunity(opp.id, {
                            currentStatus: e.target.value as OpportunityStatus,
                          })
                        }
                        className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                        aria-label={`Change status for ${opp.title}`}
                      >
                        {OPPORTUNITY_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {opp.eligibilityStatus}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {opp.deadline ? formatDateShort(opp.deadline) : '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-right font-mono font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                      {score.totalScore}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onEditOpportunity(opp)}
                          className="text-slate-600 dark:text-slate-300 hover:text-blue-600"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteOpportunity(opp.id)}
                          className="text-slate-400 hover:text-red-600"
                          aria-label={`Delete ${opp.title}`}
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

          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span className="font-mono tabular-nums">
                Page {safePage} of {totalPages}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Detail Slide-Over Drawer */}
      {activeOpp && activeScore && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50">
          <div className="w-full max-w-xl bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full overflow-y-auto p-6 space-y-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  {activeOpp.id} · {activeOpp.category}
                </div>
                <h2 className="font-display font-semibold text-lg text-slate-900 dark:text-slate-100 mt-1">
                  {activeOpp.title}
                </h2>
                <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {activeOpp.organization || 'Organization unverified'} · {activeOpp.remoteAvailability}
                  {activeOpp.location ? ` (${activeOpp.location})` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectOpportunity(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onEditOpportunity(activeOpp)}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Edit Fields
              </button>
              <button
                type="button"
                onClick={() => onCreateApplicationFromOpp(activeOpp)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-blue-600 text-white hover:bg-blue-700"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Log Application</span>
              </button>
              {safeExternalHref(activeOpp.applicationUrl || activeOpp.originalUrl) && (
                <a
                  href={safeExternalHref(activeOpp.applicationUrl || activeOpp.originalUrl)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <span>Open URL</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            {/* Transparent Scoring Breakdown */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Opportunity Evaluation Score
                </span>
                <span className="font-mono text-base font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                  {activeScore.totalScore}/100 {activeScore.isManualOverride ? '(Manual)' : ''}
                </span>
              </div>
              <div className="space-y-2">
                {activeScore.factors.map((f) => (
                  <div key={f.key} className="text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {f.label} <span className="text-slate-400 font-mono">({f.weight}%)</span>
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {f.rawScore}/100
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{f.reason}</div>
                  </div>
                ))}
              </div>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                <strong>Acceptance Probability:</strong> {activeScore.acceptanceEstimate}
              </div>
            </div>

            {/* Metadata Grid */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-slate-400">Status</div>
                <div className="font-medium mt-0.5">{activeOpp.currentStatus}</div>
              </div>
              <div>
                <div className="text-slate-400">Eligibility</div>
                <div className="font-medium mt-0.5">{activeOpp.eligibilityStatus}</div>
              </div>
              <div>
                <div className="text-slate-400">Payment</div>
                <div className="font-medium mt-0.5">
                  {activeOpp.paymentAmount !== null
                    ? `${activeOpp.currency} ${activeOpp.paymentAmount} (${activeOpp.paymentType})`
                    : activeOpp.paymentType}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Deadline</div>
                <div className="font-mono mt-0.5">{activeOpp.deadline ? formatDateShort(activeOpp.deadline) : 'Unverified'}</div>
              </div>
              <div>
                <div className="text-slate-400">Country Eligibility</div>
                <div className="font-medium mt-0.5">{activeOpp.countryEligibility || 'Unverified'}</div>
              </div>
              <div>
                <div className="text-slate-400">Estimated Duration</div>
                <div className="font-medium mt-0.5">{activeOpp.estimatedDuration || 'Unverified'}</div>
              </div>
              <div className="col-span-2">
                <div className="text-slate-400">Required Skills</div>
                <div className="font-medium mt-0.5">
                  {activeOpp.requiredSkills.length > 0 ? activeOpp.requiredSkills.join(', ') : 'None recorded'}
                </div>
              </div>
              {activeOpp.description && (
                <div className="col-span-2">
                  <div className="text-slate-400">Description</div>
                  <div className="mt-0.5 text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{activeOpp.description}</div>
                </div>
              )}
              {activeOpp.personalNotes && (
                <div className="col-span-2">
                  <div className="text-slate-400">Personal Notes</div>
                  <div className="mt-0.5 text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{activeOpp.personalNotes}</div>
                </div>
              )}
            </div>

            {/* Activity History */}
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                <History className="w-3.5 h-3.5" />
                <span>Activity History</span>
              </div>
              <ul className="space-y-2">
                {activeOpp.activityHistory.map((act) => (
                  <li key={act.id} className="text-xs border border-slate-100 dark:border-slate-800 rounded p-2.5">
                    <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-slate-800 dark:text-slate-200">{act.action}</span>
                      <span className="font-mono text-[11px]">{act.timestamp.slice(0, 16).replace('T', ' ')}</span>
                    </div>
                    <div className="mt-0.5 text-slate-600 dark:text-slate-300">{act.details}</div>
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
