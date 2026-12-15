import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { readWorkspace, writeWorkspace, createEmptyWorkspace, DEFAULT_SETTINGS } from './server/storage.ts';
import { extractOpportunityFromUrl } from './server/urlExtractor.ts';
import type {
  AiTrainingPlatform,
  Application,
  DailyTask,
  FollowUp,
  MlCompetition,
  NoteItem,
  Opportunity,
  WorkspaceData,
  WorkspaceSettings,
} from './src/types.ts';

const PORT = 3000;

function isSafeHttpUrl(val: unknown): boolean {
  if (!val || typeof val !== 'string') return true; // optional empty string allowed
  try {
    const u = new URL(val);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizeUrlForDuplicateCheck(raw: string): string {
  if (!raw) return '';
  try {
    const u = new URL(raw.trim());
    return `${u.hostname.replace(/^www\./, '').toLowerCase()}${u.pathname.replace(/\/+$/, '').toLowerCase()}`;
  } catch {
    return raw.trim().toLowerCase();
  }
}

function normalizeTextKey(org: string, title: string): string {
  return `${org.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ')}::${title.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ')}`;
}

function findDuplicateOpportunity(existing: Opportunity[], candidate: Partial<Opportunity>, excludeId?: string): Opportunity | undefined {
  const normOrig = normalizeUrlForDuplicateCheck(candidate.originalUrl || '');
  const normApp = normalizeUrlForDuplicateCheck(candidate.applicationUrl || '');
  const normKey = normalizeTextKey(candidate.organization || '', candidate.title || '');

  return existing.find((item) => {
    if (excludeId && item.id === excludeId) return false;
    const itemOrig = normalizeUrlForDuplicateCheck(item.originalUrl);
    const itemApp = normalizeUrlForDuplicateCheck(item.applicationUrl);
    if (normOrig && (normOrig === itemOrig || normOrig === itemApp)) return true;
    if (normApp && (normApp === itemOrig || normApp === itemApp)) return true;
    if (candidate.organization && candidate.title) {
      if (normalizeTextKey(item.organization, item.title) === normKey) return true;
    }
    return false;
  });
}

function bumpDailyLog(data: WorkspaceData, field: keyof Omit<WorkspaceData['dailyLogs'][number], 'date'>, delta = 1): void {
  const today = new Date().toISOString().slice(0, 10);
  let log = data.dailyLogs.find((d) => d.date === today);
  if (!log) {
    log = {
      date: today,
      opportunitiesResearched: 0,
      applicationsSubmitted: 0,
      followUpsCompleted: 0,
      competitionActivities: 0,
      learningActivities: 0,
      tasksCompleted: 0,
    };
    data.dailyLogs.push(log);
  }
  log[field] = Math.max(0, (log[field] || 0) + delta);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Load workspace
  app.get('/api/workspace', (_req, res) => {
    try {
      const data = readWorkspace();
      res.json(data);
    } catch (err) {
      console.error('GET /api/workspace error:', err);
      res.status(500).json({ error: 'Failed to load workspace data.' });
    }
  });

  // URL Metadata Extraction (Method B)
  app.post('/api/import-url', async (req, res) => {
    const { url } = req.body ?? {};
    if (typeof url !== 'string' || !url.trim()) {
      res.status(400).json({ error: 'Please provide a valid URL.' });
      return;
    }
    try {
      const draft = await extractOpportunityFromUrl(url);
      const data = readWorkspace();
      const duplicate = findDuplicateOpportunity(data.opportunities, {
        originalUrl: draft.originalUrl,
        applicationUrl: draft.applicationUrl,
        organization: draft.organization,
        title: draft.title,
      });
      res.json({
        draft,
        duplicate: duplicate ? { id: duplicate.id, title: duplicate.title, organization: duplicate.organization } : null,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to fetch URL metadata.';
      res.status(422).json({ error: message });
    }
  });

  // Opportunities CRUD + Duplicate Check
  app.post('/api/opportunities', (req, res) => {
    const payload = req.body as Partial<Opportunity> & { allowDuplicate?: boolean };
    if (!payload.title || typeof payload.title !== 'string' || !payload.title.trim()) {
      res.status(400).json({ error: 'Opportunity title is required.' });
      return;
    }
    if (!isSafeHttpUrl(payload.originalUrl) || !isSafeHttpUrl(payload.applicationUrl)) {
      res.status(400).json({ error: 'URLs must start with http:// or https://.' });
      return;
    }

    const data = readWorkspace();
    const duplicate = findDuplicateOpportunity(data.opportunities, payload);
    if (duplicate && !payload.allowDuplicate) {
      res.status(409).json({
        error: `Potential duplicate detected: "${duplicate.title}" (${duplicate.organization || 'Unknown org'}).`,
        duplicate: { id: duplicate.id, title: duplicate.title, organization: duplicate.organization },
      });
      return;
    }

    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const id = payload.id?.trim() || `opp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const status = payload.currentStatus || 'Discovered';

    const opp: Opportunity = {
      id,
      title: payload.title.trim(),
      organization: (payload.organization || '').trim(),
      description: (payload.description || '').trim(),
      category: payload.category || 'Other',
      subcategory: (payload.subcategory || '').trim(),
      originalUrl: (payload.originalUrl || '').trim(),
      applicationUrl: (payload.applicationUrl || '').trim(),
      discoverySource: (payload.discoverySource || 'Manual').trim(),
      dateDiscovered: payload.dateDiscovered || today,
      deadline: payload.deadline || '',
      location: (payload.location || '').trim(),
      remoteAvailability: payload.remoteAvailability || 'Unknown',
      countryEligibility: (payload.countryEligibility || '').trim(),
      requiredSkills: Array.isArray(payload.requiredSkills) ? payload.requiredSkills : [],
      experienceRequirements: (payload.experienceRequirements || '').trim(),
      paymentType: payload.paymentType || 'Unknown',
      paymentAmount: typeof payload.paymentAmount === 'number' ? payload.paymentAmount : null,
      currency: (payload.currency || '').trim(),
      estimatedDuration: (payload.estimatedDuration || '').trim(),
      difficulty: payload.difficulty || 'Unknown',
      competitionPrize: (payload.competitionPrize || '').trim(),
      priority: payload.priority || 'Medium',
      personalRelevanceScore: typeof payload.personalRelevanceScore === 'number' ? payload.personalRelevanceScore : null,
      eligibilityStatus: payload.eligibilityStatus || 'Unknown',
      currentStatus: status,
      nextAction: (payload.nextAction || '').trim(),
      nextActionDate: payload.nextActionDate || '',
      followUpDate: payload.followUpDate || '',
      personalNotes: (payload.personalNotes || '').trim(),
      isVerified: Boolean(payload.isVerified ?? true),
      unverifiedFields: Array.isArray(payload.unverifiedFields) ? payload.unverifiedFields : [],
      activityHistory: [
        {
          id: `act_${Date.now()}`,
          timestamp: now,
          action: 'Opportunity Created',
          details: `Added via ${payload.discoverySource || 'Manual'} with status "${status}".`,
          newStatus: status,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    data.opportunities.unshift(opp);
    bumpDailyLog(data, 'opportunitiesResearched', 1);
    writeWorkspace(data);
    res.status(201).json({ opportunity: opp, dailyLogs: data.dailyLogs });
  });

  app.post('/api/opportunities/bulk-import', (req, res) => {
    const { items, skipDuplicates = true } = req.body ?? {};
    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'No items provided for import.' });
      return;
    }

    const data = readWorkspace();
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const created: Opportunity[] = [];
    const skipped: Array<{ title: string; reason: string }> = [];

    for (const raw of items.slice(0, 500)) {
      if (!raw || typeof raw.title !== 'string' || !raw.title.trim()) {
        skipped.push({ title: '(missing title)', reason: 'Missing required title' });
        continue;
      }
      if (!isSafeHttpUrl(raw.originalUrl) || !isSafeHttpUrl(raw.applicationUrl)) {
        skipped.push({ title: raw.title, reason: 'Invalid URL scheme' });
        continue;
      }
      const dup = findDuplicateOpportunity(data.opportunities, raw);
      if (dup && skipDuplicates) {
        skipped.push({ title: raw.title, reason: `Duplicate of "${dup.title}"` });
        continue;
      }
      const id = `opp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const status = raw.currentStatus || 'Discovered';
      const opp: Opportunity = {
        id,
        title: raw.title.trim(),
        organization: (raw.organization || '').trim(),
        description: (raw.description || '').trim(),
        category: raw.category || 'Other',
        subcategory: (raw.subcategory || '').trim(),
        originalUrl: (raw.originalUrl || '').trim(),
        applicationUrl: (raw.applicationUrl || '').trim(),
        discoverySource: (raw.discoverySource || 'CSV Import').trim(),
        dateDiscovered: raw.dateDiscovered || today,
        deadline: raw.deadline || '',
        location: (raw.location || '').trim(),
        remoteAvailability: raw.remoteAvailability || 'Unknown',
        countryEligibility: (raw.countryEligibility || '').trim(),
        requiredSkills: Array.isArray(raw.requiredSkills) ? raw.requiredSkills : [],
        experienceRequirements: (raw.experienceRequirements || '').trim(),
        paymentType: raw.paymentType || 'Unknown',
        paymentAmount: typeof raw.paymentAmount === 'number' ? raw.paymentAmount : null,
        currency: (raw.currency || '').trim(),
        estimatedDuration: (raw.estimatedDuration || '').trim(),
        difficulty: raw.difficulty || 'Unknown',
        competitionPrize: (raw.competitionPrize || '').trim(),
        priority: raw.priority || 'Medium',
        personalRelevanceScore: null,
        eligibilityStatus: raw.eligibilityStatus || 'Unknown',
        currentStatus: status,
        nextAction: (raw.nextAction || '').trim(),
        nextActionDate: raw.nextActionDate || '',
        followUpDate: raw.followUpDate || '',
        personalNotes: (raw.personalNotes || '').trim(),
        isVerified: Boolean(raw.isVerified ?? false),
        unverifiedFields: Array.isArray(raw.unverifiedFields) ? raw.unverifiedFields : [],
        activityHistory: [
          {
            id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            timestamp: now,
            action: 'CSV Import',
            details: `Imported via CSV with status "${status}".`,
            newStatus: status,
          },
        ],
        createdAt: now,
        updatedAt: now,
      };
      data.opportunities.unshift(opp);
      created.push(opp);
    }

    if (created.length > 0) {
      bumpDailyLog(data, 'opportunitiesResearched', created.length);
      writeWorkspace(data);
    }

    res.status(201).json({ created, skipped, dailyLogs: data.dailyLogs });
  });

  app.put('/api/opportunities/:id', (req, res) => {
    const { id } = req.params;
    const patch = req.body as Partial<Opportunity> & { activityNote?: string };
    if (!isSafeHttpUrl(patch.originalUrl) || !isSafeHttpUrl(patch.applicationUrl)) {
      res.status(400).json({ error: 'URLs must start with http:// or https://.' });
      return;
    }

    const data = readWorkspace();
    const idx = data.opportunities.findIndex((o) => o.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Opportunity not found.' });
      return;
    }

    const current = data.opportunities[idx];
    const now = new Date().toISOString();
    const newHistory = [...current.activityHistory];

    if (patch.currentStatus && patch.currentStatus !== current.currentStatus) {
      newHistory.unshift({
        id: `act_${Date.now()}`,
        timestamp: now,
        action: 'Status Changed',
        details: patch.activityNote || `Status updated from "${current.currentStatus}" to "${patch.currentStatus}".`,
        previousStatus: current.currentStatus,
        newStatus: patch.currentStatus,
      });
    } else if (patch.activityNote) {
      newHistory.unshift({
        id: `act_${Date.now()}`,
        timestamp: now,
        action: 'Updated',
        details: patch.activityNote,
      });
    }

    const updated: Opportunity = {
      ...current,
      ...patch,
      id: current.id,
      activityHistory: newHistory,
      createdAt: current.createdAt,
      updatedAt: now,
    };

    data.opportunities[idx] = updated;
    writeWorkspace(data);
    res.json({ opportunity: updated });
  });

  app.delete('/api/opportunities/:id', (req, res) => {
    const data = readWorkspace();
    const before = data.opportunities.length;
    data.opportunities = data.opportunities.filter((o) => o.id !== req.params.id);
    if (data.opportunities.length === before) {
      res.status(404).json({ error: 'Opportunity not found.' });
      return;
    }
    writeWorkspace(data);
    res.json({ ok: true });
  });

  // Applications CRUD
  app.post('/api/applications', (req, res) => {
    const p = req.body as Partial<Application>;
    if (!p.opportunityTitle?.trim()) {
      res.status(400).json({ error: 'Opportunity title is required.' });
      return;
    }
    if (!isSafeHttpUrl(p.applicationUrl)) {
      res.status(400).json({ error: 'Application URL must start with http:// or https://.' });
      return;
    }
    const data = readWorkspace();
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const appRecord: Application = {
      id: `app_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      opportunityId: p.opportunityId || '',
      opportunityTitle: p.opportunityTitle.trim(),
      organization: (p.organization || '').trim(),
      applicationUrl: (p.applicationUrl || '').trim(),
      dateApplied: p.dateApplied || today,
      applicationMethod: (p.applicationMethod || 'Online Portal').trim(),
      resumeVersion: (p.resumeVersion || '').trim(),
      coverLetterSummary: (p.coverLetterSummary || '').trim(),
      contactPerson: (p.contactPerson || '').trim(),
      contactEmail: (p.contactEmail || '').trim(),
      applicationStatus: p.applicationStatus || 'Submitted',
      assessmentRequirements: (p.assessmentRequirements || '').trim(),
      interviewDates: Array.isArray(p.interviewDates) ? p.interviewDates : [],
      lastCommunicationDate: p.lastCommunicationDate || p.dateApplied || today,
      nextFollowUpDate: p.nextFollowUpDate || '',
      outcome: (p.outcome || '').trim(),
      personalNotes: (p.personalNotes || '').trim(),
      timeline: [
        {
          id: `int_${Date.now()}`,
          timestamp: now,
          type: 'Applied',
          summary: `Application ${p.applicationStatus || 'Submitted'} via ${p.applicationMethod || 'Online Portal'}`,
          details: p.resumeVersion ? `Resume version: ${p.resumeVersion}` : 'Application logged.',
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    data.applications.unshift(appRecord);

    // Sync linked opportunity status if linked
    if (appRecord.opportunityId) {
      const oppIdx = data.opportunities.findIndex((o) => o.id === appRecord.opportunityId);
      if (oppIdx !== -1) {
        const prevStatus = data.opportunities[oppIdx].currentStatus;
        data.opportunities[oppIdx].currentStatus = 'Applied';
        data.opportunities[oppIdx].followUpDate = appRecord.nextFollowUpDate || data.opportunities[oppIdx].followUpDate;
        data.opportunities[oppIdx].updatedAt = now;
        data.opportunities[oppIdx].activityHistory.unshift({
          id: `act_${Date.now()}`,
          timestamp: now,
          action: 'Application Logged',
          details: `Submitted application via ${appRecord.applicationMethod}.`,
          previousStatus: prevStatus,
          newStatus: 'Applied',
        });
      }
    }

    bumpDailyLog(data, 'applicationsSubmitted', 1);
    writeWorkspace(data);
    res.status(201).json({ application: appRecord, opportunities: data.opportunities, dailyLogs: data.dailyLogs });
  });

  app.put('/api/applications/:id', (req, res) => {
    const p = req.body as Partial<Application> & { newInteraction?: Application['timeline'][number] };
    if (!isSafeHttpUrl(p.applicationUrl)) {
      res.status(400).json({ error: 'Application URL must start with http:// or https://.' });
      return;
    }
    const data = readWorkspace();
    const idx = data.applications.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    const current = data.applications[idx];
    const now = new Date().toISOString();
    const timeline = [...current.timeline];

    if (p.newInteraction) {
      timeline.unshift({
        ...p.newInteraction,
        id: p.newInteraction.id || `int_${Date.now()}`,
        timestamp: p.newInteraction.timestamp || now,
      });
    } else if (p.applicationStatus && p.applicationStatus !== current.applicationStatus) {
      timeline.unshift({
        id: `int_${Date.now()}`,
        timestamp: now,
        type: 'Status Change',
        summary: `Status changed to ${p.applicationStatus}`,
        details: `Previous status: ${current.applicationStatus}`,
      });
    }

    const updated: Application = {
      ...current,
      ...p,
      id: current.id,
      timeline,
      createdAt: current.createdAt,
      updatedAt: now,
    };
    data.applications[idx] = updated;
    writeWorkspace(data);
    res.json({ application: updated });
  });

  app.delete('/api/applications/:id', (req, res) => {
    const data = readWorkspace();
    data.applications = data.applications.filter((a) => a.id !== req.params.id);
    writeWorkspace(data);
    res.json({ ok: true });
  });

  // Follow-ups CRUD
  app.post('/api/follow-ups', (req, res) => {
    const p = req.body as Partial<FollowUp>;
    if (!p.opportunityTitle?.trim() || !p.dueDate) {
      res.status(400).json({ error: 'Opportunity title and due date are required.' });
      return;
    }
    const data = readWorkspace();
    const now = new Date().toISOString();
    const item: FollowUp = {
      id: `fup_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      opportunityId: p.opportunityId || '',
      applicationId: p.applicationId || '',
      opportunityTitle: p.opportunityTitle.trim(),
      organization: (p.organization || '').trim(),
      contactPerson: (p.contactPerson || '').trim(),
      contactEmail: (p.contactEmail || '').trim(),
      dueDate: p.dueDate,
      suggestedDate: p.suggestedDate || p.dueDate,
      status: p.status || 'Pending',
      draftMessage: p.draftMessage || '',
      recordedMessage: p.recordedMessage || '',
      communicationNotes: p.communicationNotes || '',
      completedAt: '',
      createdAt: now,
      updatedAt: now,
    };
    data.followUps.unshift(item);
    writeWorkspace(data);
    res.status(201).json({ followUp: item });
  });

  app.put('/api/follow-ups/:id', (req, res) => {
    const p = req.body as Partial<FollowUp>;
    const data = readWorkspace();
    const idx = data.followUps.findIndex((f) => f.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Follow-up not found.' });
      return;
    }
    const current = data.followUps[idx];
    const now = new Date().toISOString();
    const becomingCompleted = p.status === 'Completed' && current.status !== 'Completed';

    const updated: FollowUp = {
      ...current,
      ...p,
      id: current.id,
      completedAt: becomingCompleted ? now : p.completedAt ?? current.completedAt,
      createdAt: current.createdAt,
      updatedAt: now,
    };
    data.followUps[idx] = updated;

    if (becomingCompleted) {
      bumpDailyLog(data, 'followUpsCompleted', 1);
      if (updated.applicationId) {
        const appIdx = data.applications.findIndex((a) => a.id === updated.applicationId);
        if (appIdx !== -1) {
          data.applications[appIdx].lastCommunicationDate = now.slice(0, 10);
          data.applications[appIdx].timeline.unshift({
            id: `int_${Date.now()}`,
            timestamp: now,
            type: 'Follow-up',
            summary: 'Follow-up completed',
            details: updated.communicationNotes || updated.recordedMessage || 'Marked follow-up complete.',
          });
          data.applications[appIdx].updatedAt = now;
        }
      }
    }

    writeWorkspace(data);
    res.json({ followUp: updated, applications: data.applications, dailyLogs: data.dailyLogs });
  });

  app.delete('/api/follow-ups/:id', (req, res) => {
    const data = readWorkspace();
    data.followUps = data.followUps.filter((f) => f.id !== req.params.id);
    writeWorkspace(data);
    res.json({ ok: true });
  });

  // AI Training CRUD
  app.post('/api/ai-training', (req, res) => {
    const p = req.body as Partial<AiTrainingPlatform>;
    if (!p.platform?.trim()) {
      res.status(400).json({ error: 'Platform name is required.' });
      return;
    }
    if (!isSafeHttpUrl(p.registrationUrl)) {
      res.status(400).json({ error: 'Registration URL must start with http:// or https://.' });
      return;
    }
    const data = readWorkspace();
    const now = new Date().toISOString();
    const item: AiTrainingPlatform = {
      id: `ait_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      opportunityId: p.opportunityId || '',
      platform: p.platform.trim(),
      category: p.category || 'RLHF',
      taskType: (p.taskType || '').trim(),
      registrationUrl: (p.registrationUrl || '').trim(),
      assessmentRequirements: (p.assessmentRequirements || '').trim(),
      countryEligibility: (p.countryEligibility || '').trim(),
      paymentMethod: (p.paymentMethod || '').trim(),
      hourlyRate: typeof p.hourlyRate === 'number' ? p.hourlyRate : null,
      currency: (p.currency || 'USD').trim(),
      paymentInfo: (p.paymentInfo || '').trim(),
      applicationStatus: p.applicationStatus || 'Discovered',
      qualificationStatus: p.qualificationStatus || 'Not Started',
      assessmentResults: (p.assessmentResults || '').trim(),
      workAvailability: p.workAvailability || 'Unknown',
      hoursWorked: typeof p.hoursWorked === 'number' ? p.hoursWorked : 0,
      earnings: typeof p.earnings === 'number' ? p.earnings : 0,
      paymentHistory: Array.isArray(p.paymentHistory) ? p.paymentHistory : [],
      notes: (p.notes || '').trim(),
      createdAt: now,
      updatedAt: now,
    };
    data.aiTraining.unshift(item);
    writeWorkspace(data);
    res.status(201).json({ item });
  });

  app.put('/api/ai-training/:id', (req, res) => {
    const p = req.body as Partial<AiTrainingPlatform>;
    if (!isSafeHttpUrl(p.registrationUrl)) {
      res.status(400).json({ error: 'Registration URL must start with http:// or https://.' });
      return;
    }
    const data = readWorkspace();
    const idx = data.aiTraining.findIndex((i) => i.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'AI training record not found.' });
      return;
    }
    const now = new Date().toISOString();
    const updated: AiTrainingPlatform = {
      ...data.aiTraining[idx],
      ...p,
      id: data.aiTraining[idx].id,
      createdAt: data.aiTraining[idx].createdAt,
      updatedAt: now,
    };
    data.aiTraining[idx] = updated;
    writeWorkspace(data);
    res.json({ item: updated });
  });

  app.delete('/api/ai-training/:id', (req, res) => {
    const data = readWorkspace();
    data.aiTraining = data.aiTraining.filter((i) => i.id !== req.params.id);
    writeWorkspace(data);
    res.json({ ok: true });
  });

  // ML Competitions CRUD
  app.post('/api/competitions', (req, res) => {
    const p = req.body as Partial<MlCompetition>;
    if (!p.name?.trim()) {
      res.status(400).json({ error: 'Competition name is required.' });
      return;
    }
    if (!isSafeHttpUrl(p.competitionUrl) || !isSafeHttpUrl(p.datasetUrl)) {
      res.status(400).json({ error: 'URLs must start with http:// or https://.' });
      return;
    }
    const data = readWorkspace();
    const now = new Date().toISOString();
    const item: MlCompetition = {
      id: `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      opportunityId: p.opportunityId || '',
      name: p.name.trim(),
      platform: (p.platform || '').trim(),
      competitionUrl: (p.competitionUrl || '').trim(),
      hostOrganization: (p.hostOrganization || '').trim(),
      problemDescription: (p.problemDescription || '').trim(),
      datasetUrl: (p.datasetUrl || '').trim(),
      datasetInfo: (p.datasetInfo || '').trim(),
      startDate: p.startDate || '',
      submissionDeadline: p.submissionDeadline || '',
      prizeInfo: (p.prizeInfo || '').trim(),
      evaluationMetric: (p.evaluationMetric || '').trim(),
      rules: (p.rules || '').trim(),
      eligibilityRequirements: (p.eligibilityRequirements || '').trim(),
      hardwareRequirements: (p.hardwareRequirements || '').trim(),
      requiredTools: Array.isArray(p.requiredTools) ? p.requiredTools : [],
      difficulty: p.difficulty || 'Intermediate',
      currentRanking: (p.currentRanking || '').trim(),
      personalScore: (p.personalScore || '').trim(),
      status: p.status || 'Discovered',
      teamInfo: (p.teamInfo || 'Solo').trim(),
      researchNotes: (p.researchNotes || '').trim(),
      experimentLogs: Array.isArray(p.experimentLogs) ? p.experimentLogs : [],
      submissionHistory: Array.isArray(p.submissionHistory) ? p.submissionHistory : [],
      notes: (p.notes || '').trim(),
      lessonsLearned: (p.lessonsLearned || '').trim(),
      createdAt: now,
      updatedAt: now,
    };
    data.competitions.unshift(item);
    bumpDailyLog(data, 'competitionActivities', 1);
    writeWorkspace(data);
    res.status(201).json({ competition: item, dailyLogs: data.dailyLogs });
  });

  app.put('/api/competitions/:id', (req, res) => {
    const p = req.body as Partial<MlCompetition>;
    if (!isSafeHttpUrl(p.competitionUrl) || !isSafeHttpUrl(p.datasetUrl)) {
      res.status(400).json({ error: 'URLs must start with http:// or https://.' });
      return;
    }
    const data = readWorkspace();
    const idx = data.competitions.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Competition not found.' });
      return;
    }
    const now = new Date().toISOString();
    const updated: MlCompetition = {
      ...data.competitions[idx],
      ...p,
      id: data.competitions[idx].id,
      createdAt: data.competitions[idx].createdAt,
      updatedAt: now,
    };
    data.competitions[idx] = updated;
    bumpDailyLog(data, 'competitionActivities', 1);
    writeWorkspace(data);
    res.json({ competition: updated, dailyLogs: data.dailyLogs });
  });

  app.delete('/api/competitions/:id', (req, res) => {
    const data = readWorkspace();
    data.competitions = data.competitions.filter((c) => c.id !== req.params.id);
    writeWorkspace(data);
    res.json({ ok: true });
  });

  // Tasks CRUD + Recurring spawn
  app.post('/api/tasks', (req, res) => {
    const p = req.body as Partial<DailyTask>;
    if (!p.title?.trim()) {
      res.status(400).json({ error: 'Task title is required.' });
      return;
    }
    const data = readWorkspace();
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const task: DailyTask = {
      id: `tsk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: p.title.trim(),
      description: (p.description || '').trim(),
      category: p.category || 'Other',
      relatedOpportunityId: p.relatedOpportunityId || '',
      relatedOpportunityTitle: (p.relatedOpportunityTitle || '').trim(),
      relatedCompetitionId: p.relatedCompetitionId || '',
      priority: p.priority || 'Medium',
      estimatedMinutes: typeof p.estimatedMinutes === 'number' ? p.estimatedMinutes : 30,
      dueDate: p.dueDate || today,
      status: p.status || 'Todo',
      completionDate: p.status === 'Completed' ? today : '',
      recurrence: p.recurrence || 'none',
      notes: (p.notes || '').trim(),
      createdAt: now,
      updatedAt: now,
    };
    data.tasks.unshift(task);
    writeWorkspace(data);
    res.status(201).json({ task });
  });

  app.put('/api/tasks/:id', (req, res) => {
    const p = req.body as Partial<DailyTask>;
    const data = readWorkspace();
    const idx = data.tasks.findIndex((t) => t.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    const current = data.tasks[idx];
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const becomingCompleted = p.status === 'Completed' && current.status !== 'Completed';

    const updated: DailyTask = {
      ...current,
      ...p,
      id: current.id,
      completionDate: becomingCompleted ? today : p.status && p.status !== 'Completed' ? '' : current.completionDate,
      createdAt: current.createdAt,
      updatedAt: now,
    };
    data.tasks[idx] = updated;

    let spawnedTask: DailyTask | null = null;
    if (becomingCompleted) {
      bumpDailyLog(data, 'tasksCompleted', 1);
      if (updated.category === 'Learning') {
        bumpDailyLog(data, 'learningActivities', 1);
      }
      if (updated.recurrence === 'daily' || updated.recurrence === 'weekly') {
        const baseDate = new Date(`${updated.dueDate || today}T00:00:00Z`);
        baseDate.setUTCDate(baseDate.getUTCDate() + (updated.recurrence === 'daily' ? 1 : 7));
        const nextDue = baseDate.toISOString().slice(0, 10);
        spawnedTask = {
          ...updated,
          id: `tsk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          dueDate: nextDue,
          status: 'Todo',
          completionDate: '',
          createdAt: now,
          updatedAt: now,
        };
        data.tasks.unshift(spawnedTask);
      }
    }

    writeWorkspace(data);
    res.json({ task: updated, spawnedTask, dailyLogs: data.dailyLogs });
  });

  app.delete('/api/tasks/:id', (req, res) => {
    const data = readWorkspace();
    data.tasks = data.tasks.filter((t) => t.id !== req.params.id);
    writeWorkspace(data);
    res.json({ ok: true });
  });

  // Notes CRUD
  app.post('/api/notes', (req, res) => {
    const p = req.body as Partial<NoteItem>;
    if (!p.title?.trim()) {
      res.status(400).json({ error: 'Note title is required.' });
      return;
    }
    const data = readWorkspace();
    const now = new Date().toISOString();
    const note: NoteItem = {
      id: `nte_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: p.title.trim(),
      content: p.content || '',
      entityType: p.entityType || 'General Research',
      relatedId: p.relatedId || '',
      relatedLabel: (p.relatedLabel || '').trim(),
      tags: Array.isArray(p.tags) ? p.tags : [],
      createdAt: now,
      updatedAt: now,
    };
    data.notes.unshift(note);
    writeWorkspace(data);
    res.status(201).json({ note });
  });

  app.put('/api/notes/:id', (req, res) => {
    const p = req.body as Partial<NoteItem>;
    const data = readWorkspace();
    const idx = data.notes.findIndex((n) => n.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }
    const now = new Date().toISOString();
    const updated: NoteItem = {
      ...data.notes[idx],
      ...p,
      id: data.notes[idx].id,
      createdAt: data.notes[idx].createdAt,
      updatedAt: now,
    };
    data.notes[idx] = updated;
    writeWorkspace(data);
    res.json({ note: updated });
  });

  app.delete('/api/notes/:id', (req, res) => {
    const data = readWorkspace();
    data.notes = data.notes.filter((n) => n.id !== req.params.id);
    writeWorkspace(data);
    res.json({ ok: true });
  });

  // Settings & Daily Log updates
  app.put('/api/settings', (req, res) => {
    const patch = req.body as Partial<WorkspaceSettings>;
    const data = readWorkspace();
    data.settings = {
      ...DEFAULT_SETTINGS,
      ...data.settings,
      ...patch,
      scoringWeights: {
        ...DEFAULT_SETTINGS.scoringWeights,
        ...data.settings.scoringWeights,
        ...(patch.scoringWeights ?? {}),
      },
      dismissedNotificationIds: Array.isArray(patch.dismissedNotificationIds)
        ? patch.dismissedNotificationIds
        : data.settings.dismissedNotificationIds,
    };
    writeWorkspace(data);
    res.json({ settings: data.settings });
  });

  app.post('/api/daily-logs/increment', (req, res) => {
    const { field, delta = 1 } = req.body ?? {};
    const allowed = [
      'opportunitiesResearched',
      'applicationsSubmitted',
      'followUpsCompleted',
      'competitionActivities',
      'learningActivities',
      'tasksCompleted',
    ] as const;
    if (!allowed.includes(field)) {
      res.status(400).json({ error: 'Invalid daily activity field.' });
      return;
    }
    const data = readWorkspace();
    bumpDailyLog(data, field, Number(delta) || 1);
    writeWorkspace(data);
    res.json({ dailyLogs: data.dailyLogs });
  });

  // Backup Export & Restore
  app.get('/api/backup/export', (_req, res) => {
    const data = readWorkspace();
    res.setHeader('Content-Disposition', `attachment; filename="opportunity-os-backup-${new Date().toISOString().slice(0, 10)}.json"`);
    res.json(data);
  });

  app.post('/api/backup/restore', (req, res) => {
    const payload = req.body as Partial<WorkspaceData>;
    if (!payload || typeof payload !== 'object' || !Array.isArray(payload.opportunities)) {
      res.status(400).json({ error: 'Invalid backup JSON structure.' });
      return;
    }
    const empty = createEmptyWorkspace();
    const restored: WorkspaceData = {
      opportunities: payload.opportunities || [],
      applications: Array.isArray(payload.applications) ? payload.applications : [],
      followUps: Array.isArray(payload.followUps) ? payload.followUps : [],
      aiTraining: Array.isArray(payload.aiTraining) ? payload.aiTraining : [],
      competitions: Array.isArray(payload.competitions) ? payload.competitions : [],
      tasks: Array.isArray(payload.tasks) ? payload.tasks : [],
      notes: Array.isArray(payload.notes) ? payload.notes : [],
      dailyLogs: Array.isArray(payload.dailyLogs) ? payload.dailyLogs : [],
      settings: {
        ...empty.settings,
        ...(payload.settings ?? {}),
        scoringWeights: {
          ...empty.settings.scoringWeights,
          ...(payload.settings?.scoringWeights ?? {}),
        },
      },
    };
    writeWorkspace(restored);
    res.json(restored);
  });

  app.post('/api/workspace/reset', (_req, res) => {
    const empty = createEmptyWorkspace();
    writeWorkspace(empty);
    res.json(empty);
  });

  // Vite / Static Frontend
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Opportunity OS server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
