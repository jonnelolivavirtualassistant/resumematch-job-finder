// Skill and job-title dictionaries plus extraction from free text.
// Each entry: canonical name -> list of aliases (matched case-insensitively on word boundaries).

export const SKILLS = {
  // Software & web
  JavaScript: ['javascript', 'js', 'es6'],
  TypeScript: ['typescript'],
  React: ['react', 'react.js', 'reactjs'],
  'Next.js': ['next.js', 'nextjs'],
  'Vue.js': ['vue', 'vue.js', 'vuejs'],
  Angular: ['angular'],
  Svelte: ['svelte'],
  'Node.js': ['node.js', 'nodejs', 'node'],
  Express: ['express.js', 'expressjs'],
  HTML: ['html', 'html5'],
  CSS: ['css', 'css3', 'scss', 'sass'],
  'Tailwind CSS': ['tailwind', 'tailwindcss'],
  Python: ['python'],
  Django: ['django'],
  Flask: ['flask'],
  FastAPI: ['fastapi'],
  Java: ['java'],
  Spring: ['spring boot', 'spring'],
  Kotlin: ['kotlin'],
  Swift: ['swift'],
  'C#': ['c#', 'csharp'],
  '.NET': ['.net', 'dotnet', 'asp.net'],
  'C++': ['c++'],
  Go: ['golang'],
  Rust: ['rust'],
  PHP: ['php'],
  Laravel: ['laravel'],
  Ruby: ['ruby', 'ruby on rails', 'rails'],
  SQL: ['sql'],
  PostgreSQL: ['postgresql', 'postgres'],
  MySQL: ['mysql'],
  MongoDB: ['mongodb', 'mongo'],
  Redis: ['redis'],
  GraphQL: ['graphql'],
  'REST APIs': ['rest api', 'rest apis', 'restful', 'api integration', 'api integrations'],
  AWS: ['aws', 'amazon web services'],
  Azure: ['azure'],
  GCP: ['gcp', 'google cloud'],
  Docker: ['docker'],
  Kubernetes: ['kubernetes', 'k8s'],
  Terraform: ['terraform'],
  'CI/CD': ['ci/cd', 'continuous integration', 'github actions', 'jenkins'],
  Git: ['git', 'github', 'gitlab'],
  Linux: ['linux'],
  'React Native': ['react native'],
  Flutter: ['flutter'],
  iOS: ['ios'],
  Android: ['android'],
  'Machine Learning': ['machine learning', 'ml', 'deep learning'],
  'AI / LLMs': ['llm', 'llms', 'generative ai', 'openai', 'chatgpt', 'prompt engineering', 'ai automation'],
  'Data Analysis': ['data analysis', 'data analytics', 'analytics'],
  'Power BI': ['power bi', 'powerbi'],
  Tableau: ['tableau'],
  Pandas: ['pandas'],
  QA: ['qa', 'quality assurance', 'test automation', 'manual testing'],
  Cypress: ['cypress'],
  Playwright: ['playwright'],
  Selenium: ['selenium'],
  Supabase: ['supabase'],
  Firebase: ['firebase'],
  Vite: ['vite'],

  // No-code, CMS & automation
  WordPress: ['wordpress', 'elementor'],
  Shopify: ['shopify'],
  Webflow: ['webflow'],
  Wix: ['wix'],
  Squarespace: ['squarespace'],
  Zapier: ['zapier'],
  'Make.com': ['make.com', 'integromat'],
  n8n: ['n8n'],
  GoHighLevel: ['gohighlevel', 'go high level', 'highlevel', 'ghl'],
  HubSpot: ['hubspot'],
  Salesforce: ['salesforce'],
  Pipedrive: ['pipedrive'],
  Zoho: ['zoho'],
  Airtable: ['airtable'],
  Notion: ['notion'],
  ClickUp: ['clickup'],
  Asana: ['asana'],
  Trello: ['trello'],
  'Monday.com': ['monday.com'],
  Jira: ['jira'],
  Slack: ['slack'],
  CRM: ['crm', 'crm management'],
  'Workflow Automation': ['workflow automation', 'process automation'],

  // Admin / virtual assistance
  'Virtual Assistance': ['virtual assistant', 'virtual assistance', 'executive assistant', 'administrative assistant', 'personal assistant'],
  'Calendar Management': ['calendar management', 'scheduling', 'appointment scheduling', 'calendly'],
  'Email Management': ['email management', 'inbox management', 'email handling'],
  'Data Entry': ['data entry'],
  'Appointment Setting': ['appointment setting', 'appointment setter'],
  'Lead Generation': ['lead generation', 'lead gen', 'prospecting', 'lead research'],
  'Cold Calling': ['cold calling', 'cold call', 'outbound calls'],
  'Customer Service': ['customer service', 'customer support', 'customer success', 'client support', 'helpdesk', 'help desk'],
  Zendesk: ['zendesk'],
  Intercom: ['intercom'],
  Freshdesk: ['freshdesk'],
  'Project Management': ['project management', 'project manager', 'pmp', 'agile', 'scrum'],
  'Google Workspace': ['google workspace', 'g suite', 'gsuite', 'google docs', 'google drive', 'gmail'],
  'Google Sheets': ['google sheets'],
  'Microsoft Office': ['microsoft office', 'ms office', 'microsoft 365', 'office 365', 'ms word', 'powerpoint', 'outlook'],
  Excel: ['excel', 'spreadsheets', 'vlookup', 'pivot tables'],
  'Travel Planning': ['travel planning', 'travel arrangements', 'travel booking'],
  Research: ['research', 'internet research', 'market research'],
  Transcription: ['transcription'],
  'Order Processing': ['order processing', 'order management'],
  'Ecommerce': ['ecommerce', 'e-commerce', 'amazon seller', 'amazon fba'],

  // Finance & ops
  Bookkeeping: ['bookkeeping', 'bookkeeper'],
  Accounting: ['accounting', 'accounts payable', 'accounts receivable', 'reconciliation'],
  QuickBooks: ['quickbooks', 'qbo'],
  Xero: ['xero'],
  Payroll: ['payroll'],
  Invoicing: ['invoicing', 'billing'],

  // Marketing & content
  'Social Media Management': ['social media management', 'social media', 'social media manager', 'community management'],
  'Content Writing': ['content writing', 'copywriting', 'copywriter', 'blog writing', 'content creation', 'technical writing'],
  SEO: ['seo', 'search engine optimization'],
  SEM: ['sem', 'google ads', 'ppc', 'paid ads', 'paid search'],
  'Facebook Ads': ['facebook ads', 'meta ads'],
  'Email Marketing': ['email marketing', 'mailchimp', 'klaviyo', 'activecampaign', 'convertkit'],
  'Digital Marketing': ['digital marketing', 'online marketing', 'growth marketing'],
  'Google Analytics': ['google analytics', 'ga4'],
  'Video Editing': ['video editing', 'premiere pro', 'final cut', 'davinci resolve', 'capcut'],

  // Design
  Canva: ['canva'],
  Figma: ['figma'],
  Photoshop: ['photoshop'],
  Illustrator: ['illustrator'],
  'Adobe Creative Suite': ['adobe creative suite', 'adobe creative cloud', 'indesign', 'after effects'],
  'UI/UX Design': ['ui/ux', 'ux design', 'ui design', 'user experience', 'user interface', 'wireframing', 'prototyping'],
  'Graphic Design': ['graphic design', 'graphic designer'],

  // Sales & people
  Sales: ['sales', 'business development', 'account executive'],
  Recruiting: ['recruiting', 'recruitment', 'talent acquisition', 'sourcing candidates'],
  'Human Resources': ['human resources', 'hr generalist', 'hr manager', 'people operations'],
  Communication: ['communication skills', 'written communication', 'verbal communication'],
  'Time Management': ['time management', 'multitasking', 'prioritization'],
  English: ['english', 'fluent in english'],
  Spanish: ['spanish'],
};

// Common target roles. Used to detect what the candidate does and to build searches.
export const ROLES = [
  'Virtual Assistant', 'Executive Assistant', 'Administrative Assistant', 'Personal Assistant',
  'Customer Service Representative', 'Customer Support', 'Customer Success Manager',
  'Data Entry', 'Appointment Setter', 'Lead Generation Specialist', 'Sales Development Representative',
  'Account Executive', 'Sales Representative', 'Social Media Manager', 'Content Writer', 'Copywriter',
  'Marketing Manager', 'Digital Marketing Specialist', 'SEO Specialist', 'Email Marketing Specialist',
  'Graphic Designer', 'UI/UX Designer', 'Product Designer', 'Video Editor',
  'Project Manager', 'Operations Manager', 'Product Manager', 'Bookkeeper', 'Accountant',
  'Recruiter', 'HR Generalist', 'Automation Specialist', 'CRM Specialist', 'GoHighLevel Specialist',
  'Software Engineer', 'Software Developer', 'Frontend Developer', 'Front-End Developer', 'Backend Developer',
  'Full Stack Developer', 'Full-Stack Developer', 'Web Developer', 'WordPress Developer', 'Shopify Developer',
  'Mobile Developer', 'iOS Developer', 'Android Developer', 'DevOps Engineer', 'Data Analyst',
  'Data Scientist', 'Data Engineer', 'Machine Learning Engineer', 'QA Engineer', 'QA Tester',
  'Technical Support', 'IT Support', 'Technical Writer',
];

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Word-boundary regex that also works for tokens like "c++", ".net", "ci/cd".
function aliasRegex(alias) {
  return new RegExp(`(?<![a-z0-9])${escapeRe(alias.toLowerCase())}(?![a-z0-9])`, 'i');
}

const SKILL_MATCHERS = Object.entries(SKILLS).map(([name, aliases]) => ({
  name,
  res: aliases.map(aliasRegex),
}));

// Soft skills appear in almost every posting, so they are shown but not used for scoring.
export const SOFT_SKILLS = new Set(['Communication', 'Time Management', 'English', 'Spanish', 'Research']);

export function extractSkills(text) {
  const lower = text.toLowerCase();
  const found = [];
  for (const { name, res } of SKILL_MATCHERS) {
    let hits = 0;
    for (const re of res) {
      const g = new RegExp(re.source, 'gi');
      hits += (lower.match(g) || []).length;
    }
    if (!hits) continue;
    found.push({ name, hits });
  }
  return found.sort((a, b) => b.hits - a.hits).map((s) => s.name);
}

export function extractRoles(text) {
  const lower = text.toLowerCase();
  const hits = [];
  for (const role of ROLES) {
    const re = new RegExp(aliasRegex(role.toLowerCase().replace(/-/g, ' ')).source.replace(/\\ /g, '[\\s-]'), 'gi');
    const count = (lower.match(re) || []).length;
    if (count) hits.push({ role, count, first: lower.search(re) });
  }
  // Prefer roles mentioned often and early (headline / most recent job).
  hits.sort((a, b) => b.count - a.count || a.first - b.first);
  const unique = [];
  for (const h of hits) {
    const norm = h.role.toLowerCase().replace(/-/g, ' ');
    if (!unique.some((u) => u.toLowerCase().replace(/-/g, ' ') === norm)) unique.push(h.role);
  }
  return unique.slice(0, 5);
}

export function estimateYears(text) {
  const m = [...text.matchAll(/(\d{1,2})\+?\s*(?:years?|yrs?)(?:\s+of)?\s+(?:experience|exp)/gi)].map((x) => Number(x[1]));
  if (m.length) return Math.max(...m.filter((n) => n < 45));
  // Fall back to the span of years mentioned (e.g. 2018 - Present)
  const now = new Date().getFullYear();
  const years = [...text.matchAll(/\b(19[89]\d|20[0-4]\d)\b/g)].map((x) => Number(x[1])).filter((y) => y <= now);
  if (/present|current/i.test(text)) years.push(now);
  if (years.length < 2) return null;
  const span = Math.max(...years) - Math.min(...years);
  return span > 0 && span < 45 ? span : null;
}

export function guessName(text) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 6);
  for (const l of lines) {
    if (/@|\d|resume|curriculum|vitae/i.test(l)) continue;
    const words = l.split(/\s+/);
    if (words.length >= 2 && words.length <= 4 && words.every((w) => /^[A-Za-zÀ-ÿ.'-]+$/.test(w))) {
      return words.map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ');
    }
  }
  return '';
}

export function buildProfile(text) {
  return {
    name: guessName(text),
    roles: extractRoles(text),
    skills: extractSkills(text).slice(0, 30),
    years: estimateYears(text),
  };
}

export { aliasRegex };
