import React, { useState } from 'react';
import { DollarSign, ExternalLink, Plus, Trash2, X } from 'lucide-react';
import {
  AI_TRAINING_CATEGORIES,
  type AiTrainingCategory,
  type AiTrainingPlatform,
  type WorkspaceData,
} from '../types.ts';
import { safeExternalHref, todayStr } from '../lib/dateUtils.ts';

interface AiTrainingViewProps {
  data: WorkspaceData;
  onCreate: (payload: Partial<AiTrainingPlatform>) => Promise<void>;
  onUpdate: (id: string, patch: Partial<AiTrainingPlatform>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export const AiTrainingView: React.FC<AiTrainingViewProps> = ({ data, onCreate, onUpdate, onDelete }) => {
  const [showForm, setShowForm] = useState(false);
  const [selectedItem, setSelectedItem] = useState<AiTrainingPlatform | null>(null);

  // Create form state
  const [platform, setPlatform] = useState('');
  const [category, setCategory] = useState<AiTrainingCategory>('RLHF');
  const [taskType, setTaskType] = useState('');
  const [registrationUrl, setRegistrationUrl] = useState('');
  const [assessmentRequirements, setAssessmentRequirements] = useState('');
  const [countryEligibility, setCountryEligibility] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [hourlyRate, setHourlyRate] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [paymentInfo, setPaymentInfo] = useState('');
  const [qualificationStatus, setQualificationStatus] =
    useState<AiTrainingPlatform['qualificationStatus']>('Not Started');
  const [workAvailability, setWorkAvailability] = useState<AiTrainingPlatform['workAvailability']>('Unknown');
  const [notes, setNotes] = useState('');

  // Payout entry form
  const [payoutDate, setPayoutDate] = useState(todayStr());
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutHours, setPayoutHours] = useState('');
  const [payoutNote, setPayoutNote] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!platform.trim()) return;
    const rate = hourlyRate.trim() !== '' ? Number(hourlyRate) : null;
    await onCreate({
      platform: platform.trim(),
      category,
      taskType: taskType.trim(),
      registrationUrl: registrationUrl.trim(),
      assessmentRequirements: assessmentRequirements.trim(),
      countryEligibility: countryEligibility.trim(),
      paymentMethod: paymentMethod.trim(),
      hourlyRate: rate !== null && !Number.isNaN(rate) ? rate : null,
      currency: currency.trim() || 'USD',
      paymentInfo: paymentInfo.trim(),
      qualificationStatus,
      workAvailability,
      notes: notes.trim(),
    });
    setShowForm(false);
    setPlatform('');
    setTaskType('');
    setRegistrationUrl('');
    setAssessmentRequirements('');
    setCountryEligibility('');
    setPaymentMethod('');
    setHourlyRate('');
    setPaymentInfo('');
    setNotes('');
  };

  const active = selectedItem ? data.aiTraining.find((i) => i.id === selectedItem.id) ?? selectedItem : null;

  const handleAddPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active) return;
    const amt = Number(payoutAmount) || 0;
    const hrs = Number(payoutHours) || 0;
    const newEntry = {
      id: `pay_${Date.now()}`,
      date: payoutDate,
      amount: amt,
      currency: active.currency || 'USD',
      hours: hrs,
      note: payoutNote.trim(),
    };
    await onUpdate(active.id, {
      hoursWorked: Number((active.hoursWorked + hrs).toFixed(2)),
      earnings: Number((active.earnings + amt).toFixed(2)),
      paymentHistory: [newEntry, ...active.paymentHistory],
    });
    setPayoutAmount('');
    setPayoutHours('');
    setPayoutNote('');
  };

  const totalEarnings = data.aiTraining.reduce((sum, i) => sum + (i.earnings || 0), 0);
  const totalHours = data.aiTraining.reduce((sum, i) => sum + (i.hoursWorked || 0), 0);
  const qualifiedCount = data.aiTraining.filter((i) => i.qualificationStatus === 'Qualified').length;

  const inputClass =
    'w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100';

  return (
    <div className="space-y-6">
      {/* Header + Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs text-slate-500">Tracked Platforms</div>
          <div className="font-mono text-2xl font-semibold tabular-nums mt-1">{data.aiTraining.length}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs text-slate-500">Qualified Platforms</div>
          <div className="font-mono text-2xl font-semibold tabular-nums mt-1">{qualifiedCount}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs text-slate-500">Hours Logged</div>
          <div className="font-mono text-2xl font-semibold tabular-nums mt-1">{totalHours.toFixed(1)}h</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500">Total Earnings</div>
            <div className="font-mono text-2xl font-semibold tabular-nums mt-1 text-emerald-600 dark:text-emerald-400">
              ${totalEarnings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Platform</span>
          </button>
        </div>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs"
        >
          <div>
            <label className="block text-slate-500 mb-1">Platform / Company *</label>
            <input
              type="text"
              required
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              placeholder="Outlier, DataAnnotation, Alignerr, Mercor..."
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as AiTrainingCategory)}
              className={inputClass}
            >
              {AI_TRAINING_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Position / Task Type</label>
            <input
              type="text"
              value={taskType}
              onChange={(e) => setTaskType(e.target.value)}
              placeholder="Python Coding Evaluation, RLHF Prompt Ranking..."
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Registration URL</label>
            <input
              type="url"
              value={registrationUrl}
              onChange={(e) => setRegistrationUrl(e.target.value)}
              placeholder="https://..."
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Country Eligibility</label>
            <input
              type="text"
              value={countryEligibility}
              onChange={(e) => setCountryEligibility(e.target.value)}
              placeholder="e.g., Global, US/UK/CA..."
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Assessment Requirements</label>
            <input
              type="text"
              value={assessmentRequirements}
              onChange={(e) => setAssessmentRequirements(e.target.value)}
              placeholder="Starter coding quiz + rubric eval"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Payment Method</label>
            <input
              type="text"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              placeholder="PayPal, Wise, Direct Deposit, Stripe"
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="block text-slate-500 mb-1">Posted Rate (/hr)</label>
              <input
                type="number"
                step="any"
                value={hourlyRate}
                onChange={(e) => setHourlyRate(e.target.value)}
                placeholder="40"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Curr</label>
              <input type="text" value={currency} onChange={(e) => setCurrency(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Qualification Status</label>
            <select
              value={qualificationStatus}
              onChange={(e) =>
                setQualificationStatus(e.target.value as AiTrainingPlatform['qualificationStatus'])
              }
              className={inputClass}
            >
              <option value="Not Started">Not Started</option>
              <option value="Pending Assessment">Pending Assessment</option>
              <option value="Qualified">Qualified</option>
              <option value="Waitlisted">Waitlisted</option>
              <option value="Failed">Failed</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Work Availability</label>
            <select
              value={workAvailability}
              onChange={(e) => setWorkAvailability(e.target.value as AiTrainingPlatform['workAvailability'])}
              className={inputClass}
            >
              <option value="Unknown">Unknown</option>
              <option value="Active Tasks">Active Tasks</option>
              <option value="Limited">Limited</option>
              <option value="Empty Queue">Empty Queue</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-slate-500 mb-1">Payment Schedule / Details</label>
            <input
              type="text"
              value={paymentInfo}
              onChange={(e) => setPaymentInfo(e.target.value)}
              placeholder="Weekly Tuesday payouts, $20 minimum..."
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-slate-500 mb-1">Notes</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
          </div>
          <div className="sm:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="px-3.5 py-2 rounded border border-slate-200 dark:border-slate-700">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded bg-blue-600 text-white font-semibold">
              Save Platform
            </button>
          </div>
        </form>
      )}

      {/* Platform Comparison Table */}
      {data.aiTraining.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-10 text-center space-y-2">
          <div className="text-sm font-medium">No AI training platforms tracked yet</div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Add RLHF, coding evaluation, model ranking, or red-teaming platforms to compare qualification progress and actual $/hr yield.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-semibold">Platform Value Comparison</span>
            <span className="text-xs text-slate-500">Click any platform to log hours, payouts & assessment notes</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500">
                  <th className="px-4 py-2.5 font-medium">Platform</th>
                  <th className="px-4 py-2.5 font-medium">Category</th>
                  <th className="px-4 py-2.5 font-medium">Qualification</th>
                  <th className="px-4 py-2.5 font-medium">Queue</th>
                  <th className="px-4 py-2.5 text-right font-medium">Posted Rate</th>
                  <th className="px-4 py-2.5 text-right font-medium">Effective $/hr</th>
                  <th className="px-4 py-2.5 text-right font-medium">Hours</th>
                  <th className="px-4 py-2.5 text-right font-medium">Earned</th>
                  <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.aiTraining.map((item) => {
                  const effectiveRate = item.hoursWorked > 0 ? item.earnings / item.hoursWorked : null;
                  const href = safeExternalHref(item.registrationUrl);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setSelectedItem(item)}
                          className="font-medium text-slate-900 dark:text-slate-100 hover:text-blue-600 text-left"
                        >
                          {item.platform}
                        </button>
                        <div className="text-[11px] text-slate-500">{item.taskType || item.countryEligibility || '—'}</div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{item.category}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <select
                          value={item.qualificationStatus}
                          onChange={(e) =>
                            onUpdate(item.id, {
                              qualificationStatus: e.target.value as AiTrainingPlatform['qualificationStatus'],
                            })
                          }
                          className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                        >
                          <option value="Not Started">Not Started</option>
                          <option value="Pending Assessment">Pending Assessment</option>
                          <option value="Qualified">Qualified</option>
                          <option value="Waitlisted">Waitlisted</option>
                          <option value="Failed">Failed</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">{item.workAvailability}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {item.hourlyRate !== null ? `${item.currency} ${item.hourlyRate}/h` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {effectiveRate !== null ? `${item.currency} ${effectiveRate.toFixed(2)}/h` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{item.hoursWorked.toFixed(1)}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-emerald-600 dark:text-emerald-400">
                        {item.currency} {item.earnings.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {href && (
                            <a href={href} target="_blank" rel="noopener noreferrer" className="text-slate-500 hover:text-blue-600">
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedItem(item)}
                            className="text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            Ledger
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(item.id)}
                            className="text-slate-400 hover:text-red-600"
                            aria-label="Delete platform"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Platform Ledger & Assessment Drawer */}
      {active && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full overflow-y-auto p-6 space-y-5 text-xs">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-slate-500">{active.category}</div>
                <h3 className="font-display font-semibold text-lg mt-0.5">{active.platform}</h3>
              </div>
              <button type="button" onClick={() => setSelectedItem(null)} className="p-1 text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
              <div>
                <div className="text-slate-400">Qualification</div>
                <div className="font-medium mt-0.5">{active.qualificationStatus}</div>
              </div>
              <div>
                <div className="text-slate-400">Payment Method</div>
                <div className="font-medium mt-0.5">{active.paymentMethod || '—'}</div>
              </div>
              <div className="col-span-2">
                <label className="text-slate-400 block mb-1">Assessment Results</label>
                <input
                  type="text"
                  defaultValue={active.assessmentResults}
                  onBlur={(e) => {
                    if (e.target.value !== active.assessmentResults) {
                      onUpdate(active.id, { assessmentResults: e.target.value });
                    }
                  }}
                  placeholder="e.g., Passed Python eval 92%, awaiting project match"
                  className={inputClass}
                />
              </div>
              <div className="col-span-2">
                <label className="text-slate-400 block mb-1">Work Availability</label>
                <select
                  value={active.workAvailability}
                  onChange={(e) =>
                    onUpdate(active.id, {
                      workAvailability: e.target.value as AiTrainingPlatform['workAvailability'],
                    })
                  }
                  className={inputClass}
                >
                  <option value="Unknown">Unknown</option>
                  <option value="Active Tasks">Active Tasks</option>
                  <option value="Limited">Limited</option>
                  <option value="Empty Queue">Empty Queue</option>
                </select>
              </div>
            </div>

            {/* Log Earnings / Hours */}
            <form onSubmit={handleAddPayout} className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
              <div className="font-semibold flex items-center gap-1.5">
                <DollarSign className="w-4 h-4 text-emerald-600" />
                <span>Log Hours & Payment</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-slate-500 block mb-1">Date</label>
                  <input type="date" value={payoutDate} onChange={(e) => setPayoutDate(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className="text-slate-500 block mb-1">Hours</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={payoutHours}
                    onChange={(e) => setPayoutHours(e.target.value)}
                    placeholder="4.5"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="text-slate-500 block mb-1">Amount ({active.currency})</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={payoutAmount}
                    onChange={(e) => setPayoutAmount(e.target.value)}
                    placeholder="180"
                    className={inputClass}
                  />
                </div>
              </div>
              <input
                type="text"
                value={payoutNote}
                onChange={(e) => setPayoutNote(e.target.value)}
                placeholder="Batch / task note..."
                className={inputClass}
              />
              <button type="submit" className="px-3.5 py-2 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">
                Record Payout
              </button>
            </form>

            {/* Payment History */}
            <div className="space-y-2">
              <div className="font-semibold">Payment History ({active.paymentHistory.length})</div>
              {active.paymentHistory.length === 0 ? (
                <div className="text-slate-400">No payouts logged yet.</div>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md">
                  {active.paymentHistory.map((p) => (
                    <li key={p.id} className="p-3 flex items-center justify-between">
                      <div>
                        <div className="font-mono font-medium">
                          {p.currency} {p.amount.toFixed(2)} · {p.hours}h
                        </div>
                        {p.note && <div className="text-slate-500">{p.note}</div>}
                      </div>
                      <span className="font-mono text-slate-400">{p.date}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
