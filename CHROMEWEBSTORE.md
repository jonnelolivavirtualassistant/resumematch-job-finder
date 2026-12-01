# Chrome Web Store Listing: ResumeMatch Job Finder

> Last Updated: 2026-12-01
>
> This file holds everything to copy into the Chrome Developer Dashboard. It is not shipped in the extension zip.

## How to submit (step by step)

1. **Register** at https://chrome.google.com/webstore/devconsole. Sign in with the Google account you want to publish under, pay the one-time US$5 fee and verify your contact email.
2. **Upload** `store-assets/resumematch-v1.1.0.zip` with **Add new item**. Rebuild it with `package-store.ps1` if you change any code.
3. **Store listing tab**: paste the fields from [Store Listing](#store-listing). Upload the icon, screenshots and promo tile from `store-assets/`.
4. **Privacy tab**: paste the single purpose, the permission justifications, the data-use answers and the privacy policy URL from the sections below.
5. **Distribution tab**: Public, all regions, free.
6. Click **Submit for review**. A first review usually takes 1–3 business days, sometimes longer.

---

## Store Listing

**Extension Name**
```
ResumeMatch Job Finder
```

**Short Description** (manifest description, 119 characters)
```
Upload your resume and get a ranked list of live remote jobs that match your skills, then apply and track applications.
```

**Detailed Description** (paste as plain text)
```
Upload your resume and instantly see live remote jobs ranked by how well they match your skills and experience.

FEATURES
• Reads your resume (PDF, Word .docx or plain text) and picks out your job titles, skills and years of experience. You can also paste the text.
• Searches hundreds of live remote job postings from Remotive, Remote OK, Jobicy and Arbeitnow.
• Gives every job a match score and shows which of your skills it asks for, plus skills it wants that you don't list yet.
• Lets you edit your target roles and skills, and the list re-ranks immediately.
• Filter by minimum match, keyword or job board.
• Apply opens the original job posting in a new tab and adds it to your Applied list.
• Save jobs for later and track each application's status: Applied, Interviewing, Offer or Rejected.
• Drafts a short cover note for any job from your matching skills, ready to copy. On Chrome versions with built-in AI, you can rewrite it with AI that runs on your own computer.
• Works in Chrome's side panel, so job listings sit next to the page you're applying on.

HOW TO USE
1. Click the ResumeMatch icon in the toolbar to open the side panel.
2. Drop in your resume file, or paste its text.
3. Check the roles and skills it found, and add or remove any.
4. Browse your ranked matches, then click Apply on the ones you like.
5. Use the Saved and Applied tabs to keep track of your job search.

PRIVACY
Your resume never leaves your computer. It is read and stored only in your browser. To fetch jobs, the extension sends just short search keywords (such as a job title or skill) to the job boards, never your name, contact details or resume. There are no accounts, analytics, ads or tracking. Click "Delete my data" at the bottom of the panel to erase everything at any time.

NOTES
• Most listings are remote jobs. Each one links to its original posting on the job board.
• Image-only (scanned) PDFs can't be read. Paste your resume text instead.
• ResumeMatch is an independent project and is not affiliated with the job boards it lists.

SUPPORT
Questions or bugs: https://github.com/jonnelolivavirtualassistant/resumematch-job-finder/issues

Version 1.1.0: added "Delete my data".
```

**Category**
```
Productivity → Workflow & Planning
```
If the dashboard shows the older category list, choose "Productivity".

**Single Purpose**
```
Matches the user's uploaded resume against live job listings and helps them apply to and track the best-matching jobs.
```

**Primary Language**
```
English (United States)
```

## Graphics & Assets

All files are in `store-assets/`.

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon | 128×128 PNG | ✅ Ready | `icons/icon-128.png` |
| Screenshot 1 | 1280×800 | ✅ Ready | `store-assets/screenshot-1-upload.png` |
| Screenshot 2 | 1280×800 | ✅ Ready | `store-assets/screenshot-2-matches.png` |
| Screenshot 3 | 1280×800 | ✅ Ready | `store-assets/screenshot-3-cover-note.png` |
| Screenshot 4 | 1280×800 | ✅ Ready | `store-assets/screenshot-4-tracker.png` |
| Small Promo Tile | 440×280 | ✅ Ready | `store-assets/promo-small-440x280.png` |
| Marquee Promo Tile | 1400×560 | ✅ Ready | `store-assets/promo-marquee-1400x560.png` |

### Screenshot Notes
1. **Upload**: the starting screen, where you drop in a resume or paste its text.
2. **Matches**: the profile found from a sample resume and the ranked job list with match scores.
3. **Cover note**: a drafted cover note for one matching job.
4. **Tracker**: the Applied tab with status tracking.

The screenshots show the real extension panel with live job listings that were current on the capture date, beside a short caption. Sample resume data is fictional.

## Permissions Justification

Paste each line into its matching field on the Privacy tab.

| Permission | Type | Justification |
|------------|------|---------------|
| `sidePanel` | permissions | The extension's whole interface (resume upload, job matches, saved and applied lists) lives in Chrome's side panel. Clicking the toolbar icon opens it, so users can browse matches next to the job posting they are applying on. |
| `storage` | permissions | Saves the user's resume text, the roles and skills found in it, saved and applied jobs, and filter settings locally, so they are still there next time the panel opens. Nothing is synced or sent off the device. "Delete my data" clears it all. |
| `https://remotive.com/*` | host_permissions | Fetches live job listings from Remotive's public jobs API, searching with job-title and skill keywords from the user's profile. |
| `https://remoteok.com/*` | host_permissions | Fetches live job listings from Remote OK's public jobs API to rank against the user's resume. |
| `https://jobicy.com/*` | host_permissions | Fetches live job listings from Jobicy's public remote-jobs API to rank against the user's resume. |
| `https://www.arbeitnow.com/*` | host_permissions | Fetches live job listings from Arbeitnow's public job board API to rank against the user's resume. |

**Remote code**: No. All code is in the package. The extension only fetches JSON job data.

## Privacy & Data Use

These answers match the code and `PRIVACY.md`.

### Data Collection

**Does the extension collect user data?** Yes. It handles a resume that the user provides, and keeps it on the device.

| Data Type | Collected? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
|-----------|-----------|------------------------|---------|---------------------------|
| Personally identifiable info | ✅ Yes (the resume may contain name, email, phone, work history) | No. Stored only in the browser. | Find roles and skills to match jobs, and draft cover notes | No |
| Health info | No | | | |
| Financial info | No | | | |
| Authentication info | No | | | |
| Personal communications | No | | | |
| Location | No | | | |
| Web history | No | | | |
| User activity | No | | | |
| Website content | No | | | |

What leaves the device is search keywords only (for example "Virtual Assistant" or "Zapier"), sent to the four job-board APIs to fetch listings.

### Data Use Certification
Tick all three:
- [x] I do not sell or transfer user data to third parties, outside of the approved use cases
- [x] I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- [x] I do not use or transfer user data to determine creditworthiness or for lending purposes

## Privacy Policy

**Privacy Policy URL**
```
https://github.com/jonnelolivavirtualassistant/resumematch-job-finder/blob/main/PRIVACY.md
```

## Distribution

**Visibility**: Public
**Regions**: All regions
**Pricing**: Free

## Developer Info

**Publisher Name**: Jonnel Oliva. This is the display name you set on the developer account.

**Contact Email**: the email you verify on the developer account. It is shown publicly on the listing, and Google sends policy notices to it, so use one you check.

**Support URL**
```
https://github.com/jonnelolivavirtualassistant/resumematch-job-finder/issues
```

**Homepage URL**
```
https://github.com/jonnelolivavirtualassistant/resumematch-job-finder
```

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 1.1.0 | 2026-12-01 | Added "Delete my data". First Chrome Web Store submission. | Draft |
| 1.0.0 | 2026-12-01 | First public release on GitHub (load unpacked). | Released on GitHub |

## Review Notes

### Known Issues / Limitations
- Scanned or image-only PDFs have no text layer. The extension shows a clear message and offers paste-in text.
- Job sources are mostly remote roles. Match quality depends on what the boards list that day.
- The job boards ask for attribution. Every listing shows its source and links to the original posting, and the panel footer credits all four boards.

### Rejection History
| Date | Reason | Fix Applied | Resubmitted |
|------|--------|-------------|-------------|
