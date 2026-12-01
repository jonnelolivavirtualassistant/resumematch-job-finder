# ResumeMatch Job Finder (Chrome extension)

Upload your resume and get a ranked list of live remote jobs that match it. Then apply, save jobs and track your applications, all from Chrome's side panel.

## Install

1. Download **ResumeMatch.zip** from the [latest release](https://github.com/jonnelolivavirtualassistant/resumematch-job-finder/releases/latest) and unzip it.
   (Or click **Code → Download ZIP** on this page and unzip it.)
2. In Chrome, open `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the unzipped folder (the one that contains `manifest.json`).
5. Pin **ResumeMatch** from the puzzle-piece menu and click its icon. The side panel opens.

Works in Chrome 116+ and other Chromium browsers with side panel support (Edge, Brave).

## How it works

1. **Upload**: drop a PDF, DOCX or TXT resume, or paste the text. The file is read in the browser and never uploaded anywhere.
2. **Profile**: the extension finds your job titles, skills and years of experience. You can add or remove roles and skills, and the results re-rank right away.
3. **Match**: it pulls live postings from Remotive, Remote OK, Jobicy and Arbeitnow (about 500 jobs). Each job gets a match score based on:
   - skill overlap (55%), with a bonus when one of your skills is in the job title
   - how closely the job title matches your target roles (45%)
4. **Apply**:
   - **Apply ↗** opens the original posting and adds the job to your *Applied* tracker.
   - **☆ Save** keeps the job for later.
   - **Cover note** writes a short note for that job, built from your matched skills. You can copy it. On Chrome versions with built-in AI, you can also rewrite it on your device.
   - The **Applied** tab tracks each application's status (Applied, Interviewing, Offer, Rejected).

## Files

| Path | Purpose |
|------|---------|
| `manifest.json` | Manifest V3 config. Permissions: `sidePanel`, `storage` and the four job-board APIs. |
| `service-worker.js` | Opens the side panel when you click the toolbar icon. |
| `sidepanel/` | The UI: upload, profile, results, tracker and cover notes. |
| `lib/resume-parser.js` | Dependency-free text extraction for PDF, DOCX and TXT. |
| `lib/skills.js` | Skill and role dictionaries, plus profile extraction. |
| `lib/jobs.js` | Job-board adapters, de-duplication and match scoring. |
| `icons/` | Toolbar and store icons (16, 32, 48 and 128 px). |

## Notes and limits

- **Scanned PDFs**: image-only PDFs have no text to read. The extension tells you so and lets you paste the text instead.
- **Job sources**: all four boards are free, need no API key and list mostly **remote** jobs. Each posting links back to its source, as the boards' terms require.
- **Adding skills**: to support more skills or titles, add entries to `SKILLS` / `ROLES` in `lib/skills.js`.
- **Privacy**: your data (resume text, profile and tracker) stays in `chrome.storage.local` on this computer.

## Privacy

Your resume never leaves your computer. See [PRIVACY.md](PRIVACY.md). Click **Delete my data** at the bottom of the panel to erase everything.

## Publishing

[CHROMEWEBSTORE.md](CHROMEWEBSTORE.md) has the full Chrome Web Store listing: descriptions, permission justifications and privacy answers. Screenshots and promo tiles are in `store-assets/`. Run `package-store.ps1` to build the upload zip.

## License

MIT. See [LICENSE](LICENSE).
