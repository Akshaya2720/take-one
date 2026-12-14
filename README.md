# Take One

**Plan one film shoot and share a call sheet that the crew can read on a phone.** Set the location and general call, schedule scenes, and give each performer their own arrival time. No sign-in is required.

[Open the live app](https://take-one-shoot-day.glowingcress512.chatgpt.site/) · [Replay the clapperboard intro](https://take-one-shoot-day.glowingcress512.chatgpt.site/?intro=1) · [Run locally](#run-locally) · [Explore the code](#how-it-works)

<a href="screenshots/Editor.jpg"><img src="screenshots/Editor.jpg" width="66%" alt="Take One editor showing the shoot location, scene schedule and cast calls"></a>
<a href="screenshots/Mobile.jpg"><img src="screenshots/Mobile.jpg" width="28%" alt="Phone layout of the call sheet"></a>

## Try the sample shoot

The app opens with *The Last Monsoon*, a fictional production in Munnar, Kerala. The crew is called at **6:00 AM**, but Meera Nair is called at **5:30 AM** for a **6:30 AM** scene. This is why Take One keeps the general call, individual calls and scene start times separate.

1. Tap the clapperboard or select **Enter studio**. In **Editor**, open **Edit details** to see the date, location and general call.
2. Open Meera’s entry and change her call to **6:15 AM**. Enter **30** minutes for makeup and costume prep, then save.
3. Open the schedule warning. Meera would be ready at 6:45 AM, 15 minutes after scene 01 starts. Review the suggested **6:00 AM** call and apply it.
4. Open **Call Sheet → Day reel** to see cast arrivals, the general call, scenes and breaks in time order.
5. Choose Meera under **My Call**, then select **Share → Copy link**. Open it in a new tab to see the read-only version she receives.

To plan your own shoot, choose **Start new sheet**. Export the current draft first if you want to keep it.

## Build a call sheet

| Task | Where to go |
| --- | --- |
| Set up the day | **Edit details** stores the production title, shoot day, date, location, general call and notes. |
| Add performers | **Add cast** records each actor’s name, character, call time and preparation time. |
| Schedule the work | **Add scene** records a scene number, description, start time and duration. Link cast members so the app can check their calls. |
| Check the schedule | **Timeline** shows the day visually. Warnings flag overlapping entries, duplicate scene numbers, late cast calls and scenes running past midnight. |
| Handle a delay | **On set → Adjust times** previews changes to remaining work. Completed scenes and checked-in actors stay fixed. |
| Send the plan | **Call Sheet** offers a map, calendar download, plain-text brief, share link and print layout. Choose Save as PDF in the browser’s print dialog for a file copy. |

[Day reel](screenshots/DayReel.jpg) · [Personal call sheet](screenshots/My-Call.jpg) · [On-set view](screenshots/On-set.jpg) · [Opening slate](screenshots/Slate.jpg) · [Figma concept](https://www.figma.com/design/7JHstDILZ6QhEZVoraKerN)

## Import production notes with Cue

Paste these lines into **Cue** and select **Generate**. Use one entry per line.

```text
DAY 02, Fort Kochi
Sc 21 — Anjali reaches the pier. EXT, day. 7:15 AM
സീൻ ൨൨ — കടൽത്തീരത്ത് ഒരു കൂടിക്കാഴ്ച. പകൽ 10.30
Scene 23 — Aditya cafe-il ethunnu. INT, day 1 PM
Lunch break 1:30 PM
Scene 24 — Anjali and Aditya leave the café, after lunch
```

**Scene desk** separates ready entries from lines that need attention. Check the proposed day and location, then use **Find open times** for the last scene. The scheduler assumes 30 minutes when a duration is missing. Review the suggested times and select **Apply** for the entries you want.

The parser recognises common English, Malayalam and Manglish formats, including Malayalam numerals. It preserves the original descriptions. Imported scenes join the current draft, so start a new sheet first for a different shoot day.

[Scene desk screenshot](screenshots/SceneDesk.jpg) · [Shot planner screenshot](screenshots/ShotPlanner.jpg)

### What works without an API key

| Tool | Example | How it works |
| --- | --- | --- |
| Cue commands | `Move scene 05A to 3 PM` | Local rules match the scene and preview the edit. |
| Ask Cue | `Who is in scene 03?` | A text classifier matches the question to supported topics. The answer comes from the current sheet. |
| Cast idle time | Compare call times with a 30-minute buffer | The app works backwards from each performer’s first linked scene, allowing for prep and the chosen buffer. You select which changes to apply. |
| Shot planner | Suggest framing for a sunrise scene | A small Naive Bayes classifier uses English words in descriptions and notes. You can edit each suggestion before saving. |
| Script import | Paste headings starting with `INT.` or `EXT.` | The local parser splits scenes and matches existing character names. Check the extracted notes before sharing. |

Ask Cue supports a limited set of scheduling questions. Prep suggestions use keyword matches. Confirm travel, wardrobe and equipment needs with the crew.

## Saving and sharing

Take One keeps **one editable draft per browser profile** in local storage. The editor supports up to 20 undo steps during the current session. Use **More options → Export JSON** to back up a draft and **Import JSON** to restore it.

**Shared links are snapshots.** The app compresses the selected sheet into the URL after `#sheet=`. Anyone with the link can read it. Links are unencrypted, cannot be revoked and do not receive later edits. Send a fresh link after changing the schedule.

- **Full sheet** includes the schedule, cast and notes. Check for private details before sharing.
- **My Call** includes the selected performer, their notes and linked scenes. It removes other cast entries, general notes and scene notes. Names in scene descriptions remain visible.
- **Check-in status** stays out of shared links. JSON backups retain it.
- Short links can be shared by QR code. For a sheet too large for a link, print a PDF. Calendar files use local times, so import them in the shoot’s time zone.

## Run locally

Use Node.js 22.14 or newer and npm. The core app runs without a database or API key.

```bash
git clone https://github.com/Akshaya2720/take-one.git
cd take-one
npm ci
npm run dev
```

Open the local URL printed by Vite. Microphone and clipboard features require browser support and a secure origin such as localhost or HTTPS. Voice transcription may use the browser provider’s service.

### Test and build

| Command | Purpose |
| --- | --- |
| `npm test` | Run Vitest and React Testing Library tests for editing, time parsing, conflicts, sharing, imports and API fallback. |
| `npm run build` | Type-check the app and API, then build the frontend in `dist/`. |
| `npx vite preview` | Serve the production frontend locally after building. |

The [test suite](src/app.test.tsx) includes simulated Gemini responses. It does not require a live API key.

## Optional Gemini integration

Gemini can turn free-form production instructions into proposed edits. The default local workflow remains available if the service is unavailable.

1. Create a key in [Google AI Studio](https://aistudio.google.com/apikey).
2. For local development, copy [`.env.example`](.env.example) to `.env.local` beside `package.json`. Fill in the values below and run `npx vercel dev`. The Vite development server alone does not run `api/cue.ts`.
3. For Vercel, import the repository with the Vite preset, use `npm run build` and publish `dist/`. Add the variables in the project’s environment settings and redeploy.

| Variable | Value | Scope |
| --- | --- | --- |
| `GEMINI_API_KEY` | Your private Gemini key | Server only |
| `GEMINI_MODEL` | `gemini-flash-latest` or a supported model ID | Server only |
| `VITE_CUE_ENABLED` | `1` | Public feature flag |

**Never commit a key or put it in a variable starting with `VITE_`.** Cloud extraction sends the entered text, local date and schedule details, including names, roles, IDs and times, to Google. Choose **Parse locally** to keep that step on the device.

To check the integration, enter `Set the production title to Rainfall and move the general call to 7 AM` and select **Generate**. The review identifies the source as **Gemini** or **Local parser**. Proposed changes require confirmation. The server validates the response and limits requests per instance. Set provider quotas before enabling a public deployment.

## How it works

The frontend uses React, TypeScript, Vite, Tailwind CSS and Motion. Zod validates the sheet and proposed edits. The two server entry points share the same Gemini handler.

| File | Responsibility |
| --- | --- |
| [App.tsx](src/App.tsx) | Coordinates the draft, views, saving and undo. |
| [model.ts](src/model.ts) | Defines the sheet schema, sorts times, checks conflicts and creates shareable snapshots. |
| [Panels.tsx](src/Panels.tsx) and [Production.tsx](src/Production.tsx) | Render the forms, timeline, sharing, on-set controls and calendar export. |
| [Cue.tsx](src/Cue.tsx) and [cue.ts](src/cue.ts) | Route instructions, preview edits and merge approved changes. |
| [notes.ts](src/notes.ts) and [Desk.tsx](src/Desk.tsx) | Parse multilingual notes and display the import review and day reel. |
| [Assistant.tsx](src/Assistant.tsx) and [Studio.tsx](src/Studio.tsx) | Answer schedule questions, calculate call adjustments and suggest shots. |
| [api/cue.ts](api/cue.ts), [worker/index.ts](worker/index.ts) and [serverCue.ts](src/serverCue.ts) | Handle Vercel and Worker requests, call Gemini and validate replies. |

Times are stored as zero-padded `HH:mm` values. Sorting these strings puts a single day in chronological order. For calculations, the app converts times to minutes. The latest feasible cast call is the first assigned scene’s start time minus preparation time.

## Scope and next steps

The current version covers one shoot date. Overnight schedules, live collaboration and account-based permissions are outside its scope. The next priorities are revocable links, schedule revisions that recipients can see, and support for shoots that continue past midnight.

## AI tools used in development

ChatGPT and Codex helped implement the interface, scheduling logic, tests and documentation. OpenAI image generation produced the clapperboard and location artwork. The optional Gemini integration runs separately when configured.
