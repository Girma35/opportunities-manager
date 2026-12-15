import type { Application, Opportunity, ScoringWeights } from '../types.ts';
import { daysBetween, todayStr } from './dateUtils.ts';

export interface ScoreFactorBreakdown {
  key: keyof ScoringWeights;
  label: string;
  weight: number;
  rawScore: number; // 0-100
  weightedPoints: number;
  reason: string;
  hasEvidence: boolean;
}

export interface OpportunityScoreResult {
  totalScore: number; // 0-100
  isManualOverride: boolean;
  factors: ScoreFactorBreakdown[];
  acceptanceEstimate: string;
  acceptanceConfidence: 'None' | 'Low' | 'Moderate';
  summaryReasons: string[];
}

export function calculateOpportunityScore(
  opp: Opportunity,
  weights: ScoringWeights,
  allOpportunities: Opportunity[] = [],
  allApplications: Application[] = [],
): OpportunityScoreResult {
  const totalWeight =
    weights.relevance +
    weights.eligibility +
    weights.payment +
    weights.skillGrowth +
    weights.timeFit +
    weights.competitionLevel +
    weights.deadlineUrgency;

  const normFactor = totalWeight > 0 ? 100 / totalWeight : 1;

  // 1. Relevance to 1.75-year AI Training / ML Competition / AI Engineering goals
  let relRaw = 45;
  let relReason = 'General technical opportunity.';
  if (opp.category === 'AI Training') {
    relRaw = 95;
    relReason = 'Directly aligned with primary AI training & model evaluation focus.';
  } else if (opp.category === 'ML Competition') {
    relRaw = 92;
    relReason = 'Directly aligned with machine learning competition focus.';
  } else if (opp.category === 'AI/ML Engineering' || opp.category === 'Research & Fellowship') {
    relRaw = 88;
    relReason = 'Builds core AI/ML engineering experience toward long-term role.';
  } else if (opp.category === 'Technical Contract' || opp.category === 'Full-Time Job') {
    relRaw = 78;
    relReason = 'Supports paid technical experience and stable job target.';
  } else if (opp.category === 'Internship' || opp.category === 'Grant / Hackathon') {
    relRaw = 70;
    relReason = 'Supports practical AI/ML skill building.';
  }

  // 2. Eligibility
  let eligRaw = 40;
  let eligReason = 'Eligibility status is unverified.';
  let eligEvidence = false;
  if (opp.eligibilityStatus === 'Eligible') {
    eligRaw = 100;
    eligReason = 'Confirmed eligible.';
    eligEvidence = true;
  } else if (opp.eligibilityStatus === 'Likely Eligible') {
    eligRaw = 78;
    eligReason = 'Likely eligible based on posted requirements.';
    eligEvidence = true;
  } else if (opp.eligibilityStatus === 'Needs Verification') {
    eligRaw = 45;
    eligReason = 'Eligibility requires verification before investing time.';
  } else if (opp.eligibilityStatus === 'Ineligible') {
    eligRaw = 5;
    eligReason = 'Marked ineligible.';
    eligEvidence = true;
  }

  // 3. Payment Potential
  let payRaw = 40;
  let payReason = 'Payment details unverified.';
  let payEvidence = false;
  if (opp.paymentType === 'Unpaid / Learning') {
    payRaw = 25;
    payReason = 'Unpaid / learning-only opportunity.';
    payEvidence = true;
  } else if (opp.paymentAmount !== null && opp.paymentAmount > 0) {
    payEvidence = true;
    if (opp.paymentType === 'Hourly') {
      payRaw = opp.paymentAmount >= 40 ? 95 : opp.paymentAmount >= 25 ? 80 : 65;
      payReason = `Hourly rate recorded (${opp.currency || 'USD'} ${opp.paymentAmount}/hr).`;
    } else if (opp.paymentType === 'Prize Pool') {
      payRaw = opp.paymentAmount >= 10000 ? 85 : 65;
      payReason = `Competition prize pool (${opp.currency || 'USD'} ${opp.paymentAmount.toLocaleString()}).`;
    } else {
      payRaw = 85;
      payReason = `${opp.paymentType} compensation recorded (${opp.currency || 'USD'} ${opp.paymentAmount.toLocaleString()}).`;
    }
  } else if (opp.competitionPrize) {
    payRaw = 70;
    payReason = `Prize recorded: ${opp.competitionPrize}.`;
    payEvidence = true;
  } else if (opp.paymentType !== 'Unknown') {
    payRaw = 60;
    payReason = `${opp.paymentType} payment type indicated; exact amount unverified.`;
    payEvidence = true;
  }

  // 4. Skill Development
  let skillRaw = 50;
  let skillReason = 'No specific required skills recorded yet.';
  let skillEvidence = false;
  if (opp.requiredSkills.length > 0) {
    skillEvidence = true;
    const aiKeywords = ['python', 'pytorch', 'tensorflow', 'llm', 'rlhf', 'ml', 'ai', 'nlp', 'eval', 'vision'];
    const matches = opp.requiredSkills.filter((s) => aiKeywords.some((k) => s.toLowerCase().includes(k))).length;
    skillRaw = Math.min(100, 60 + matches * 12 + opp.requiredSkills.length * 3);
    skillReason = `Exercises ${opp.requiredSkills.slice(0, 4).join(', ')}.`;
  } else if (opp.category === 'ML Competition' || opp.category === 'AI Training') {
    skillRaw = 75;
    skillReason = 'Strong practical AI/ML skill development expected.';
  }

  // 5. Time Fit
  let timeRaw = 60;
  let timeReason = 'Estimated duration not specified.';
  let timeEvidence = false;
  if (opp.estimatedDuration) {
    timeEvidence = true;
    const lower = opp.estimatedDuration.toLowerCase();
    if (lower.includes('hour') || lower.includes('week') || lower.includes('flexible')) {
      timeRaw = 88;
      timeReason = `Manageable commitment (${opp.estimatedDuration}).`;
    } else {
      timeRaw = 72;
      timeReason = `Duration recorded (${opp.estimatedDuration}).`;
    }
  }

  // 6. Competition Level / Difficulty proxy
  let compRaw = 55;
  let compReason = 'Difficulty/competition level unknown.';
  let compEvidence = false;
  if (opp.difficulty !== 'Unknown') {
    compEvidence = true;
    if (opp.difficulty === 'Entry') {
      compRaw = 88;
      compReason = 'Entry-level barrier; lower competition friction.';
    } else if (opp.difficulty === 'Intermediate') {
      compRaw = 75;
      compReason = 'Intermediate difficulty; balanced competition.';
    } else if (opp.difficulty === 'Advanced') {
      compRaw = 58;
      compReason = 'Advanced barrier; higher preparation required.';
    } else {
      compRaw = 42;
      compReason = 'Expert-level competition.';
    }
  }

  // 7. Deadline Urgency
  let deadRaw = 50;
  let deadReason = 'No fixed deadline recorded.';
  let deadEvidence = false;
  if (opp.deadline) {
    deadEvidence = true;
    const daysLeft = daysBetween(todayStr(), opp.deadline);
    if (daysLeft < 0) {
      deadRaw = 0;
      deadReason = `Deadline passed ${Math.abs(daysLeft)} day(s) ago.`;
    } else if (daysLeft <= 3) {
      deadRaw = 98;
      deadReason = `Urgent: closes in ${daysLeft} day(s).`;
    } else if (daysLeft <= 10) {
      deadRaw = 85;
      deadReason = `Closing soon (${daysLeft} days remaining).`;
    } else if (daysLeft <= 30) {
      deadRaw = 68;
      deadReason = `${daysLeft} days remaining.`;
    } else {
      deadRaw = 50;
      deadReason = `Long runway (${daysLeft} days remaining).`;
    }
  }

  const factors: ScoreFactorBreakdown[] = [
    {
      key: 'relevance',
      label: 'Goal Relevance',
      weight: weights.relevance,
      rawScore: relRaw,
      weightedPoints: (relRaw * weights.relevance * normFactor) / 100,
      reason: relReason,
      hasEvidence: true,
    },
    {
      key: 'eligibility',
      label: 'Eligibility',
      weight: weights.eligibility,
      rawScore: eligRaw,
      weightedPoints: (eligRaw * weights.eligibility * normFactor) / 100,
      reason: eligReason,
      hasEvidence: eligEvidence,
    },
    {
      key: 'payment',
      label: 'Payment Potential',
      weight: weights.payment,
      rawScore: payRaw,
      weightedPoints: (payRaw * weights.payment * normFactor) / 100,
      reason: payReason,
      hasEvidence: payEvidence,
    },
    {
      key: 'skillGrowth',
      label: 'Skill Development',
      weight: weights.skillGrowth,
      rawScore: skillRaw,
      weightedPoints: (skillRaw * weights.skillGrowth * normFactor) / 100,
      reason: skillReason,
      hasEvidence: skillEvidence,
    },
    {
      key: 'timeFit',
      label: 'Time Requirements',
      weight: weights.timeFit,
      rawScore: timeRaw,
      weightedPoints: (timeRaw * weights.timeFit * normFactor) / 100,
      reason: timeReason,
      hasEvidence: timeEvidence,
    },
    {
      key: 'competitionLevel',
      label: 'Competition Level',
      weight: weights.competitionLevel,
      rawScore: compRaw,
      weightedPoints: (compRaw * weights.competitionLevel * normFactor) / 100,
      reason: compReason,
      hasEvidence: compEvidence,
    },
    {
      key: 'deadlineUrgency',
      label: 'Deadline Urgency',
      weight: weights.deadlineUrgency,
      rawScore: deadRaw,
      weightedPoints: (deadRaw * weights.deadlineUrgency * normFactor) / 100,
      reason: deadReason,
      hasEvidence: deadEvidence,
    },
  ];

  const computedTotal = Math.round(factors.reduce((sum, f) => sum + f.weightedPoints, 0));
  const isManualOverride = opp.personalRelevanceScore !== null && !Number.isNaN(opp.personalRelevanceScore);
  const finalScore = isManualOverride ? Math.max(0, Math.min(100, Math.round(opp.personalRelevanceScore!))) : computedTotal;

  // Evidence-based acceptance probability (strictly never pretend without evidence)
  const sameCategoryResolved = allOpportunities.filter(
    (o) =>
      o.category === opp.category &&
      (o.currentStatus === 'Accepted' || o.currentStatus === 'Rejected' || o.currentStatus === 'Assessment' || o.currentStatus === 'Interview'),
  );
  const resolvedApps = allApplications.filter(
    (a) => a.applicationStatus === 'Offer / Accepted' || a.applicationStatus === 'Rejected',
  );

  let acceptanceEstimate = 'Insufficient evidence — need at least 5 resolved outcomes in this category before estimating probability.';
  let acceptanceConfidence: 'None' | 'Low' | 'Moderate' = 'None';

  if (opp.eligibilityStatus === 'Ineligible') {
    acceptanceEstimate = 'Very low (marked ineligible in your eligibility check).';
    acceptanceConfidence = 'Moderate';
  } else if (sameCategoryResolved.length >= 5) {
    const positive = sameCategoryResolved.filter(
      (o) => o.currentStatus === 'Accepted' || o.currentStatus === 'Interview' || o.currentStatus === 'Assessment',
    ).length;
    const pct = Math.round((positive / sameCategoryResolved.length) * 100);
    acceptanceEstimate = `~${pct}% historical progression rate across ${sameCategoryResolved.length} resolved ${opp.category} records.`;
    acceptanceConfidence = sameCategoryResolved.length >= 10 ? 'Moderate' : 'Low';
  } else if (resolvedApps.length >= 5) {
    const offers = resolvedApps.filter((a) => a.applicationStatus === 'Offer / Accepted').length;
    const pct = Math.round((offers / resolvedApps.length) * 100);
    acceptanceEstimate = `~${pct}% overall offer rate across ${resolvedApps.length} resolved applications (category sample < 5).`;
    acceptanceConfidence = 'Low';
  }

  const summaryReasons = factors
    .filter((f) => f.hasEvidence)
    .sort((a, b) => b.weightedPoints - a.weightedPoints)
    .slice(0, 3)
    .map((f) => `${f.label}: ${f.reason}`);

  if (summaryReasons.length === 0) {
    summaryReasons.push(relReason, 'Add eligibility, payment, and deadline details to refine this score.');
  }

  return {
    totalScore: finalScore,
    isManualOverride,
    factors,
    acceptanceEstimate,
    acceptanceConfidence,
    summaryReasons,
  };
}
