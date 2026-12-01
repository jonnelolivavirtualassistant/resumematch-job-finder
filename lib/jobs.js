// Fetches live remote jobs from public job boards and ranks them against a resume profile.
import { extractSkills, SOFT_SKILLS } from './skills.js';

export const SOURCES = {
  remotive: { label: 'Remotive', home: 'https://remotive.com' },
  remoteok: { label: 'Remote OK', home: 'https://remoteok.com' },
  jobicy: { label: 'Jobicy', home: 'https://jobicy.com' },
  arbeitnow: { label: 'Arbeitnow', home: 'https://www.arbeitnow.com' },
};

const TIMEOUT_MS = 15000;

async function getJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`${new URL(url).host} responded ${res.status}`);
  return res.json();
}

export function htmlToText(html = '') {
  return String(html)
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(br|\/p|\/li|\/h\d|\/div)\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&rsquo;|&lsquo;/g, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim();
}

function fmtMoney(min, max, currency = 'USD', period = '') {
  const f = (n) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));
  const sym = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : `${currency} `;
  if (!min && !max) return '';
  const range = min && max && min !== max ? `${sym}${f(min)}–${sym}${f(max)}` : `${sym}${f(min || max)}`;
  return period ? `${range} / ${period.replace('yearly', 'year').replace('monthly', 'month').replace('hourly', 'hour')}` : range;
}

// --- Source adapters ------------------------------------------------------

async function fetchRemotive(queries) {
  const all = [];
  const results = await Promise.allSettled(
    queries.map((q) => getJson(`https://remotive.com/api/remote-jobs?search=${encodeURIComponent(q)}&limit=60`))
  );
  for (const r of results) {
    if (r.status !== 'fulfilled') continue;
    for (const j of r.value.jobs || []) {
      all.push({
        id: `remotive-${j.id}`,
        source: 'remotive',
        title: j.title,
        company: j.company_name,
        logo: j.company_logo || '',
        location: j.candidate_required_location || 'Remote',
        type: (j.job_type || '').replace(/_/g, ' '),
        salary: j.salary || '',
        tags: Array.isArray(j.tags) ? j.tags : [],
        category: j.category || '',
        description: htmlToText(j.description),
        url: j.url,
        posted: j.publication_date ? new Date(j.publication_date + (j.publication_date.endsWith('Z') ? '' : 'Z')).toISOString() : '',
      });
    }
  }
  if (!all.length && results.every((r) => r.status === 'rejected')) throw results[0].reason;
  return all;
}

async function fetchRemoteOK() {
  const data = await getJson('https://remoteok.com/api');
  return data
    .filter((j) => j && j.id && j.position)
    .map((j) => ({
      id: `remoteok-${j.id}`,
      source: 'remoteok',
      title: j.position,
      company: j.company,
      logo: j.company_logo || j.logo || '',
      location: j.location || 'Remote',
      type: '',
      salary: fmtMoney(j.salary_min, j.salary_max, 'USD', 'yearly'),
      tags: j.tags || [],
      category: '',
      description: htmlToText(j.description),
      url: j.url || `https://remoteok.com/remote-jobs/${j.slug}`,
      posted: j.date || (j.epoch ? new Date(j.epoch * 1000).toISOString() : ''),
    }));
}

async function fetchJobicy() {
  const data = await getJson('https://jobicy.com/api/v2/remote-jobs?count=100');
  return (data.jobs || []).map((j) => ({
    id: `jobicy-${j.id}`,
    source: 'jobicy',
    title: htmlToText(j.jobTitle),
    company: j.companyName,
    logo: j.companyLogo || '',
    location: j.jobGeo || 'Remote',
    type: Array.isArray(j.jobType) ? j.jobType.join(', ') : j.jobType || '',
    salary: fmtMoney(Number(j.salaryMin || j.annualSalaryMin) || 0, Number(j.salaryMax || j.annualSalaryMax) || 0, j.salaryCurrency || 'USD', j.salaryPeriod || ''),
    tags: [].concat(j.jobIndustry || []).map(htmlToText),
    category: [].concat(j.jobIndustry || []).map(htmlToText).join(', '),
    description: htmlToText(j.jobDescription || j.jobExcerpt),
    url: j.url,
    posted: j.pubDate ? new Date(j.pubDate).toISOString() : '',
  }));
}

async function fetchArbeitnow() {
  const data = await getJson('https://www.arbeitnow.com/api/job-board-api');
  return (data.data || []).map((j) => ({
    id: `arbeitnow-${j.slug}`,
    source: 'arbeitnow',
    title: j.title,
    company: j.company_name,
    logo: '',
    location: j.remote ? `Remote${j.location ? ` · ${j.location}` : ''}` : j.location || '',
    type: (j.job_types || []).join(', '),
    salary: '',
    tags: j.tags || [],
    category: '',
    description: htmlToText(j.description),
    url: j.url,
    posted: j.created_at ? new Date(j.created_at * 1000).toISOString() : '',
  }));
}

const ADAPTERS = {
  remotive: fetchRemotive,
  remoteok: fetchRemoteOK,
  jobicy: fetchJobicy,
  arbeitnow: fetchArbeitnow,
};

export function buildQueries(profile) {
  const core = profile.skills.filter((s) => !SOFT_SKILLS.has(s));
  const q = [...profile.roles.slice(0, 3), ...core.slice(0, 3)];
  return [...new Set(q.map((s) => s.trim()).filter(Boolean))].slice(0, 6);
}

// Fetch every enabled source in parallel. Failing sources are reported, not fatal.
export async function fetchJobs(profile, enabledSources = Object.keys(ADAPTERS)) {
  const queries = buildQueries(profile);
  const settled = await Promise.allSettled(
    enabledSources.map((key) => ADAPTERS[key](queries.length ? queries : ['assistant']))
  );
  const jobs = [];
  const errors = [];
  settled.forEach((r, i) => {
    if (r.status === 'fulfilled') jobs.push(...r.value);
    else errors.push(`${SOURCES[enabledSources[i]].label}: ${r.reason?.message || r.reason}`);
  });

  // De-duplicate the same posting listed on multiple boards.
  const seen = new Set();
  const unique = jobs.filter((j) => {
    const k = `${(j.title || '').toLowerCase().replace(/\W+/g, '')}|${(j.company || '').toLowerCase().replace(/\W+/g, '')}`;
    if (seen.has(k) || !j.url) return false;
    seen.add(k);
    return true;
  });
  return { jobs: unique, errors, queries };
}

// --- Scoring ---------------------------------------------------------------

const STOP = new Set(['and', 'of', 'the', 'a', 'an', 'to', 'for', 'in', 'specialist', 'representative', 'sr', 'jr', 'senior', 'junior', 'lead']);
const SYNONYMS = [
  [/\bengineer\b/g, 'developer'],
  [/\bfront[\s-]?end\b/g, 'frontend'],
  [/\bback[\s-]?end\b/g, 'backend'],
  [/\bfull[\s-]?stack\b/g, 'fullstack'],
  [/\bsupport\b/g, 'service'],
  [/\bva\b/g, 'virtual assistant'],
];

function normTitle(s) {
  let t = ` ${s.toLowerCase().replace(/[^a-z0-9+#./\s-]/g, ' ')} `;
  for (const [re, rep] of SYNONYMS) t = t.replace(re, rep);
  return t.replace(/\s+/g, ' ').trim();
}

function titleScore(jobTitle, roles) {
  const jt = normTitle(jobTitle);
  const jtTokens = new Set(jt.split(' '));
  let best = 0;
  for (const role of roles) {
    const tokens = normTitle(role).split(' ').filter((t) => t && !STOP.has(t));
    if (!tokens.length) continue;
    const hit = tokens.filter((t) => jtTokens.has(t)).length / tokens.length;
    // Short titles must match fully ("Account Executive" is not "Executive Assistant");
    // longer titles may miss one word.
    const ok = hit === 1 || (tokens.length >= 3 && hit >= 0.66);
    if (ok) best = Math.max(best, hit);
  }
  return best;
}

export function scoreJob(job, profile) {
  const resumeCore = profile.skills.filter((s) => !SOFT_SKILLS.has(s));
  const resumeSet = new Set(resumeCore);
  const text = `${job.title}\n${job.tags.join(', ')}\n${job.category}\n${job.description.slice(0, 8000)}`;
  const jobSkills = extractSkills(text).filter((s) => !SOFT_SKILLS.has(s));
  const matched = jobSkills.filter((s) => resumeSet.has(s));
  const missing = jobSkills.filter((s) => !resumeSet.has(s)).slice(0, 6);

  const denom = Math.max(3, Math.min(jobSkills.length, 10));
  let skill = Math.min(1, matched.length / denom);
  // A skill named in the job title itself is a strong signal.
  const titleSkills = extractSkills(job.title).filter((s) => resumeSet.has(s));
  if (titleSkills.length) skill = Math.min(1, skill + 0.15);

  const title = titleScore(job.title, profile.roles);
  const score = Math.round(100 * (0.55 * skill + 0.45 * title));
  return { ...job, score, matched, missing };
}

export function rankJobs(jobs, profile) {
  return jobs
    .map((j) => scoreJob(j, profile))
    .sort((a, b) => b.score - a.score || (b.posted || '').localeCompare(a.posted || ''));
}
