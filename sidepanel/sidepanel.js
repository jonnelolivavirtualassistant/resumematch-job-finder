import { parseResumeFile, cleanText } from '../lib/resume-parser.js';
import { buildProfile } from '../lib/skills.js';
import { fetchJobs, rankJobs, SOURCES } from '../lib/jobs.js';

const $ = (sel) => document.querySelector(sel);
const PAGE = 25;
const CACHE_MINUTES = 30;

const state = {
  profile: null, // { name, roles, skills, years, text }
  ranked: [], // scored jobs
  errors: [],
  fetchedAt: 0,
  tracker: {}, // id -> { job, saved, status, appliedAt, savedAt }
  settings: { minScore: 30, sources: Object.keys(SOURCES) },
  shown: PAGE,
};

// ---------------------------------------------------------------------------
// Storage

async function load() {
  const data = await chrome.storage.local.get(['profile', 'tracker', 'settings', 'jobsCache']);
  state.profile = data.profile || null;
  state.tracker = data.tracker || {};
  state.settings = { ...state.settings, ...(data.settings || {}) };
  if (data.jobsCache) {
    state.ranked = data.jobsCache.jobs || [];
    state.errors = data.jobsCache.errors || [];
    state.fetchedAt = data.jobsCache.fetchedAt || 0;
  }
}

const saveProfile = () => chrome.storage.local.set({ profile: state.profile });
const saveTracker = () => chrome.storage.local.set({ tracker: state.tracker });
const saveSettings = () => chrome.storage.local.set({ settings: state.settings });
async function saveJobsCache() {
  // Keep storage small: top results with trimmed descriptions.
  const jobs = state.ranked.slice(0, 200).map((j) => ({ ...j, description: j.description.slice(0, 3000) }));
  await chrome.storage.local.set({ jobsCache: { jobs, errors: state.errors, fetchedAt: state.fetchedAt } });
}

// ---------------------------------------------------------------------------
// Tabs

function showView(name) {
  for (const t of document.querySelectorAll('.tab')) t.setAttribute('aria-selected', String(t.dataset.view === name));
  for (const v of document.querySelectorAll('.view')) v.hidden = v.id !== `view-${name}`;
  if (name === 'saved' || name === 'applied') renderTracker();
}
for (const t of document.querySelectorAll('.tab')) t.addEventListener('click', () => showView(t.dataset.view));

// ---------------------------------------------------------------------------
// Upload & profile

const uploadStatus = $('#upload-status');
function setUploadStatus(msg, isError = false) {
  uploadStatus.textContent = msg;
  uploadStatus.classList.toggle('error', isError);
}

async function useResumeText(text) {
  const cleaned = cleanText(text);
  if (cleaned.length < 80) throw new Error('That resume looks too short to analyze. Try another file or paste the text.');
  const profile = buildProfile(cleaned);
  if (!profile.skills.length && !profile.roles.length) {
    throw new Error('No skills or job titles were recognized. Paste your resume text, or add roles and skills by hand after uploading.');
  }
  state.profile = { ...profile, text: cleaned.slice(0, 20000) };
  state.ranked = [];
  state.fetchedAt = 0;
  await chrome.storage.local.remove('jobsCache');
  await saveProfile();
  setUploadStatus('');
  renderProfile();
  await findJobs();
}

async function handleFile(file) {
  if (!file) return;
  if (file.size > 10 * 1024 * 1024) {
    setUploadStatus('File is larger than 10 MB. Please upload a smaller resume.', true);
    return;
  }
  setUploadStatus(`Reading ${file.name}…`);
  try {
    const text = await parseResumeFile(file);
    await useResumeText(text);
  } catch (err) {
    console.error(err);
    setUploadStatus(err.message || 'Could not read that file.', true);
    $('#paste-box').open = true;
  }
}

$('#file-input').addEventListener('change', (e) => handleFile(e.target.files[0]));
const dz = $('#dropzone');
dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('drag'); });
dz.addEventListener('dragleave', () => dz.classList.remove('drag'));
dz.addEventListener('drop', (e) => {
  e.preventDefault();
  dz.classList.remove('drag');
  handleFile(e.dataTransfer.files[0]);
});
$('#paste-btn').addEventListener('click', async () => {
  try {
    await useResumeText($('#paste-text').value);
  } catch (err) {
    setUploadStatus(err.message, true);
  }
});

$('#replace-btn').addEventListener('click', () => {
  $('#upload-card').hidden = false;
  $('#profile-card').hidden = true;
  $('#file-input').value = '';
  $('#upload-card').scrollIntoView({ behavior: 'smooth' });
});

function chip(text, onRemove, cls = '') {
  const el = document.createElement('span');
  el.className = `chip ${cls}`.trim();
  el.textContent = text;
  if (onRemove) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = '×';
    b.setAttribute('aria-label', `Remove ${text}`);
    b.addEventListener('click', onRemove);
    el.append(b);
  }
  return el;
}

function renderProfile() {
  const p = state.profile;
  $('#upload-card').hidden = !!p;
  $('#profile-card').hidden = !p;
  if (!p) return;
  $('#p-name').textContent = p.name || 'Your profile';
  const bits = [];
  if (p.years) bits.push(`~${p.years} years of experience`);
  bits.push(`${p.skills.length} skills detected`);
  $('#p-meta').textContent = bits.join(' · ');

  const roles = $('#role-chips');
  roles.replaceChildren(...p.roles.map((r) => chip(r, () => updateList('roles', p.roles.filter((x) => x !== r)))));
  if (!p.roles.length) roles.append(Object.assign(document.createElement('span'), { className: 'muted small', textContent: 'No titles detected — add the roles you want.' }));

  $('#skill-chips').replaceChildren(...p.skills.map((s) => chip(s, () => updateList('skills', p.skills.filter((x) => x !== s)))));
}

async function updateList(key, list) {
  state.profile[key] = list;
  await saveProfile();
  renderProfile();
  // Re-score existing results instantly; new searches happen on "Find".
  if (state.ranked.length) {
    state.ranked = rankJobs(state.ranked, state.profile);
    renderResults();
    await saveJobsCache();
  }
}

function addFromForm(formSel, inputSel, key) {
  $(formSel).addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = $(inputSel);
    const v = input.value.trim();
    if (!v || !state.profile) return;
    const list = state.profile[key];
    if (!list.some((x) => x.toLowerCase() === v.toLowerCase())) await updateList(key, key === 'roles' ? [v, ...list] : [...list, v]);
    input.value = '';
  });
}
addFromForm('#role-form', '#role-input', 'roles');
addFromForm('#skill-form', '#skill-input', 'skills');

// ---------------------------------------------------------------------------
// Job search

$('#find-btn').addEventListener('click', () => findJobs(true));

async function findJobs(force = false) {
  if (!state.profile) return;
  const fresh = Date.now() - state.fetchedAt < CACHE_MINUTES * 60 * 1000;
  if (!force && fresh && state.ranked.length) { renderResults(); return; }

  const btn = $('#find-btn');
  btn.disabled = true;
  btn.textContent = 'Searching job boards…';
  $('#results').hidden = false;
  $('#job-list').replaceChildren(...Array.from({ length: 4 }, () => Object.assign(document.createElement('li'), { className: 'skeleton' })));
  $('#more-btn').hidden = true;
  $('#results-meta').textContent = 'Fetching live jobs…';

  try {
    const { jobs, errors } = await fetchJobs(state.profile, state.settings.sources);
    state.ranked = rankJobs(jobs, state.profile);
    state.errors = errors;
    state.fetchedAt = Date.now();
    state.shown = PAGE;
    await saveJobsCache();
    renderResults();
  } catch (err) {
    console.error(err);
    state.errors = [err.message || String(err)];
    renderResults();
  } finally {
    btn.disabled = false;
    btn.textContent = 'Refresh matching jobs';
  }
}

function renderSourceFilters() {
  const box = $('#source-filters');
  box.replaceChildren(
    ...Object.entries(SOURCES).map(([key, s]) => {
      const label = document.createElement('label');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = state.settings.sources.includes(key);
      cb.addEventListener('change', async () => {
        const set = new Set(state.settings.sources);
        cb.checked ? set.add(key) : set.delete(key);
        if (!set.size) { cb.checked = true; return; }
        state.settings.sources = [...set];
        await saveSettings();
        findJobs(true);
      });
      label.append(cb, s.label);
      return label;
    })
  );
}

function filteredJobs() {
  const q = $('#filter-text').value.trim().toLowerCase();
  const enabled = new Set(state.settings.sources);
  return state.ranked.filter((j) =>
    j.score >= state.settings.minScore &&
    enabled.has(j.source) &&
    (!q || `${j.title} ${j.company} ${j.location} ${j.type}`.toLowerCase().includes(q))
  );
}

function renderResults() {
  if (!state.profile) return;
  $('#results').hidden = false;
  const list = filteredJobs();
  const visible = list.slice(0, state.shown);
  $('#job-list').replaceChildren(...visible.map((j) => jobCard(j)));
  if (!list.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = state.ranked.length
      ? 'No jobs at this match level. Lower the minimum match or add more roles and skills.'
      : 'No jobs loaded yet.';
    $('#job-list').append(li);
  }
  $('#more-btn').hidden = list.length <= state.shown;
  const when = state.fetchedAt ? new Date(state.fetchedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
  $('#results-meta').textContent = `${list.length} of ${state.ranked.length} jobs match${when ? ` · updated ${when}` : ''}`;
  const errBox = $('#results-errors');
  errBox.hidden = !state.errors.length;
  errBox.textContent = state.errors.length ? `Some boards could not be reached: ${state.errors.join('; ')}` : '';
}

$('#more-btn').addEventListener('click', () => { state.shown += PAGE; renderResults(); });
$('#filter-text').addEventListener('input', () => { state.shown = PAGE; renderResults(); });
$('#min-score').addEventListener('input', async (e) => {
  state.settings.minScore = Number(e.target.value);
  $('#min-score-out').textContent = `${state.settings.minScore}%`;
  state.shown = PAGE;
  renderResults();
  await saveSettings();
});

// ---------------------------------------------------------------------------
// Job card

function timeAgo(iso) {
  if (!iso) return '';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (Number.isNaN(days)) return '';
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

function compactJob(j) {
  const { description, ...rest } = j;
  return { ...rest, description: description.slice(0, 3000) };
}

function jobCard(job, mode = 'find') {
  const node = $('#job-tpl').content.firstElementChild.cloneNode(true);
  const track = state.tracker[job.id] || {};

  const logo = node.querySelector('.logo');
  logo.textContent = (job.company || '?').trim()[0]?.toUpperCase() || '?';
  if (job.logo) {
    const img = document.createElement('img');
    img.alt = '';
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.src = job.logo;
    img.addEventListener('load', () => logo.replaceChildren(img), { once: true });
  }

  const title = node.querySelector('.job-title');
  title.textContent = job.title;
  title.href = job.url;
  node.querySelector('.job-company').textContent = job.company || '';
  node.querySelector('.job-meta').textContent = [job.location, job.type, job.salary, timeAgo(job.posted), SOURCES[job.source]?.label]
    .filter(Boolean).join(' · ');

  const score = node.querySelector('.score');
  if (typeof job.score === 'number') {
    score.textContent = `${job.score}%`;
    score.classList.add(job.score >= 60 ? 'high' : job.score >= 35 ? 'mid' : 'low');
  } else score.hidden = true;

  node.querySelector('.chips.matched').append(...(job.matched || []).slice(0, 8).map((s) => chip(`✓ ${s}`, null, 'good')));
  if (job.missing?.length) node.querySelector('.chips.missing').append(...job.missing.slice(0, 4).map((s) => chip(s, null, 'gap')));
  node.querySelector('.job-desc p').textContent = job.description.slice(0, 3000) || 'No description provided.';

  // Apply
  const applyBtn = node.querySelector('.apply-btn');
  const setApplied = (on) => {
    applyBtn.classList.toggle('done', on);
    applyBtn.textContent = on ? '✓ Applied — open' : 'Apply ↗';
  };
  setApplied(!!track.status);
  applyBtn.addEventListener('click', async () => {
    await chrome.tabs.create({ url: job.url });
    const t = state.tracker[job.id] || { job: compactJob(job) };
    if (!t.status) {
      t.status = 'applied';
      t.appliedAt = new Date().toISOString();
      state.tracker[job.id] = t;
      await saveTracker();
      setApplied(true);
      updateCounts();
    }
  });

  // Save
  const saveBtn = node.querySelector('.save-btn');
  const setSaved = (on) => { saveBtn.textContent = on ? '★ Saved' : '☆ Save'; };
  setSaved(!!track.saved);
  saveBtn.addEventListener('click', async () => {
    const t = state.tracker[job.id] || { job: compactJob(job) };
    t.saved = !t.saved;
    if (t.saved) t.savedAt = new Date().toISOString();
    if (!t.saved && !t.status) delete state.tracker[job.id];
    else state.tracker[job.id] = t;
    await saveTracker();
    setSaved(t.saved);
    updateCounts();
    if (mode === 'saved' && !t.saved) renderTracker();
  });

  // Status tracking in "Applied" view
  if (mode === 'applied') {
    const sel = node.querySelector('.status-select');
    sel.hidden = false;
    sel.value = track.status || 'applied';
    sel.addEventListener('change', async () => {
      state.tracker[job.id].status = sel.value;
      await saveTracker();
    });
    const rm = node.querySelector('.remove-btn');
    rm.hidden = false;
    rm.addEventListener('click', async () => {
      const t = state.tracker[job.id];
      delete t.status;
      delete t.appliedAt;
      if (!t.saved) delete state.tracker[job.id];
      await saveTracker();
      renderTracker();
      renderResults();
    });
    const meta = node.querySelector('.job-meta');
    if (track.appliedAt) meta.textContent += ` · applied ${new Date(track.appliedAt).toLocaleDateString()}`;
  }

  // Cover note
  const noteBox = node.querySelector('.note-box');
  const textarea = noteBox.querySelector('textarea');
  node.querySelector('.note-btn').addEventListener('click', async () => {
    noteBox.hidden = !noteBox.hidden;
    if (!noteBox.hidden && !textarea.value) textarea.value = templateNote(job);
    if (!noteBox.hidden) noteBox.querySelector('.ai-btn').hidden = !(await aiAvailable());
  });
  noteBox.querySelector('.copy-btn').addEventListener('click', async () => {
    await navigator.clipboard.writeText(textarea.value);
    noteBox.querySelector('.note-status').textContent = 'Copied to clipboard';
  });
  noteBox.querySelector('.ai-btn').addEventListener('click', (e) => aiRewrite(job, textarea, e.currentTarget, noteBox.querySelector('.note-status')));

  return node;
}

function updateCounts() {
  const all = Object.values(state.tracker);
  $('#saved-count').textContent = all.filter((t) => t.saved).length;
  $('#applied-count').textContent = all.filter((t) => t.status).length;
}

function renderTracker() {
  updateCounts();
  const all = Object.values(state.tracker);
  const saved = all.filter((t) => t.saved).sort((a, b) => (b.savedAt || '').localeCompare(a.savedAt || ''));
  const applied = all.filter((t) => t.status).sort((a, b) => (b.appliedAt || '').localeCompare(a.appliedAt || ''));
  $('#saved-list').replaceChildren(...saved.map((t) => jobCard(t.job, 'saved')));
  $('#applied-list').replaceChildren(...applied.map((t) => jobCard(t.job, 'applied')));
  $('#saved-empty').hidden = saved.length > 0;
  $('#applied-empty').hidden = applied.length > 0;
}

// ---------------------------------------------------------------------------
// Cover notes

function listJoin(items) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

function templateNote(job) {
  const p = state.profile || { skills: [], roles: [] };
  const skills = (job.matched?.length ? job.matched : p.skills).slice(0, 4);
  const exp = p.years ? `${p.years}+ years of experience` : 'hands-on experience';
  const role = p.roles[0] ? ` as ${/^[aeiou]/i.test(p.roles[0]) ? 'an' : 'a'} ${p.roles[0]}` : '';
  return [
    `Hi ${job.company || 'there'} team,`,
    '',
    `I'm excited to apply for the ${job.title} position. I bring ${exp}${role}${skills.length ? `, with strong skills in ${listJoin(skills)}` : ''}.`,
    '',
    `What draws me to this role is the chance to put those skills to work for ${job.company || 'your team'} from day one. I'm organized, reliable working remotely, and I communicate clearly and proactively.`,
    '',
    "I've attached my resume and would welcome a quick call to discuss how I can help.",
    '',
    'Best regards,',
    p.name || '[Your name]',
  ].join('\n');
}

const AI_OPTS = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
};

async function aiAvailable() {
  if (!('LanguageModel' in globalThis)) return false;
  try {
    return (await LanguageModel.availability(AI_OPTS)) !== 'unavailable';
  } catch {
    return false;
  }
}

async function aiRewrite(job, textarea, btn, statusEl) {
  btn.disabled = true;
  statusEl.textContent = 'Preparing on-device AI…';
  let session;
  try {
    session = await LanguageModel.create({
      ...AI_OPTS,
      initialPrompts: [{
        role: 'system',
        content: 'You write short, specific, honest cover notes for job applications. 120-170 words. Only mention experience that appears in the resume. No placeholders except the sign-off name if unknown. Plain text, no markdown.',
      }],
      monitor(m) {
        m.addEventListener('downloadprogress', (e) => {
          statusEl.textContent = `Downloading AI model: ${Math.round((e.loaded / (e.total || 1)) * 100)}%`;
        });
      },
    });
    const prompt = `RESUME:\n${state.profile.text.slice(0, 2500)}\n\nJOB: ${job.title} at ${job.company}\n${job.description.slice(0, 2500)}\n\nWrite the cover note now.`;
    textarea.value = '';
    statusEl.textContent = 'Writing…';
    for await (const chunk of session.promptStreaming(prompt)) textarea.value += chunk;
    statusEl.textContent = 'Done — review before sending.';
  } catch (err) {
    console.error(err);
    statusEl.textContent = `AI rewrite failed: ${err.message || err}`;
    if (!textarea.value) textarea.value = templateNote(job);
  } finally {
    session?.destroy();
    btn.disabled = false;
  }
}

// ---------------------------------------------------------------------------
// Delete all stored data (two-step confirm)

const clearBtn = $('#clear-btn');
let clearTimer = 0;
clearBtn.addEventListener('click', async () => {
  if (!clearBtn.classList.contains('confirm')) {
    clearBtn.classList.add('confirm');
    clearBtn.textContent = 'Click again to erase your resume, profile and tracker';
    clearTimer = setTimeout(() => {
      clearBtn.classList.remove('confirm');
      clearBtn.textContent = 'Delete my data';
    }, 5000);
    return;
  }
  clearTimeout(clearTimer);
  await chrome.storage.local.clear();
  Object.assign(state, { profile: null, ranked: [], errors: [], fetchedAt: 0, tracker: {}, shown: PAGE });
  clearBtn.classList.remove('confirm');
  clearBtn.textContent = 'Delete my data';
  $('#results').hidden = true;
  $('#paste-text').value = '';
  $('#file-input').value = '';
  renderProfile();
  updateCounts();
  showView('find');
  setUploadStatus('All your data was deleted from this browser.');
});

// ---------------------------------------------------------------------------
// Init

(async function init() {
  try {
    await load();
  } catch (err) {
    console.error('Failed to load saved data', err);
  }
  $('#min-score').value = state.settings.minScore;
  $('#min-score-out').textContent = `${state.settings.minScore}%`;
  renderSourceFilters();
  renderProfile();
  updateCounts();
  if (state.profile) {
    $('#find-btn').textContent = state.ranked.length ? 'Refresh matching jobs' : 'Find matching jobs';
    if (state.ranked.length) renderResults();
    findJobs(); // refreshes only if the cache is stale
  }
})();
