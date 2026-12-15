import React, { useMemo, useState } from 'react';
import type { WorkspaceData } from '../types.ts';
import { addDays, todayStr } from '../lib/dateUtils.ts';

interface AnalyticsViewProps {
  data: WorkspaceData;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ data }) => {
  const today = todayStr();
  const [rangeDays, setRangeDays] = useState<'7' | '30' | '90' | 'ALL'>('30');

  const cutoffDate = useMemo(() => {
    if (rangeDays === 'ALL') return '';
    return addDays(today, -Number(rangeDays));
  }, [rangeDays, today]);

  const inRange = (dateStr: string) => !cutoffDate || (dateStr && dateStr.slice(0, 10) >= cutoffDate);

  const oppsInRange = data.opportunities.filter((o) => inRange(o.dateDiscovered));
  const appsInRange = data.applications.filter((a) => inRange(a.dateApplied));
  const tasksCompletedInRange = data.tasks.filter((t) => t.status === 'Completed' && inRange(t.completionDate || t.updatedAt));
  const followUpsInRange = data.followUps.filter((f) => inRange(f.createdAt));

  // Funnel conversion metrics
  const totalApps = appsInRange.length;
  const interviewsOrAssessments = appsInRange.filter((a) =>
    ['Assessment Invited', 'Assessment Completed', 'Interview Scheduled', 'Interview Completed', 'Offer / Accepted'].includes(
      a.applicationStatus,
    ),
  ).length;
  const interviewsOnly = appsInRange.filter((a) =>
    ['Interview Scheduled', 'Interview Completed', 'Offer / Accepted'].includes(a.applicationStatus),
  ).length;
  const accepted = appsInRange.filter((a) => a.applicationStatus === 'Offer / Accepted').length;

  const appToInterviewRate = totalApps > 0 ? Math.round((interviewsOrAssessments / totalApps) * 100) : 0;
  const interviewToAcceptRate = interviewsOnly > 0 ? Math.round((accepted / interviewsOnly) * 100) : 0;

  // AI Training metrics
  const aiTotal = data.aiTraining.length;
  const aiQualified = data.aiTraining.filter((i) => i.qualificationStatus === 'Qualified').length;
  const aiQualRate = aiTotal > 0 ? Math.round((aiQualified / aiTotal) * 100) : 0;
  const aiEarnings = data.aiTraining.reduce((sum, i) => sum + (i.earnings || 0), 0);

  // Follow-up completion rate
  const completedFollowUps = followUpsInRange.filter((f) => f.status === 'Completed').length;
  const followUpRate = followUpsInRange.length > 0 ? Math.round((completedFollowUps / followUpsInRange.length) * 100) : 0;

  // Weekly activity bar chart data (last 8 weeks)
  const weeklyBuckets = useMemo(() => {
    const buckets: Array<{ label: string; discovered: number; applied: number }> = [];
    for (let w = 7; w >= 0; w--) {
      const start = addDays(today, -(w * 7 + 6));
      const end = addDays(today, -(w * 7));
      const discovered = data.opportunities.filter((o) => o.dateDiscovered >= start && o.dateDiscovered <= end).length;
      const applied = data.applications.filter((a) => a.dateApplied >= start && a.dateApplied <= end).length;
      buckets.push({
        label: start.slice(5),
        discovered,
        applied,
      });
    }
    return buckets;
  }, [data.opportunities, data.applications, today]);

  const maxWeeklyVal = Math.max(1, ...weeklyBuckets.map((b) => Math.max(b.discovered, b.applied)));

  // Category distribution
  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    oppsInRange.forEach((o) => {
      map.set(o.category, (map.get(o.category) || 0) + 1);
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [oppsInRange]);

  const compEntered = data.competitions.filter((c) => !['Discovered', 'Researching'].includes(c.status)).length;
  const compSubmitted = data.competitions.filter((c) => ['Submitted', 'Completed', 'Won'].includes(c.status)).length;
  const compWon = data.competitions.filter((c) => c.status === 'Won').length;

  return (
    <div className="space-y-6">
      {/* Range Filter */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-semibold text-base">Analytics & Conversion Tracking</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Real metrics derived exclusively from your recorded opportunities, applications, competitions, and earnings.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
          {(['7', '30', '90', 'ALL'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRangeDays(r)}
              className={`px-3 py-1.5 text-xs font-medium rounded ${
                rangeDays === r
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {r === 'ALL' ? 'All Time' : `${r} Days`}
            </button>
          ))}
        </div>
      </div>

      {/* Top Conversion KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs text-slate-500">App → Assessment/Interview</div>
          <div className="font-mono text-2xl font-semibold tabular-nums mt-1">{appToInterviewRate}%</div>
          <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {interviewsOrAssessments} / {totalApps} applications
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs text-slate-500">Interview → Acceptance</div>
          <div className="font-mono text-2xl font-semibold tabular-nums mt-1">{interviewToAcceptRate}%</div>
          <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {accepted} / {interviewsOnly} interviews
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs text-slate-500">AI Training Qualification Rate</div>
          <div className="font-mono text-2xl font-semibold tabular-nums mt-1">{aiQualRate}%</div>
          <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {aiQualified} / {aiTotal} platforms · ${aiEarnings.toFixed(0)} earned
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs text-slate-500">Follow-up Completion & Tasks</div>
          <div className="font-mono text-2xl font-semibold tabular-nums mt-1">{followUpRate}%</div>
          <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {completedFollowUps}/{followUpsInRange.length} follow-ups · {tasksCompletedInRange.length} tasks done
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Weekly Discovery vs Application SVG Bar Chart */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display font-semibold text-sm">Weekly Discovery & Application Volume</h3>
              <p className="text-xs text-slate-500">Last 8 weeks (blue: discovered, emerald: applied)</p>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <svg viewBox="0 0 560 200" className="w-full h-48" role="img" aria-label="Weekly discovery and application chart">
              {/* Grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = 165 - t * 135;
                return (
                  <line
                    key={t}
                    x1="28"
                    y1={y}
                    x2="548"
                    y2={y}
                    stroke="currentColor"
                    className="text-slate-100 dark:text-slate-800"
                    strokeWidth="1"
                  />
                );
              })}
              {weeklyBuckets.map((b, idx) => {
                const groupX = 40 + idx * 64;
                const hDisc = (b.discovered / maxWeeklyVal) * 130;
                const hApp = (b.applied / maxWeeklyVal) * 130;
                return (
                  <g key={b.label}>
                    <rect
                      x={groupX}
                      y={165 - hDisc}
                      width="18"
                      height={Math.max(2, hDisc)}
                      rx="2"
                      className="fill-blue-600 dark:fill-blue-500"
                    />
                    <rect
                      x={groupX + 22}
                      y={165 - hApp}
                      width="18"
                      height={Math.max(2, hApp)}
                      rx="2"
                      className="fill-emerald-600 dark:fill-emerald-500"
                    />
                    <text
                      x={groupX + 20}
                      y="186"
                      textAnchor="middle"
                      className="fill-slate-400 text-[10px] font-mono"
                    >
                      {b.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Category Mix + Competition Summary */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
            <h3 className="font-display font-semibold text-sm">Opportunities by Category</h3>
            {categoryBreakdown.length === 0 ? (
              <div className="text-xs text-slate-400">No opportunities in selected date range.</div>
            ) : (
              <div className="space-y-2.5">
                {categoryBreakdown.map(([cat, count]) => {
                  const pct = Math.round((count / Math.max(1, oppsInRange.length)) * 100);
                  return (
                    <div key={cat} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-700 dark:text-slate-300">{cat}</span>
                        <span className="font-mono tabular-nums text-slate-500">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded overflow-hidden">
                        <div className="h-full bg-blue-600 dark:bg-blue-500" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-2">
            <h3 className="font-display font-semibold text-sm">ML Competition Pipeline</h3>
            <div className="grid grid-cols-3 gap-3 pt-1 text-xs">
              <div>
                <div className="text-slate-400">Entered</div>
                <div className="font-mono text-lg font-semibold tabular-nums">{compEntered}</div>
              </div>
              <div>
                <div className="text-slate-400">Submitted</div>
                <div className="font-mono text-lg font-semibold tabular-nums">{compSubmitted}</div>
              </div>
              <div>
                <div className="text-slate-400">Won</div>
                <div className="font-mono text-lg font-semibold tabular-nums">{compWon}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
