import dns from 'dns/promises';
import net from 'net';
import type { OpportunityCategory, PaymentType, RemoteAvailability } from '../src/types.ts';

export interface ExtractedOpportunityDraft {
  originalUrl: string;
  applicationUrl: string;
  title: string;
  organization: string;
  description: string;
  experienceRequirements: string;
  countryEligibility: string;
  paymentType: PaymentType;
  paymentAmount: number | null;
  currency: string;
  deadline: string;
  location: string;
  remoteAvailability: RemoteAvailability;
  category: OpportunityCategory;
  requiredSkills: string[];
  extractedFields: string[];
  unverifiedFields: string[];
  warnings: string[];
}

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (normalized.startsWith('fe80')) return true;
    if (normalized.startsWith('::ffff:')) {
      const v4 = normalized.slice('::ffff:'.length);
      return isPrivateIp(v4);
    }
    return false;
  }
  return true;
}

async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid URL format. Please include https:// or http://.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are supported.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === 'metadata.google.internal'
  ) {
    throw new Error('Local or internal hostnames are not permitted.');
  }
  if (net.isIP(hostname) && isPrivateIp(hostname)) {
    throw new Error('Private or loopback IP addresses are not permitted.');
  }
  try {
    const records = await dns.lookup(hostname, { all: true });
    if (!records.length) {
      throw new Error('Could not resolve hostname.');
    }
    for (const rec of records) {
      if (isPrivateIp(rec.address)) {
        throw new Error('Resolved IP address belongs to a restricted network range.');
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('restricted')) {
      throw err;
    }
    throw new Error('Could not verify target domain DNS resolution.');
  }
  return parsed;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '));
}

function getMetaContent(html: string, names: string[]): string {
  for (const name of names) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const patterns = [
      new RegExp(`<meta[^>]+(?:name|property)=["']${escaped}["'][^>]+content=["']([^"']+)["']`, 'i'),
      new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["']${escaped}["']`, 'i'),
    ];
    for (const pattern of patterns) {
      const match = html.match(pattern);
      if (match?.[1]) {
        return decodeHtmlEntities(match[1]);
      }
    }
  }
  return '';
}

function inferCategory(text: string, url: string): OpportunityCategory | null {
  const hay = `${text} ${url}`.toLowerCase();
  if (
    hay.includes('rlhf') ||
    hay.includes('ai trainer') ||
    hay.includes('data annotation') ||
    hay.includes('model evaluation') ||
    hay.includes('outlier') ||
    hay.includes('alignerr') ||
    hay.includes('dataannotation') ||
    hay.includes('scale ai') ||
    hay.includes('remotasks')
  ) {
    return 'AI Training';
  }
  if (
    hay.includes('kaggle') ||
    hay.includes('zindi') ||
    hay.includes('aicrowd') ||
    hay.includes('drivendata') ||
    hay.includes('competition') ||
    hay.includes('leaderboard')
  ) {
    return 'ML Competition';
  }
  if (hay.includes('hackathon') || hay.includes('grant')) {
    return 'Grant / Hackathon';
  }
  if (hay.includes('fellowship') || hay.includes('research')) {
    return 'Research & Fellowship';
  }
  if (hay.includes('intern')) {
    return 'Internship';
  }
  if (hay.includes('machine learning') || hay.includes('ai engineer') || hay.includes('data scientist')) {
    return 'AI/ML Engineering';
  }
  if (hay.includes('contract') || hay.includes('freelance')) {
    return 'Technical Contract';
  }
  return null;
}

function normalizeIsoDate(raw: string): string {
  if (!raw) return '';
  const match = raw.match(/\d{4}-\d{2}-\d{2}/);
  if (match) return match[0];
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return '';
}

export async function extractOpportunityFromUrl(rawUrl: string): Promise<ExtractedOpportunityDraft> {
  const safeUrl = await assertSafeExternalUrl(rawUrl);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  let html = '';
  let finalUrl = safeUrl.toString();

  try {
    const response = await fetch(safeUrl.toString(), {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'OpportunityOS-MetadataReader/1.0 (+personal-productivity)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });

    if (response.url) {
      await assertSafeExternalUrl(response.url);
      finalUrl = response.url;
    }

    if (!response.ok) {
      throw new Error(`Target site responded with HTTP ${response.status}. You can still enter the opportunity manually.`);
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) {
      throw new Error('The URL did not return an HTML page. Please verify the link or enter details manually.');
    }

    const reader = response.body?.getReader();
    if (!reader) {
      html = await response.text();
    } else {
      const chunks: Uint8Array[] = [];
      let total = 0;
      const MAX_BYTES = 1_500_000;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          total += value.byteLength;
          if (total > MAX_BYTES) break;
          chunks.push(value);
        }
      }
      html = Buffer.concat(chunks).toString('utf-8');
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Request timed out after 8 seconds. Enter details manually instead.');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }

  let title = '';
  let organization = '';
  let description = '';
  let deadline = '';
  let location = '';
  let remoteAvailability: RemoteAvailability = 'Unknown';
  let paymentType: PaymentType = 'Unknown';
  let paymentAmount: number | null = null;
  let currency = '';
  let experienceRequirements = '';
  let countryEligibility = '';
  const requiredSkills: string[] = [];
  const warnings: string[] = [];

  // 1. Parse JSON-LD structured data when present
  const jsonLdMatches = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const m of jsonLdMatches) {
    try {
      const parsed = JSON.parse(m[1].trim());
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        if (item['@type'] === 'JobPosting' || item['@type'] === 'Event' || item['@type'] === 'Competition') {
          if (typeof item.title === 'string' && !title) title = decodeHtmlEntities(item.title);
          if (typeof item.name === 'string' && !title) title = decodeHtmlEntities(item.name);
          if (item.hiringOrganization?.name && !organization) {
            organization = decodeHtmlEntities(String(item.hiringOrganization.name));
          }
          if (typeof item.description === 'string' && !description) {
            description = stripTags(item.description).slice(0, 1200);
          }
          if (typeof item.validThrough === 'string' && !deadline) {
            deadline = normalizeIsoDate(item.validThrough);
          }
          if (typeof item.endDate === 'string' && !deadline) {
            deadline = normalizeIsoDate(item.endDate);
          }
          if (item.jobLocationType === 'TELECOMMUTE') {
            remoteAvailability = 'Remote';
          }
          if (item.jobLocation?.address) {
            const addr = item.jobLocation.address;
            const locParts = [addr.addressLocality, addr.addressRegion, addr.addressCountry].filter(Boolean);
            if (locParts.length && !location) {
              location = locParts.join(', ');
            }
            if (addr.addressCountry && !countryEligibility) {
              countryEligibility = String(addr.addressCountry);
            }
          }
          if (item.baseSalary?.value) {
            const val = item.baseSalary.value;
            const rawAmount = typeof val === 'object' ? (val.value ?? val.minValue ?? val.maxValue) : val;
            const parsedNum = Number(rawAmount);
            if (!Number.isNaN(parsedNum) && parsedNum > 0) {
              paymentAmount = parsedNum;
            }
            if (item.baseSalary.currency) {
              currency = String(item.baseSalary.currency);
            }
            const unit = typeof val === 'object' ? String(val.unitText || '').toUpperCase() : '';
            if (unit === 'HOUR') paymentType = 'Hourly';
            else if (unit === 'MONTH') paymentType = 'Monthly';
            else if (unit === 'YEAR') paymentType = 'Annual Salary';
          }
          if (typeof item.experienceRequirements === 'string' && !experienceRequirements) {
            experienceRequirements = decodeHtmlEntities(item.experienceRequirements).slice(0, 300);
          }
        }
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }

  // 2. Fallback to standard meta & title tags
  if (!title) {
    title = getMetaContent(html, ['og:title', 'twitter:title']);
  }
  if (!title) {
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (titleMatch?.[1]) {
      title = decodeHtmlEntities(titleMatch[1]);
    }
  }

  if (!organization) {
    organization = getMetaContent(html, ['og:site_name', 'application-name']);
    if (!organization) {
      const host = new URL(finalUrl).hostname.replace(/^www\./, '');
      organization = host;
    }
  }

  if (!description) {
    description = getMetaContent(html, ['og:description', 'description', 'twitter:description']);
  }

  // 3. Conservative remote / skills keyword detection from visible text only
  const lowerText = `${title} ${description}`.toLowerCase();
  if (remoteAvailability === 'Unknown') {
    if (lowerText.includes('remote') || lowerText.includes('work from anywhere')) {
      remoteAvailability = 'Remote';
    } else if (lowerText.includes('hybrid')) {
      remoteAvailability = 'Hybrid';
    }
  }

  const skillDictionary = ['Python', 'PyTorch', 'TensorFlow', 'LLM', 'RLHF', 'NLP', 'Computer Vision', 'SQL', 'TypeScript', 'Docker', 'Kubernetes', 'Scikit-learn'];
  for (const skill of skillDictionary) {
    if (lowerText.includes(skill.toLowerCase())) {
      requiredSkills.push(skill);
    }
  }

  const inferredCategory = inferCategory(`${title} ${description}`, finalUrl);

  const extractedFields: string[] = [];
  const unverifiedFields: string[] = [];

  if (title) extractedFields.push('title'); else unverifiedFields.push('title');
  if (organization) extractedFields.push('organization'); else unverifiedFields.push('organization');
  if (description) extractedFields.push('description'); else unverifiedFields.push('description');
  if (deadline) extractedFields.push('deadline'); else unverifiedFields.push('deadline');
  if (location) extractedFields.push('location'); else unverifiedFields.push('location');
  if (remoteAvailability !== 'Unknown') extractedFields.push('remoteAvailability'); else unverifiedFields.push('remoteAvailability');
  if (countryEligibility) extractedFields.push('countryEligibility'); else unverifiedFields.push('countryEligibility');
  if (experienceRequirements) extractedFields.push('experienceRequirements'); else unverifiedFields.push('experienceRequirements');
  if (paymentAmount !== null || paymentType !== 'Unknown') extractedFields.push('payment'); else unverifiedFields.push('payment');
  if (inferredCategory) extractedFields.push('category'); else unverifiedFields.push('category');

  if (unverifiedFields.length > 0) {
    warnings.push(
      `Some fields could not be verified from the page (${unverifiedFields.join(', ')}). Review and fill them only if confirmed on the source page.`,
    );
  }

  return {
    originalUrl: finalUrl,
    applicationUrl: finalUrl,
    title,
    organization,
    description,
    experienceRequirements,
    countryEligibility,
    paymentType,
    paymentAmount,
    currency,
    deadline,
    location,
    remoteAvailability,
    category: inferredCategory ?? 'Other',
    requiredSkills,
    extractedFields,
    unverifiedFields,
    warnings,
  };
}
