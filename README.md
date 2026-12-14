# Take One

[Open the live app](https://take-one-shoot-day.glowingcress512.chatgpt.site/)

A single-day film call sheet for coordinators and performers. A coordinator can schedule scenes and cast separately, check whether anyone needs an earlier call, then send a phone-friendly snapshot. The sample production and cast are fictional.

![Editor](screenshots/Editor.jpg)

## Run on Windows, macOS or Linux

Use Node 22.14+ and npm. Extract the folder, open it in VS Code and run these commands in its terminal.

    npm ci
    npm run dev

Open the address Vite prints. Run the checks with the following commands.

    npm test
    npm run build

The build type-checks the app and API, then writes the frontend to dist. To preview this static output locally run npx vite preview. Use HTTPS or localhost for microphone and clipboard features.

## Quick demo

1. Open Edit details and change the location. Select a scene row to change assignments. The dots open the same form.
2. Enter the lines below in Cue and select Parse locally. Check both times before applying.

       Scene 11 - Gate arrival - 2 PM
       15:30 - Scene 12A - Monsoon chase

3. Try “Shift all scenes by 30 minutes”. The review lists the old times. Apply, then undo.
4. Set Meera’s call to 07:00. Expand the warning and apply the proposed earlier call. Inspect Timeline.
5. Select Call Sheet, pick Meera under My Call, then share. Verify the link in an incognito window. Print from Call Sheet and choose Save as PDF.
6. Export JSON from More options before starting a new day. Start new sheet is also at the bottom.

## Design and architecture

React and TypeScript with Vite, Tailwind, custom CSS, Motion and Lucide. DM Serif Display headings and monospaced times separate film identity from schedule data. The illustrated Munnar header uses a generated landscape, independent birds and mist, and reduced-motion styles. All fonts are bundled.

App owns a validated Sheet and recent history. Panels renders forms, sharing and the timeline. The model contains the Zod schema, sample, time math, conflict checks and snapshot encoding. Cue handles interaction. The lowercase cue module parses and merges changes. Vitest and Testing Library cover model and interaction behaviour.

Data stays in this browser under takeone:v1. There is one local draft and up to 20 in-memory undo steps. Full snapshots contain the entire schedule including notes. Personal snapshots contain one actor, their assigned scenes and that actor’s notes. Review descriptions before sharing. No encryption, revocation or automatic updates. Share only with intended recipients. Large sheets may require JSON or PDF. A QR code appears only for shorter URLs.

## Vercel and optional Gemini

Import this folder as the repository root on Vercel. Select Vite, npm run build and dist. For a public demo disable deployment protection for production and check the production URL signed out. No database is required.

The static build defaults to rules-based parsing. This supports formatted scene lists, basic cast lines and bulk time shifts. It cannot reliably interpret arbitrary prose. For example 06:30 means morning. Check each proposed change.

To enable Gemini on Vercel, configure GEMINI_API_KEY server-side, GEMINI_MODEL to a supported model for your account, and VITE_CUE_ENABLED to 1. Redeploy. Only the enable flag is public. Never prefix the key with VITE_. Use vercel dev to test the API locally. Plain Vite does not run serverless functions.

Generate uses the optional API to interpret natural language and screenplay excerpts. It sends the typed text, local date and schedule IDs, names, roles and times. Parse locally bypasses the API. Voice transcription depends on browser support and may use the browser vendor’s service. The API accepts bounded input, throttles per instance, requests JSON and validates the output. Cue falls back locally when unavailable. No model can execute code or save directly. Production use needs shared rate limits and quotas.

## Limits and next steps

One shoot date, no overnight rollover, three selectable covers, no live sync. The timeline uses one line per event, with colour for event type and a time ruler on desktop. Editing uses a dialog. Preparations use combined minutes. Print uses browser pagination. No live weather, team accounts or script file uploads. Next priorities are revocable shared links and daylight-aware multi-day scheduling.

## AI disclosure

ChatGPT / Codex generated the implementation, tests and documentation. OpenAI image generation produced the landscape. The AI integration in the app is separate from those development tools. The candidate should report only their actual personal edits and time.

## On set

Use the On set button in the illustrated header. Mark arrivals, finish scenes and reopen an entry by selecting it again. Adjust times previews a delay or earlier start for the remaining scenes and breaks. Optionally include cast with pending assignments who have not checked in. The general call stays fixed. Re-share after schedule changes. Attendance is saved locally and included in the editor’s JSON backup, but removed from shared links.

Under Call Sheet, Map opens the location in Google Maps. Calendar downloads a floating local-time ICS file for the general call and scenes, or the selected actor’s call and assigned scenes. Import it in the shoot’s time zone. Copy brief makes a plain-text schedule. Cue also recognises “Move scene 05A to 3 PM” and “Change Meera’s call time to 6 AM” locally.

![On set](screenshots/On-set.jpg)

## Film Studio edition

[Editable Figma concept](https://www.figma.com/design/7JHstDILZ6QhEZVoraKerN) for the editor and shot planner. Choose the camera, waterfront or jeep artwork in Edit details. The cover is independent of the map location.

Open Shot planner to preview editable framing suggestions for unfinished scenes. The on-device classifier uses a tiny English vocabulary. Lens hints are creative starting points. The full sheet includes saved shot labels.

Expand Cue, choose Script example, then Generate. Lines beginning INT., EXT. or INT/EXT. start scenes. The local parser recognises existing character names and proposes unused scene numbers. It stores the first 300 characters of each scene body as editable notes. Review and remove sensitive excerpts before applying and sharing. Suggest open times respects existing calls, prep and breaks and assumes 30 minutes for unspecified durations. It leaves times blank if no slot remains. Review the result before applying.

The new features run locally without a Gemini key. Only the optional cloud integration uses a large language model.

## Scene desk and Day reel

Open Cue, select Mixed-language demo, then Generate. The local line parser recognises Sc, Scene, സീൻ, Malayalam numerals, dotted times, INT/EXT, day or night markers, day and location headers and common breaks. Keep one entry per line. The parser preserves Manglish descriptions as written. It does not translate prose. Use explicit AM/PM or a 24-hour clock for precise scheduling.

Review the proposed day and location before applying. Imported rows join the current draft. Use Start new sheet first when the shoot is a different day. Select To review for missing times or duplicates. Update an existing scene only by ticking its update box. Skipped lines are excluded. If you apply only the ready entries, unresolved source lines remain in Cue until you navigate away. Find open times reserves 30 minutes for unspecified durations and will not resolve “after lunch” without a timed lunch. Check any schedule warnings and adjust the times before sharing.

Open Call Sheet and select Day reel to combine crew call, actors, scenes and breaks in chronological order. Filter by type or choose an actor from My Call. Printing uses the full split layout for the current selection.

![Scene desk](screenshots/SceneDesk.jpg)

## Opening slate and Ask Cue

Open [the entrance](https://take-one-shoot-day.glowingcress512.chatgpt.site/?intro=1) to replay the slate. A tap triggers a single clap with no voice. Shared sheets bypass the intro. The normal editor shows it once per tab session.

Click the Cue field and choose Ask Cue. Try “Who is in scene 03?” or select Cast idle time. Review the proposed calls and select only the people whose travel and wardrobe needs allow a change. Prep hints come from keywords and need a human review. The assistant works locally without a key and handles a limited set of schedule questions.

![Opening slate](screenshots/Slate.jpg)

### Cloud extraction setup

1. Create a key at https://aistudio.google.com/apikey. Keep it private.
2. On Vercel, open your project settings and choose Environment Variables. Set GEMINI_API_KEY to the key, GEMINI_MODEL to gemini-flash-latest or a supported Flash model ID, and VITE_CUE_ENABLED to 1. Select Production and redeploy.
3. For development only, copy .env.example to .env.local next to package.json. Fill in the key there. Run npx vercel dev. Never commit .env.local.
4. In Cue, type “Set the production title to Rainfall and move the general call to 7 AM” and press Generate. A successful cloud response shows Gemini in Review changes. Local parser indicates the local fallback. Ask Cue questions, scene lists handled by Scene Desk, and camera suggestions stay local.

Vercel runs api/cue.ts. The hosted Worker runs the same extraction logic and detects GEMINI_API_KEY at runtime. Cloud extraction sends the input and schedule details including names to Google. Use fictional data for testing and configure project quotas before public use. The sample rate limit is per server instance.

### Clapperboard entrance

Tap the board, swipe it left or press Enter studio. The AI-generated clapperboard in src/Slate.tsx pivots around the top screw, closes and exits left. Reduced motion skips the pull. The crew URL still bypasses the entrance.

The downloadable project builds for Vercel. The managed deployment also includes a Worker build target. Both use src/serverCue.ts to validate cloud responses. With no hosted secret the local parser remains available. Use a newly created server secret and keep it out of chat, source control, screenshots and all client settings.
