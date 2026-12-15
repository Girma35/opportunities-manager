import type { AppNotification, NavSection, WorkspaceData } from '../types.ts';
import { daysBetween, todayStr } from './dateUtils.ts';
import { calculateOpportunityScore } from './scoring.ts';

export interface RecommendationItem {
  id: string;
  group: 'Action Needed' | 'Follow-ups' | 'Deadlines' | 'Overdue Tasks' | 'Best to Investigate';
  title: string;
  reason: string;
  targetSection: NavSection;
  targetId?: string;
  urgency: 'critical' | 'warning' | 'normal';
}

export function buildRecommendations(data: WorkspaceData): RecommendationItem[] {
  const today = todayStr();
  const warnDays = data.settings.deadlineWarningDays || 7;
  const recs: RecommendationItem[] = [];

  // 1. Overdue follow-ups
  for (const f of data.followUps) {
    if (f.status === 'Pending' || f.status === 'Rescheduled') {
      const diff = daysBetween(today, f.dueDate);
      if (diff <= 0) {
        recs.push({
          id: `rec_fup_${f.id}`,
          group: 'Follow-ups',
          title: `Follow up with ${f.organization || f.opportunityTitle}`,
          reason: diff < 0 ? `Overdue by ${Math.abs(diff)} day(s) (due ${f.dueDate}).` : `Due today (${f.dueDate}).`,
          targetSection: 'followups',
          targetId: f.id,
          urgency: diff < 0 ? 'critical' : 'warning',
        });
      }
    }
  }

  // 2. Overdue tasks
  for (const t of data.tasks) {
    if (t.status !== 'Completed' && t.dueDate && t.dueDate < today) {
      recs.push({
        id: `rec_tsk_${t.id}`,
        group: 'Overdue Tasks',
        title: t.title,
        reason: `Overdue since ${t.dueDate} · ${t.priority} priority.`,
        targetSection: 'tasks',
        targetId: t.id,
        urgency: t.priority === 'Critical' || t.priority === 'High' ? 'critical' : 'warning',
      });
    }
  }

  // 3. Approaching deadlines (Opportunities + Competitions)
  for (const o of data.opportunities) {
    if (
      o.deadline &&
      !['Applied', 'Accepted', 'Rejected', 'Expired', 'Not Suitable'].includes(o.currentStatus)
    ) {
      const daysLeft = daysBetween(today, o.deadline);
      if (daysLeft >= 0 && daysLeft <= warnDays) {
        recs.push({
          id: `rec_opp_dl_${o.id}`,
          group: 'Deadlines',
          title: `${o.title} (${o.organization || 'Opportunity'})`,
          reason: daysLeft === 0 ? 'Closes today.' : `Closes in ${daysLeft} day(s) on ${o.deadline}. Current status: ${o.currentStatus}.`,
          targetSection: 'opportunities',
          targetId: o.id,
          urgency: daysLeft <= 2 ? 'critical' : 'warning',
        });
      }
    }
  }

  for (const c of data.competitions) {
    if (
      c.submissionDeadline &&
      !['Completed', 'Won', 'Abandoned', 'Submitted'].includes(c.status)
    ) {
      const daysLeft = daysBetween(today, c.submissionDeadline);
      if (daysLeft >= 0 && daysLeft <= warnDays) {
        recs.push({
          id: `rec_cmp_dl_${c.id}`,
          group: 'Deadlines',
          title: `Competition: ${c.name}`,
          reason: daysLeft === 0 ? 'Submission deadline is today.' : `Submission due in ${daysLeft} day(s) (${c.submissionDeadline}).`,
          targetSection: 'competitions',
          targetId: c.id,
          urgency: daysLeft <= 2 ? 'critical' : 'warning',
        });
      }
    }
  }

  // 4. Applications needing action (assessments, interviews, stale > 7 days with no follow-up)
  for (const a of data.applications) {
    if (a.applicationStatus === 'Assessment Invited') {
      recs.push({
        id: `rec_app_asmt_${a.id}`,
        group: 'Action Needed',
        title: `Complete assessment for ${a.opportunityTitle}`,
        reason: a.assessmentRequirements || `Assessment invited at ${a.organization || 'organization'}.`,
        targetSection: 'applications',
        targetId: a.id,
        urgency: 'warning',
      });
    } else if (a.applicationStatus === 'Interview Scheduled') {
      recs.push({
        id: `rec_app_int_${a.id}`,
        group: 'Action Needed',
        title: `Prepare interview for ${a.opportunityTitle}`,
        reason: a.interviewDates.length > 0 ? `Scheduled: ${a.interviewDates.join(', ')}` : 'Interview scheduled.',
        targetSection: 'applications',
        targetId: a.id,
        urgency: 'warning',
      });
    } else if (
      ['Submitted', 'Under Review'].includes(a.applicationStatus) &&
      a.lastCommunicationDate &&
      daysBetween(a.lastCommunicationDate, today) >= 7 &&
      !data.followUps.some((f) => f.applicationId === a.id && f.status === 'Pending')
    ) {
      recs.push({
        id: `rec_app_stale_${a.id}`,
        group: 'Action Needed',
        title: `Schedule follow-up for ${a.opportunityTitle}`,
        reason: `No recorded update for ${daysBetween(a.lastCommunicationDate, today)} days since ${a.lastCommunicationDate}.`,
        targetSection: 'followups',
        targetId: a.id,
        urgency: 'normal',
      });
    }
  }

  // 5. Best opportunities to investigate / apply (scored from real DB records)
  const investigateCandidates = data.opportunities
    .filter((o) => ['Discovered', 'To Research', 'Interested', 'Eligibility Checking', 'Ready to Apply'].includes(o.currentStatus))
    .map((o) => ({
      opp: o,
      score: calculateOpportunityScore(o, data.settings.scoringWeights, data.opportunities, data.applications),
    }))
    .sort((a, b) => b.score.totalScore - a.score.totalScore)
    .slice(0, 4);

  for (const { opp, score } of investigateCandidates) {
    recs.push({
      id: `rec_inv_${opp.id}`,
      group: 'Best to Investigate',
      title: `${opp.title}${opp.organization ? ` · ${opp.organization}` : ''}`,
      reason: `Score ${score.totalScore}/100 (${opp.currentStatus}). ${score.summaryReasons[0] || ''}`,
      targetSection: 'opportunities',
      targetId: opp.id,
      urgency: opp.currentStatus === 'Ready to Apply' ? 'warning' : 'normal',
    });
  }

  return recs;
}

export function computeNotifications(data: WorkspaceData): AppNotification[] {
  const today = todayStr();
  const warnDays = data.settings.deadlineWarningDays || 7;
  const dismissed = new Set(data.settings.dismissedNotificationIds || []);
  const items: AppNotification[] = [];

  for (const f of data.followUps) {
    if (f.status === 'Pending' || f.status === 'Rescheduled') {
      const diff = daysBetween(today, f.dueDate);
      if (diff <= 1) {
        const id = `notif_fup_${f.id}_${f.dueDate}`;
        if (!dismissed.has(id)) {
          items.push({
            id,
            type: 'followup',
            severity: diff < 0 ? 'critical' : 'warning',
            title: diff < 0 ? `Overdue follow-up: ${f.opportunityTitle}` : `Follow-up due: ${f.opportunityTitle}`,
            detail: `${f.organization || 'Organization'} · Due ${f.dueDate}`,
            date: f.dueDate,
            targetSection: 'followups',
            targetId: f.id,
          });
        }
      }
    }
  }

  for (const o of data.opportunities) {
    if (o.deadline && !['Applied', 'Accepted', 'Rejected', 'Expired', 'Not Suitable'].includes(o.currentStatus)) {
      const diff = daysBetween(today, o.deadline);
      if (diff >= 0 && diff <= warnDays) {
        const id = `notif_opp_${o.id}_${o.deadline}`;
        if (!dismissed.has(id)) {
          items.push({
            id,
            type: 'deadline',
            severity: diff <= 2 ? 'critical' : 'warning',
            title: `Deadline in ${diff}d: ${o.title}`,
            detail: `${o.organization || o.category} · Closes ${o.deadline}`,
            date: o.deadline,
            targetSection: 'opportunities',
            targetId: o.id,
          });
        }
      }
    }
  }

  for (const c of data.competitions) {
    if (c.submissionDeadline && !['Completed', 'Won', 'Abandoned', 'Submitted'].includes(c.status)) {
      const diff = daysBetween(today, c.submissionDeadline);
      if (diff >= 0 && diff <= warnDays) {
        const id = `notif_cmp_${c.id}_${c.submissionDeadline}`;
        if (!dismissed.has(id)) {
          items.push({
            id,
            type: 'competition',
            severity: diff <= 2 ? 'critical' : 'warning',
            title: `Competition deadline in ${diff}d: ${c.name}`,
            detail: `${c.platform} · ${c.submissionDeadline}`,
            date: c.submissionDeadline,
            targetSection: 'competitions',
            targetId: c.id,
          });
        }
      }
    }
  }

  for (const a of data.applications) {
    if (a.applicationStatus === 'Assessment Invited' || a.applicationStatus === 'Interview Scheduled') {
      const id = `notif_app_${a.id}_${a.applicationStatus}`;
      if (!dismissed.has(id)) {
        items.push({
          id,
          type: a.applicationStatus === 'Assessment Invited' ? 'assessment' : 'interview',
          severity: 'info',
          title: `${a.applicationStatus}: ${a.opportunityTitle}`,
          detail: a.organization || 'Review application details',
          date: a.interviewDates[0] || a.updatedAt.slice(0, 10),
          targetSection: 'applications',
          targetId: a.id,
        });
      }
    }
  }

  for (const t of data.tasks) {
    if (t.status !== 'Completed' && t.dueDate && t.dueDate < today) {
      const id = `notif_tsk_${t.id}_${t.dueDate}`;
      if (!dismissed.has(id)) {
        items.push({
          id,
          type: 'task',
          severity: t.priority === 'Critical' ? 'critical' : 'warning',
          title: `Overdue task: ${t.title}`,
          detail: `Due ${t.dueDate} · ${t.priority}`,
          date: t.dueDate,
          targetSection: 'tasks',
          targetId: t.id,
        });
      }
    }
  }

  return items.sort((a, b) => {
    const sevOrder = { critical: 0, warning: 1, info: 2 };
    return sevOrder[a.severity] - sevOrder[b.severity];
  });
}
