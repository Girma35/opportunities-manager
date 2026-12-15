import React, { useMemo, useState } from 'react';
import { Check, Plus, Repeat, Trash2 } from 'lucide-react';
import type { DailyTask, PriorityLevel, WorkspaceData } from '../types.ts';
import { addDays, formatDateShort, todayStr } from '../lib/dateUtils.ts';

interface TasksViewProps {
  data: WorkspaceData;
  onCreateTask: (payload: Partial<DailyTask>) => Promise<void>;
  onUpdateTask: (id: string, patch: Partial<DailyTask>) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
}

type TaskFilterTab = 'today' | 'tomorrow' | 'week' | 'overdue' | 'completed' | 'all';

export const TasksView: React.FC<TasksViewProps> = ({ data, onCreateTask, onUpdateTask, onDeleteTask }) => {
  const today = todayStr();
  const tomorrow = addDays(today, 1);
  const weekEnd = addDays(today, 7);

  const [tab, setTab] = useState<TaskFilterTab>('today');
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<DailyTask['category']>('Discovery');
  const [relatedOpportunityId, setRelatedOpportunityId] = useState('');
  const [priority, setPriority] = useState<PriorityLevel>('Medium');
  const [estimatedMinutes, setEstimatedMinutes] = useState('30');
  const [dueDate, setDueDate] = useState(today);
  const [recurrence, setRecurrence] = useState<DailyTask['recurrence']>('none');
  const [notes, setNotes] = useState('');

  const filteredTasks = useMemo(() => {
    const pOrder: Record<PriorityLevel, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };
    return data.tasks
      .filter((t) => {
        if (tab === 'today') return t.dueDate === today && t.status !== 'Completed';
        if (tab === 'tomorrow') return t.dueDate === tomorrow && t.status !== 'Completed';
        if (tab === 'week') return t.dueDate >= today && t.dueDate <= weekEnd && t.status !== 'Completed';
        if (tab === 'overdue') return t.dueDate < today && t.status !== 'Completed';
        if (tab === 'completed') return t.status === 'Completed';
        return true;
      })
      .sort((a, b) => {
        if (a.status === 'Completed' && b.status !== 'Completed') return 1;
        if (a.status !== 'Completed' && b.status === 'Completed') return -1;
        if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        return pOrder[a.priority] - pOrder[b.priority];
      });
  }, [data.tasks, tab, today, tomorrow, weekEnd]);

  const counts = useMemo(
    () => ({
      today: data.tasks.filter((t) => t.dueDate === today && t.status !== 'Completed').length,
      tomorrow: data.tasks.filter((t) => t.dueDate === tomorrow && t.status !== 'Completed').length,
      week: data.tasks.filter((t) => t.dueDate >= today && t.dueDate <= weekEnd && t.status !== 'Completed').length,
      overdue: data.tasks.filter((t) => t.dueDate < today && t.status !== 'Completed').length,
      completed: data.tasks.filter((t) => t.status === 'Completed').length,
      all: data.tasks.length,
    }),
    [data.tasks, today, tomorrow, weekEnd],
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const opp = data.opportunities.find((o) => o.id === relatedOpportunityId);
    await onCreateTask({
      title: title.trim(),
      description: description.trim(),
      category,
      relatedOpportunityId,
      relatedOpportunityTitle: opp?.title || '',
      priority,
      estimatedMinutes: Number(estimatedMinutes) || 30,
      dueDate,
      recurrence,
      notes: notes.trim(),
    });
    setShowForm(false);
    setTitle('');
    setDescription('');
    setNotes('');
  };

  const handleCreateRecurringTemplates = async () => {
    await onCreateTask({
      title: 'Daily AI/ML opportunity discovery & triage',
      description: 'Search platforms, inspect URLs, verify eligibility, and score new entries.',
      category: 'Discovery',
      priority: 'High',
      estimatedMinutes: 30,
      dueDate: today,
      recurrence: 'daily',
    });
    await onCreateTask({
      title: 'Weekly progress, follow-up & competition review',
      description: 'Review conversion metrics, clear pending follow-ups, and plan next week.',
      category: 'Review',
      priority: 'High',
      estimatedMinutes: 45,
      dueDate: addDays(today, 7),
      recurrence: 'weekly',
    });
  };

  const inputClass =
    'w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100';

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
          {(
            [
              { id: 'today', label: `Today (${counts.today})` },
              { id: 'tomorrow', label: `Tomorrow (${counts.tomorrow})` },
              { id: 'week', label: `This Week (${counts.week})` },
              { id: 'overdue', label: `Overdue (${counts.overdue})` },
              { id: 'completed', label: `Completed (${counts.completed})` },
              { id: 'all', label: `All (${counts.all})` },
            ] as Array<{ id: TaskFilterTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
                tab === t.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {data.tasks.filter((t) => t.recurrence !== 'none').length === 0 && (
            <button
              type="button"
              onClick={handleCreateRecurringTemplates}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Repeat className="w-3.5 h-3.5" />
              <span>Add Recurring Routines</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{showForm ? 'Close' : 'New Task'}</span>
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs"
        >
          <div className="sm:col-span-2">
            <label className="block text-slate-500 mb-1">Task Title *</label>
            <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value as DailyTask['category'])} className={inputClass}>
              {(['Discovery', 'Application', 'Follow-up', 'AI Training', 'ML Competition', 'Learning', 'Review', 'Other'] as const).map(
                (c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ),
              )}
            </select>
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Priority</label>
            <select value={priority} onChange={(e) => setPriority(e.target.value as PriorityLevel)} className={inputClass}>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Due Date</label>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputClass} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-slate-500 mb-1">Est. Minutes</label>
              <input
                type="number"
                min={5}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Recurrence</label>
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as DailyTask['recurrence'])}
                className={inputClass}
              >
                <option value="none">One-time</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Related Opportunity</label>
            <select value={relatedOpportunityId} onChange={(e) => setRelatedOpportunityId(e.target.value)} className={inputClass}>
              <option value="">None</option>
              {data.opportunities.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-slate-500 mb-1">Description / Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Steps, links, or checklist..."
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-3.5 py-2 rounded border border-slate-200 dark:border-slate-700">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded bg-blue-600 text-white font-semibold">
              Create Task
            </button>
          </div>
        </form>
      )}

      {filteredTasks.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-10 text-center text-xs text-slate-500">
          No tasks in this view.
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800">
          {filteredTasks.map((t) => {
            const isDone = t.status === 'Completed';
            return (
              <div key={t.id} className="p-4 flex items-start justify-between gap-4 text-xs">
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => onUpdateTask(t.id, { status: isDone ? 'Todo' : 'Completed' })}
                    className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 ${
                      isDone ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 dark:border-slate-600'
                    }`}
                    aria-label="Toggle task status"
                  >
                    {isDone && <Check className="w-3.5 h-3.5" />}
                  </button>
                  <div className="min-w-0">
                    <div className={`text-sm font-medium ${isDone ? 'line-through text-slate-400' : ''}`}>{t.title}</div>
                    <div className="mt-1 text-slate-500 flex flex-wrap items-center gap-x-2">
                      <span>{t.category}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          t.priority === 'Critical'
                            ? 'text-red-600 dark:text-red-400 font-medium'
                            : t.priority === 'High'
                              ? 'text-amber-700 dark:text-amber-400 font-medium'
                              : ''
                        }
                      >
                        {t.priority}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{t.estimatedMinutes}m</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Due {formatDateShort(t.dueDate)}</span>
                      {t.recurrence !== 'none' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Repeats {t.recurrence}</span>
                        </>
                      )}
                      {t.relatedOpportunityTitle && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-700 dark:text-slate-300">{t.relatedOpportunityTitle}</span>
                        </>
                      )}
                    </div>
                    {(t.description || t.notes) && (
                      <div className="mt-1 text-slate-500">{t.description || t.notes}</div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!isDone && (
                    <button
                      type="button"
                      onClick={() => onUpdateTask(t.id, { dueDate: addDays(t.dueDate || today, 1), status: 'Postponed' })}
                      className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                    >
                      Postpone +1d
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteTask(t.id)}
                    className="text-slate-400 hover:text-red-600"
                    aria-label="Delete task"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
