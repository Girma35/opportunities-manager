import type { Application, Opportunity } from '../types.ts';
import { addDays, formatDateShort, todayStr } from './dateUtils.ts';

export function suggestFollowUpDate(
  baseDate: string,
  category?: Opportunity['category'],
  defaultDays = 5,
): string {
  const start = baseDate || todayStr();
  let offset = defaultDays;
  if (category === 'AI Training') offset = 4;
  else if (category === 'Technical Contract') offset = 5;
  else if (category === 'ML Competition') offset = 7;
  else if (category === 'Full-Time Job' || category === 'AI/ML Engineering') offset = 7;
  return addDays(start, offset);
}

export function generateFollowUpDraft(params: {
  opportunityTitle: string;
  organization: string;
  contactPerson?: string;
  dateApplied?: string;
  applicationMethod?: string;
  resumeVersion?: string;
  senderName?: string;
}): string {
  const greeting = params.contactPerson ? `Hi ${params.contactPerson},` : `Hello ${params.organization ? `${params.organization} Team` : 'Hiring Team'},`;
  const appliedPhrase = params.dateApplied
    ? `I submitted my application for the ${params.opportunityTitle} role on ${formatDateShort(params.dateApplied)}`
    : `I recently applied for the ${params.opportunityTitle} opportunity`;
  const orgPhrase = params.organization ? ` at ${params.organization}` : '';
  const methodNote = params.applicationMethod ? ` via ${params.applicationMethod}` : '';
  const resumeNote = params.resumeVersion ? ` (${params.resumeVersion})` : '';

  return [
    greeting,
    '',
    `I hope your week is going well. ${appliedPhrase}${orgPhrase}${methodNote}${resumeNote} and wanted to follow up briefly to confirm my materials were received.`,
    '',
    'I remain very interested in contributing and am happy to share any additional work samples, model evaluations, or technical details if helpful.',
    '',
    'Thank you for your time and consideration.',
    '',
    'Best regards,',
    params.senderName && params.senderName !== 'Personal Workspace' ? params.senderName : '[Your Name]',
  ].join('\n');
}

export function buildDraftFromApplication(app: Application, senderName?: string): string {
  return generateFollowUpDraft({
    opportunityTitle: app.opportunityTitle,
    organization: app.organization,
    contactPerson: app.contactPerson,
    dateApplied: app.dateApplied,
    applicationMethod: app.applicationMethod,
    resumeVersion: app.resumeVersion,
    senderName,
  });
}
