import React, { useState } from 'react';
import { ArrowRight, Calendar, Check, Clock, Plus, Trash2 } from 'lucide-react';
import type { DailyTask, NavSection, PriorityLevel, WorkspaceData } from '../types.ts';
import { addDays, daysBetween, isDateInCurrentWeek, todayStr } from '../lib/dateUtils.ts';
import { buildRecommendations } from '../lib/recommendations.ts';

interface DashboardViewProps {
  data: WorkspaceData;
  onNavigate: (section: NavSection) => void;
  onOpenNewOpportunity: () => void;
  onCreateTask: (payload: Partial<DailyTask>) => Promise<void>;
  onUpdateTask: (id: string, patch: Partial<DailyTask>) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onIncrementLog: (
    field:
      | 'opportunitiesResearched'
      | 'applicationsSubmitted'
      | 'followUpsCompleted'
      | 'competitionActivities'
      | 'learningActivities'
      | 'tasksCompleted',
    delta?: number,
  ) => Promise<void>;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  data,
  onNavigate,
  onOpenNewOpportunity,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onIncrementLog,
}) => {
  const today = todayStr();
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [quickTaskPriority, setQuickTaskPriority] = useState<PriorityLevel>('High');
  const [quickTaskMinutes, setQuickTaskMinutes] = useState('45');
  const [quickTaskOppId, setQuickTaskOppId] = useState('');
  const [quickTaskNotes, setQuickTaskNotes] = useState('');
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editMinutes, setEditMinutes] = useState('30');

  // Compute real statistics from database
  const totalDiscovered = data.opportunities.length;
  const newThisWeek = data.opportunities.filter((o) => isDateInCurrentWeek(o.dateDiscovered)).length;
  const appsSubmitted = data.applications.filter((a) => a.applicationStatus !== 'Drafting').length;
  const appsPending = data.applications.filter((a) =>
    ['Submitted', 'Under Review', 'Assessment Invited', 'Assessment Completed', 'Interview Scheduled', 'Interview Completed'].includes(
      a.applicationStatus,
    ),
  ).length;
  const interviewsOrAssessments =
    data.applications.filter((a) =>
      ['Assessment Invited', 'Assessment Completed', 'Interview Scheduled', 'Interview Completed'].includes(
        a.applicationStatus,
      ),
    ).length +
    data.opportunities.filter((o) => o.currentStatus === 'Assessment' || o.currentStatus === 'Interview').length;
  const acceptedCount = data.opportunities.filter((o) => o.currentStatus === 'Accepted').length;
  const rejectedCount = data.opportunities.filter((o) => o.currentStatus === 'Rejected').length;
  const competitionsJoined = data.competitions.filter((c) => !['Discovered', 'Researching', 'Abandoned'].includes(c.status)).length;
  const competitionsCompleted = data.competitions.filter((c) => c.status === 'Completed' || c.status === 'Won').length;
  const followUpsDue = data.followUps.filter(
    (f) => (f.status === 'Pending' || f.status === 'Rescheduled') && f.dueDate <= today,
  ).length;
  const upcomingDeadlines =
    data.opportunities.filter(
      (o) =>
        o.deadline &&
        !['Applied', 'Accepted', 'Rejected', 'Expired', 'Not Suitable'].includes(o.currentStatus) &&
        daysBetween(today, o.deadline) >= 0 &&
        daysBetween(today, o.deadline) <= (data.settings.deadlineWarningDays || 7),
    ).length +
    data.competitions.filter(
      (c) =>
        c.submissionDeadline &&
        !['Completed', 'Won', 'Abandoned', 'Submitted'].includes(c.status) &&
        daysBetween(today, c.submissionDeadline) >= 0 &&
        daysBetween(today, c.submissionDeadline) <= (data.settings.deadlineWarningDays || 7),
    ).length;

  const todayTasks = data.tasks
    .filter((t) => t.dueDate <= today || (t.status === 'Completed' && t.completionDate === today))
    .sort((a, b) => {
      if (a.status === 'Completed' && b.status !== 'Completed') return 1;
      if (a.status !== 'Completed' && b.status === 'Completed') return -1;
      const pOrder: Record<PriorityLevel, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };
      return pOrder[a.priority] - pOrder[b.priority];
    });

  const recommendations = buildRecommendations(data);
  const todayLog = data.dailyLogs.find((l) => l.date === today) ?? {
    date: today,
    opportunitiesResearched: 0,
    applicationsSubmitted: 0,
    followUpsCompleted: 0,
    competitionActivities: 0,
    learningActivities: 0,
    tasksCompleted: 0,
  };

  const handleQuickAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTaskTitle.trim()) return;
    const opp = data.opportunities.find((o) => o.id === quickTaskOppId);
    await onCreateTask({
      title: quickTaskTitle.trim(),
      priority: quickTaskPriority,
      estimatedMinutes: Number(quickTaskMinutes) || 30,
      dueDate: today,
      relatedOpportunityId: opp?.id || '',
      relatedOpportunityTitle: opp?.title || '',
      notes: quickTaskNotes.trim(),
      category: opp?.category === 'ML Competition' ? 'ML Competition' : opp?.category === 'AI Training' ? 'AI Training' : 'Other',
    });
    setQuickTaskTitle('');
    setQuickTaskNotes('');
    setQuickTaskOppId('');
  };

  const statItems = [
    { label: 'Opportunities Discovered', value: totalDiscovered, sub: `${newThisWeek} new this week` },
    { label: 'Applications Submitted', value: appsSubmitted, sub: `${appsPending} pending` },
    { label: 'Interviews & Assessments', value: interviewsOrAssessments, sub: `${acceptedCount} accepted · ${rejectedCount} rejected` },
    { label: 'ML Competitions', value: competitionsJoined, sub: `${competitionsCompleted} completed` },
    { label: 'Follow-ups Due', value: followUpsDue, sub: `${upcomingDeadlines} deadlines in ${data.settings.deadlineWarningDays}d`, urgent: followUpsDue > 0 || upcomingDeadlines > 0 },
  ];

  return (
    <div className="space-y-6">
      {/* Empty Workspace Onboarding Banner when zero records */}
      {totalDiscovered === 0 && data.tasks.length === 0 && data.competitions.length === 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h2 className="font-display font-semibold text-lg text-slate-900 dark:text-slate-100">
              Ready to run your daily opportunity workflow
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Start by adding a real AI training platform, ML competition, or technical role—or paste a URL in Discover Opportunities to extract verified page details without inventing missing fields.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenNewOpportunity}
              className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              Add First Opportunity
            </button>
            <button
              type="button"
              onClick={() => onNavigate('discover')}
              className="px-4 py-2 rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium whitespace-nowrap"
            >
              Import via URL or CSV
            </button>
          </div>
        </div>
      )}

      {/* 5-column KPI Summary Strip */}
      <section aria-label="Workspace statistics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {statItems.map((item) => (
          <div
            key={item.label}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4"
          >
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{item.label}</div>
            <div
              className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
                item.urgent ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {item.value}
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">{item.sub}</div>
          </div>
        ))}
      </section>

      {/* Main 2-Column Command Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Today's Focus */}
        <section className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                Today's Focus
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Prioritized tasks due today or overdue · {today}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              <span>All Tasks</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Quick Task Creation */}
          <form
            onSubmit={handleQuickAddTask}
            className="p-4 border-b border-slate-100 dark:border-slate-800 space-y-2.5 bg-slate-50/50 dark:bg-slate-950/30"
          >
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={quickTaskTitle}
                onChange={(e) => setQuickTaskTitle(e.target.value)}
                placeholder="Add a focused task for today..."
                className="flex-1 px-3 py-2 text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <select
                value={quickTaskPriority}
                onChange={(e) => setQuickTaskPriority(e.target.value as PriorityLevel)}
                className="px-2.5 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200"
                aria-label="Task priority"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
              <input
                type="number"
                min={5}
                max={480}
                value={quickTaskMinutes}
                onChange={(e) => setQuickTaskMinutes(e.target.value)}
                className="w-20 px-2.5 py-2 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200"
                aria-label="Estimated minutes"
                title="Estimated minutes"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 px-3.5 py-2 rounded-md bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={quickTaskOppId}
                onChange={(e) => setQuickTaskOppId(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300"
              >
                <option value="">Link to opportunity (optional)</option>
                {data.opportunities.slice(0, 50).map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.title} {o.organization ? `(${o.organization})` : ''}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={quickTaskNotes}
                onChange={(e) => setQuickTaskNotes(e.target.value)}
                placeholder="Notes (optional)"
                className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200"
              />
            </div>
          </form>

          {todayTasks.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No tasks scheduled for today yet. Add a high-impact task above to plan your work block.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {todayTasks.map((task) => {
                const isDone = task.status === 'Completed';
                const isEditing = editingTaskId === task.id;
                const isOverdue = !isDone && task.dueDate < today;
                return (
                  <li key={task.id} className="p-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    {isEditing ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full px-3 py-1.5 text-sm rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                        <div className="flex gap-2">
                          <input
                            type="number"
                            value={editMinutes}
                            onChange={(e) => setEditMinutes(e.target.value)}
                            className="w-24 px-2 py-1.5 text-xs font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                          />
                          <input
                            type="text"
                            value={editNotes}
                            onChange={(e) => setEditNotes(e.target.value)}
                            placeholder="Task notes"
                            className="flex-1 px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              await onUpdateTask(task.id, {
                                title: editTitle.trim() || task.title,
                                estimatedMinutes: Number(editMinutes) || task.estimatedMinutes,
                                notes: editNotes,
                              });
                              setEditingTaskId(null);
                            }}
                            className="px-3 py-1.5 text-xs font-semibold rounded bg-blue-600 text-white"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingTaskId(null)}
                            className="px-2.5 py-1.5 text-xs rounded border border-slate-200 dark:border-slate-700"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateTask(task.id, { status: isDone ? 'Todo' : 'Completed' })
                            }
                            className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                              isDone
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'border-slate-300 dark:border-slate-600 hover:border-blue-600'
                            }`}
                            aria-label={isDone ? 'Mark task incomplete' : 'Complete task'}
                          >
                            {isDone && <Check className="w-3.5 h-3.5" />}
                          </button>
                          <div className="min-w-0">
                            <div
                              className={`text-sm font-medium ${
                                isDone
                                  ? 'line-through text-slate-400 dark:text-slate-500'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {task.title}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                              <span
                                className={
                                  task.priority === 'Critical'
                                    ? 'text-red-600 dark:text-red-400 font-medium'
                                    : task.priority === 'High'
                                      ? 'text-amber-700 dark:text-amber-400 font-medium'
                                      : ''
                                }
                              >
                                {task.priority}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{task.estimatedMinutes}m</span>
                              <span aria-hidden="true">·</span>
                              <span className={`font-mono tabular-nums ${isOverdue ? 'text-red-600 dark:text-red-400' : ''}`}>
                                {isOverdue ? `Overdue (${task.dueDate})` : task.dueDate}
                              </span>
                              {task.relatedOpportunityTitle && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="truncate max-w-[200px] text-slate-700 dark:text-slate-300">
                                    {task.relatedOpportunityTitle}
                                  </span>
                                </>
                              )}
                            </div>
                            {task.notes && (
                              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{task.notes}</div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {!isDone && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateTask(task.id, {
                                  dueDate: addDays(today, 1),
                                  status: 'Postponed',
                                })
                              }
                              className="px-2 py-1 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                              title="Postpone to tomorrow"
                            >
                              +1d
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTaskId(task.id);
                              setEditTitle(task.title);
                              setEditNotes(task.notes);
                              setEditMinutes(String(task.estimatedMinutes));
                            }}
                            className="px-2 py-1 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTask(task.id)}
                            className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                            aria-label="Delete task"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Right 5 Cols: Daily Recommendations + Daily Progress */}
        <div className="xl:col-span-5 space-y-6">
          {/* Daily Recommendations */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                  Daily Recommendations
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Next actions derived from your live records
                </p>
              </div>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {recommendations.length} items
              </span>
            </div>

            {recommendations.length === 0 ? (
              <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
                No urgent actions detected yet. Add opportunities, applications, or competitions to generate recommendations.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[420px] overflow-y-auto">
                {recommendations.slice(0, 8).map((rec) => (
                  <li key={rec.id} className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <button
                      type="button"
                      onClick={() => onNavigate(rec.targetSection)}
                      className="w-full text-left flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs">
                          <span
                            className={`font-medium ${
                              rec.urgency === 'critical'
                                ? 'text-red-600 dark:text-red-400'
                                : rec.urgency === 'warning'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-blue-600 dark:text-blue-400'
                            }`}
                          >
                            {rec.group}
                          </span>
                        </div>
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                          {rec.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{rec.reason}</div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Daily Progress */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display font-semibold text-base text-slate-900 dark:text-slate-100">
                  Daily Progress
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Recorded execution output for {today}
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                <Calendar className="w-3.5 h-3.5" />
                <span>{today}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  { key: 'opportunitiesResearched', label: 'Opportunities Researched', val: todayLog.opportunitiesResearched },
                  { key: 'applicationsSubmitted', label: 'Applications Submitted', val: todayLog.applicationsSubmitted },
                  { key: 'followUpsCompleted', label: 'Follow-ups Completed', val: todayLog.followUpsCompleted },
                  { key: 'competitionActivities', label: 'Competition Work', val: todayLog.competitionActivities },
                  { key: 'learningActivities', label: 'Learning Activities', val: todayLog.learningActivities },
                  { key: 'tasksCompleted', label: 'Tasks Completed', val: todayLog.tasksCompleted },
                ] as const
              ).map((metric) => (
                <div
                  key={metric.key}
                  className="p-3 rounded-md border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{metric.label}</div>
                    <div className="font-mono text-lg font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                      {metric.val}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onIncrementLog(metric.key, 1)}
                    className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs font-mono hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
                    title={`Log +1 ${metric.label}`}
                  >
                    +1
                  </button>
                </div>
              ))}
            </div>

            {/* Goal Summary */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>Daily task target: {data.settings.dailyTaskTarget}</span>
              </span>
              <span className="font-mono tabular-nums">
                {todayLog.tasksCompleted}/{data.settings.dailyTaskTarget} completed
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
