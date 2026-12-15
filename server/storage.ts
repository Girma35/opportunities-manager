import fs from 'fs';
import path from 'path';
import type { WorkspaceData, WorkspaceSettings } from '../src/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'opportunity-os.json');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');

export const DEFAULT_SETTINGS: WorkspaceSettings = {
  theme: 'light',
  userName: 'Personal Workspace',
  targetGoalSummary:
    '1.75-Year Plan: AI training & model evaluation, ML competitions, practical AI/ML portfolio, and paid technical roles.',
  scoringWeights: {
    relevance: 25,
    eligibility: 20,
    payment: 20,
    skillGrowth: 15,
    timeFit: 8,
    competitionLevel: 6,
    deadlineUrgency: 6,
  },
  deadlineWarningDays: 7,
  defaultFollowUpDays: 5,
  dailyTaskTarget: 3,
  dismissedNotificationIds: [],
};

export function createEmptyWorkspace(): WorkspaceData {
  return {
    opportunities: [],
    applications: [],
    followUps: [],
    aiTraining: [],
    competitions: [],
    tasks: [],
    notes: [],
    dailyLogs: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

function ensureDirectories(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }
}

export function readWorkspace(): WorkspaceData {
  ensureDirectories();
  if (!fs.existsSync(DB_FILE)) {
    const empty = createEmptyWorkspace();
    writeWorkspace(empty);
    return empty;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<WorkspaceData>;
    const base = createEmptyWorkspace();
    return {
      opportunities: Array.isArray(parsed.opportunities) ? parsed.opportunities : [],
      applications: Array.isArray(parsed.applications) ? parsed.applications : [],
      followUps: Array.isArray(parsed.followUps) ? parsed.followUps : [],
      aiTraining: Array.isArray(parsed.aiTraining) ? parsed.aiTraining : [],
      competitions: Array.isArray(parsed.competitions) ? parsed.competitions : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      dailyLogs: Array.isArray(parsed.dailyLogs) ? parsed.dailyLogs : [],
      settings: {
        ...base.settings,
        ...(parsed.settings ?? {}),
        scoringWeights: {
          ...base.settings.scoringWeights,
          ...(parsed.settings?.scoringWeights ?? {}),
        },
        dismissedNotificationIds: Array.isArray(parsed.settings?.dismissedNotificationIds)
          ? parsed.settings.dismissedNotificationIds
          : [],
      },
    };
  } catch (error) {
    console.error('Failed to read workspace JSON, returning empty workspace:', error);
    return createEmptyWorkspace();
  }
}

export function writeWorkspace(data: WorkspaceData): void {
  ensureDirectories();
  const tempFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  const serialized = JSON.stringify(data, null, 2);
  fs.writeFileSync(tempFile, serialized, 'utf-8');
  fs.renameSync(tempFile, DB_FILE);

  // Maintain one rolling daily snapshot in data/backups for long-term recovery
  const today = new Date().toISOString().slice(0, 10);
  const dailyBackupPath = path.join(BACKUP_DIR, `backup-${today}.json`);
  if (!fs.existsSync(dailyBackupPath)) {
    fs.writeFileSync(dailyBackupPath, serialized, 'utf-8');
  }
}
