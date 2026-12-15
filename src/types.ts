export type OpportunityStatus =
  | 'Discovered'
  | 'To Research'
  | 'Interested'
  | 'Eligibility Checking'
  | 'Ready to Apply'
  | 'Application in Progress'
  | 'Applied'
  | 'Assessment'
  | 'Interview'
  | 'Accepted'
  | 'Rejected'
  | 'Expired'
  | 'On Hold'
  | 'Not Suitable';

export const OPPORTUNITY_STATUSES: OpportunityStatus[] = [
  'Discovered',
  'To Research',
  'Interested',
  'Eligibility Checking',
  'Ready to Apply',
  'Application in Progress',
  'Applied',
  'Assessment',
  'Interview',
  'Accepted',
  'Rejected',
  'Expired',
  'On Hold',
  'Not Suitable',
];

export type OpportunityCategory =
  | 'AI Training'
  | 'ML Competition'
  | 'AI/ML Engineering'
  | 'Research & Fellowship'
  | 'Technical Contract'
  | 'Full-Time Job'
  | 'Internship'
  | 'Grant / Hackathon'
  | 'Other';

export const OPPORTUNITY_CATEGORIES: OpportunityCategory[] = [
  'AI Training',
  'ML Competition',
  'AI/ML Engineering',
  'Research & Fellowship',
  'Technical Contract',
  'Full-Time Job',
  'Internship',
  'Grant / Hackathon',
  'Other',
];

export type PaymentType =
  | 'Hourly'
  | 'Per Task'
  | 'Monthly'
  | 'Annual Salary'
  | 'Fixed Contract'
  | 'Prize Pool'
  | 'Unpaid / Learning'
  | 'Unknown';

export type EligibilityStatus =
  | 'Eligible'
  | 'Likely Eligible'
  | 'Needs Verification'
  | 'Ineligible'
  | 'Unknown';

export type DifficultyLevel = 'Entry' | 'Intermediate' | 'Advanced' | 'Expert' | 'Unknown';

export type PriorityLevel = 'Critical' | 'High' | 'Medium' | 'Low';

export type RemoteAvailability = 'Remote' | 'Hybrid' | 'On-site' | 'Unknown';

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  action: string;
  details: string;
  previousStatus?: OpportunityStatus;
  newStatus?: OpportunityStatus;
}

export interface Opportunity {
  id: string;
  title: string;
  organization: string;
  description: string;
  category: OpportunityCategory;
  subcategory: string;
  originalUrl: string;
  applicationUrl: string;
  discoverySource: string;
  dateDiscovered: string; // YYYY-MM-DD
  deadline: string; // YYYY-MM-DD or ''
  location: string;
  remoteAvailability: RemoteAvailability;
  countryEligibility: string;
  requiredSkills: string[];
  experienceRequirements: string;
  paymentType: PaymentType;
  paymentAmount: number | null;
  currency: string;
  estimatedDuration: string;
  difficulty: DifficultyLevel;
  competitionPrize: string;
  priority: PriorityLevel;
  personalRelevanceScore: number | null; // 0-100 manual override or null for auto
  eligibilityStatus: EligibilityStatus;
  currentStatus: OpportunityStatus;
  nextAction: string;
  nextActionDate: string; // YYYY-MM-DD or ''
  followUpDate: string; // YYYY-MM-DD or ''
  personalNotes: string;
  isVerified: boolean;
  unverifiedFields: string[];
  activityHistory: ActivityLogEntry[];
  createdAt: string;
  updatedAt: string;
}

export type ApplicationStatus =
  | 'Drafting'
  | 'Submitted'
  | 'Under Review'
  | 'Assessment Invited'
  | 'Assessment Completed'
  | 'Interview Scheduled'
  | 'Interview Completed'
  | 'Offer / Accepted'
  | 'Rejected'
  | 'Withdrawn'
  | 'No Response';

export interface ApplicationInteraction {
  id: string;
  timestamp: string;
  type: 'Applied' | 'Follow-up' | 'Email' | 'Assessment' | 'Interview' | 'Note' | 'Status Change';
  summary: string;
  details: string;
}

export interface Application {
  id: string;
  opportunityId: string;
  opportunityTitle: string;
  organization: string;
  applicationUrl: string;
  dateApplied: string; // YYYY-MM-DD
  applicationMethod: string;
  resumeVersion: string;
  coverLetterSummary: string;
  contactPerson: string;
  contactEmail: string;
  applicationStatus: ApplicationStatus;
  assessmentRequirements: string;
  interviewDates: string[];
  lastCommunicationDate: string;
  nextFollowUpDate: string;
  outcome: string;
  personalNotes: string;
  timeline: ApplicationInteraction[];
  createdAt: string;
  updatedAt: string;
}

export type FollowUpStatus = 'Pending' | 'Completed' | 'Rescheduled' | 'Skipped';

export interface FollowUp {
  id: string;
  opportunityId: string;
  applicationId: string;
  opportunityTitle: string;
  organization: string;
  contactPerson: string;
  contactEmail: string;
  dueDate: string; // YYYY-MM-DD
  suggestedDate: string;
  status: FollowUpStatus;
  draftMessage: string;
  recordedMessage: string;
  communicationNotes: string;
  completedAt: string;
  createdAt: string;
  updatedAt: string;
}

export type AiTrainingCategory =
  | 'AI Data Annotation'
  | 'RLHF'
  | 'AI Model Evaluation'
  | 'Model Response Ranking'
  | 'AI Safety Evaluation'
  | 'Coding Evaluation'
  | 'Expert AI Feedback'
  | 'Data Labeling'
  | 'AI Red-Teaming'
  | 'AI Training Contracts';

export const AI_TRAINING_CATEGORIES: AiTrainingCategory[] = [
  'AI Data Annotation',
  'RLHF',
  'AI Model Evaluation',
  'Model Response Ranking',
  'AI Safety Evaluation',
  'Coding Evaluation',
  'Expert AI Feedback',
  'Data Labeling',
  'AI Red-Teaming',
  'AI Training Contracts',
];

export interface PaymentEntry {
  id: string;
  date: string;
  amount: number;
  currency: string;
  hours: number;
  note: string;
}

export interface AiTrainingPlatform {
  id: string;
  opportunityId: string;
  platform: string;
  category: AiTrainingCategory;
  taskType: string;
  registrationUrl: string;
  assessmentRequirements: string;
  countryEligibility: string;
  paymentMethod: string;
  hourlyRate: number | null;
  currency: string;
  paymentInfo: string;
  applicationStatus: string;
  qualificationStatus: 'Not Started' | 'Pending Assessment' | 'Qualified' | 'Waitlisted' | 'Failed';
  assessmentResults: string;
  workAvailability: 'Active Tasks' | 'Limited' | 'Empty Queue' | 'Unknown';
  hoursWorked: number;
  earnings: number;
  paymentHistory: PaymentEntry[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type CompetitionStatus =
  | 'Discovered'
  | 'Researching'
  | 'Joined'
  | 'Dataset Downloaded'
  | 'Exploratory Analysis'
  | 'Baseline Completed'
  | 'Model Development'
  | 'Validation'
  | 'Submission Ready'
  | 'Submitted'
  | 'Completed'
  | 'Won'
  | 'Abandoned';

export const COMPETITION_STATUSES: CompetitionStatus[] = [
  'Discovered',
  'Researching',
  'Joined',
  'Dataset Downloaded',
  'Exploratory Analysis',
  'Baseline Completed',
  'Model Development',
  'Validation',
  'Submission Ready',
  'Submitted',
  'Completed',
  'Won',
  'Abandoned',
];

export interface ExperimentLog {
  id: string;
  date: string;
  modelVersion: string;
  hypothesis: string;
  validationScore: string;
  notes: string;
}

export interface CompetitionSubmission {
  id: string;
  date: string;
  modelVersion: string;
  publicScore: string;
  notes: string;
}

export interface MlCompetition {
  id: string;
  opportunityId: string;
  name: string;
  platform: string;
  competitionUrl: string;
  hostOrganization: string;
  problemDescription: string;
  datasetUrl: string;
  datasetInfo: string;
  startDate: string;
  submissionDeadline: string;
  prizeInfo: string;
  evaluationMetric: string;
  rules: string;
  eligibilityRequirements: string;
  hardwareRequirements: string;
  requiredTools: string[];
  difficulty: DifficultyLevel;
  currentRanking: string;
  personalScore: string;
  status: CompetitionStatus;
  teamInfo: string;
  researchNotes: string;
  experimentLogs: ExperimentLog[];
  submissionHistory: CompetitionSubmission[];
  notes: string;
  lessonsLearned: string;
  createdAt: string;
  updatedAt: string;
}

export type TaskStatus = 'Todo' | 'In Progress' | 'Completed' | 'Postponed';

export interface DailyTask {
  id: string;
  title: string;
  description: string;
  category: 'Discovery' | 'Application' | 'Follow-up' | 'AI Training' | 'ML Competition' | 'Learning' | 'Review' | 'Other';
  relatedOpportunityId: string;
  relatedOpportunityTitle: string;
  relatedCompetitionId: string;
  priority: PriorityLevel;
  estimatedMinutes: number;
  dueDate: string; // YYYY-MM-DD
  status: TaskStatus;
  completionDate: string; // YYYY-MM-DD or ''
  recurrence: 'none' | 'daily' | 'weekly';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type NoteEntityType =
  | 'Opportunity'
  | 'Application'
  | 'Company'
  | 'Competition'
  | 'AI Training'
  | 'General Research';

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  entityType: NoteEntityType;
  relatedId: string;
  relatedLabel: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ScoringWeights {
  relevance: number;
  eligibility: number;
  payment: number;
  skillGrowth: number;
  timeFit: number;
  competitionLevel: number;
  deadlineUrgency: number;
}

export interface WorkspaceSettings {
  theme: 'light' | 'dark';
  userName: string;
  targetGoalSummary: string;
  scoringWeights: ScoringWeights;
  deadlineWarningDays: number;
  defaultFollowUpDays: number;
  dailyTaskTarget: number;
  dismissedNotificationIds: string[];
}

export interface DailyActivityLog {
  date: string; // YYYY-MM-DD
  opportunitiesResearched: number;
  applicationsSubmitted: number;
  followUpsCompleted: number;
  competitionActivities: number;
  learningActivities: number;
  tasksCompleted: number;
}

export interface WorkspaceData {
  opportunities: Opportunity[];
  applications: Application[];
  followUps: FollowUp[];
  aiTraining: AiTrainingPlatform[];
  competitions: MlCompetition[];
  tasks: DailyTask[];
  notes: NoteItem[];
  dailyLogs: DailyActivityLog[];
  settings: WorkspaceSettings;
}

export type NavSection =
  | 'dashboard'
  | 'discover'
  | 'opportunities'
  | 'applications'
  | 'followups'
  | 'aitraining'
  | 'competitions'
  | 'tasks'
  | 'notes'
  | 'analytics'
  | 'settings';

export interface AppNotification {
  id: string;
  type: 'followup' | 'deadline' | 'competition' | 'assessment' | 'interview' | 'task';
  severity: 'critical' | 'warning' | 'info';
  title: string;
  detail: string;
  date: string;
  targetSection: NavSection;
  targetId?: string;
}
