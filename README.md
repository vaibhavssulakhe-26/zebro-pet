# TomoGPTchi

A 3D robot pet that keeps living while you're away. Hatch an egg, feed, charge and play with your robot, and chat with an AI personality that knows how it's feeling.

Built for **RoboFiesta, Problem Statement 3** (virtual pet / companion with a real backend).

## Problem statement (PS3)

Build a full-stack virtual pet where the pet's state is real and server-owned: needs decay with time (even when the owner is offline), care actions are validated, progress is persisted in a database, and the owner can interact with the pet through an AI conversation.

How TomoGPTchi answers it:

- Stats (fullness, energy, happiness) are stored in Firestore with a `lastUpdatedAt` timestamp. Every fetch and action recomputes the decay on the server, clamps to 0-100 and writes it back. The client never sends stats.
- Care actions have rules (too full, too tired, too hungry to play), give XP, and are logged per pet.
- Chat goes through a backend route that builds a prompt from the pet's live stats, recent activity and personality. If the AI call fails, it falls back to mood-based canned replies.

## What's inside

- **Real 3D pets.** The Panda and Panther are procedural 3D models built in Three.js (no model files): jointed legs driven by two-bone IK with a planted-foot gait, sit, sleep, jump, blinking, jaw movement, ear and tail motion, a rippling panther tail, and head/eye tracking of your cursor. They follow the official art's colors and details but are an approximation, not a pixel match.
- **Walkable forest.** Displaced terrain, a winding 3D flagstone path with moss, grass, flowers, bushes and boulders, instanced trees, ferns, glowing mushrooms, drifting leaves, fireflies, fog and real shadows (desktop). Click the ground and the pet walks there (with a marker). Drag to orbit, wheel/pinch to zoom, arrows or Q/E to orbit, **Free-look** to fly the camera with WASD.
- **Talk to it.** The mic button uses browser speech recognition (after you click it), sends the text to `/api/chat`, and the pet answers in its own voice (Panda higher and bubbly, Panther deeper) while its jaw moves. Spoken or typed commands run real actions: *come here, let's go for a walk, stop, follow me, sit down, jump, let's play, go to sleep*. A local parser handles clear phrases instantly; otherwise the model may attach one whitelisted `[[action:name]]` which the server validates before the browser acts on it.
- **Two species, official art.** Pick a Panther or a Panda before hatching (`public/images/pet-panther.png`, `pet-panda.png`). If an image is missing, the app falls back to the procedural 3D robot. An optional `pet-<species>-sleepy.png` is used for blinks and when the pet is tired.
- **Pet art (2D).** The official art is still used for selection cards, hatch reveal, profile, leaderboard and as the no-WebGL fallback. Legacy robot pets (no species) keep the older jungle scene.
- **Living jungle (older scene).** The jungle garden (trees, ferns, glowing flowers, fireflies that follow your cursor, a pond, fog, pointer parallax). The pet art is a camera-facing sprite that breathes, blinks, dims and droops when hungry or tired, and sparkles when happy. It follows your device clock: bright by day, glowing at night (add `?tod=night` or `?tod=day` to the URL to force it).
- **Touch interaction.** Tap the pet for hearts (server cooldown), drag Food or Battery onto it, tap the bowl / charger / ball, tap flowers for a little XP (server-capped). Every action also has a normal HTML button.
- **Explore mode (`/play`).** Walk the jungle with WASD / arrows or the touch joystick for 60 seconds. Collect fireflies and energy fruit, dodge glitch blobs. The server recomputes the score from counts, rejects runs that finish too fast or too slow, caps the reward, then adds happiness and XP.
- **Sound.** Generated effects (no audio files), muted by default, toggle on the dashboard and `/play`.
- **Fallbacks.** No WebGL: a 2D jungle with the pet art. `prefers-reduced-motion`: bobbing, parallax and bouncing are turned down. DPR is capped at 1.5.

## How to use

1. Open the site and **Sign up** (or use the demo login below).
2. Press **HATCH**, watch the egg crack, then pick a body color, eye glow, accessory and personality and name your robot. Use **Customize** on the dashboard to change the look later.
3. On the dashboard use **Feed**, **Charge** and **Play** (buttons, or tap the bowl, charger and ball in the scene, or drag Food / Battery onto the pet). Keep the three bars up and earn XP. Levels 1-4, 5-9 and 10+ unlock the Baby, Teen and Legendary Bot forms.
4. Talk to your pet in the chat box. Its mood changes how it answers.
5. Check the **Leaderboard** and your **Profile** (achievements).
6. On a phone: **Enable shake to play** (needs motion permission) or **Speak to wake** (microphone volume only, processed in the browser).

### Demo login

```
email:    demo@zebro.pet
password: Demo@1234
```

Create it with `npm run seed` (see below). The same script adds a few rival pets so the leaderboard isn't empty.

## Tech stack

- Next.js 16 (App Router) + TypeScript, Tailwind CSS 4, framer-motion
- three.js, @react-three/fiber, @react-three/drei, @react-three/postprocessing (bloom only). The robot and egg are built in code, no model files
- Firebase Auth (email/password) + Firestore, accessed only through API routes with `firebase-admin`
- Groq (OpenAI-compatible API, `llama-3.3-70b-versatile`), called server side only

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in the values below
npm run seed                 # creates the demo account + rival pets
npm run dev                  # http://localhost:3000
```

### Environment variables

| Name | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | browser | Firebase web config |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | browser | Firebase web config |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | browser | Firebase web config |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | browser | Firebase web config |
| `FIREBASE_SERVICE_ACCOUNT` | server | base64 of the service account JSON (`base64 -w0 key.json`) |
| `GROQ_API_KEY` | server | AI chat via Groq (optional, falls back to canned replies without it) |
| `DECAY_SPEED` | server | multiplier for decay speed, handy for demos (try `30`) |

### Firebase setup

1. Create a Firebase project, enable **Authentication > Email/Password** and create a **Firestore** database.
2. Project settings > General: add a web app and copy the config into the `NEXT_PUBLIC_*` vars.
3. Project settings > Service accounts: generate a key, then `base64 -w0 key.json` into `FIREBASE_SERVICE_ACCOUNT`.
4. Deploy `firestore.rules` (deny all client access): `firebase deploy --only firestore:rules`, or paste it into the console. The Admin SDK ignores rules, so the API keeps working.

## Data model

```
users/{uid}                 email, username, createdAt
pets/{uid}                  petName, species, hunger, energy, happiness, experience, level,
                            personality, bodyColor, eyeColor, accessory,
                            lastUpdatedAt, createdAt
pets/{uid}/activities/{id}  actionType, createdAt
```

`hunger` is stored as fullness (100 = well fed).

## Tuning

Gameplay numbers live in `src/lib/pet-config.ts`: decay per hour, action effects, limits, XP per level, growth stages.

## Deploy to Vercel

1. Push the repo to GitHub.
2. vercel.com > Add New > Project > import the repo (framework: Next.js, defaults are fine).
3. Add every variable from the table above in Settings > Environment Variables.
4. In Firebase Auth > Settings > Authorized domains, add your `*.vercel.app` domain.
5. Deploy, then run `npm run seed` locally (it writes to the same Firebase project) if you haven't yet.

## API

| Route | Auth | What it does |
| --- | --- | --- |
| `POST /api/user` | token | create the `users` doc after sign-up |
| `GET /api/pet` | token | pet with decay applied (persisted) |
| `POST /api/pet/hatch` | token | create the pet, one per user |
| `POST /api/pet/action` | token | `feed`, `charge` or `play` |
| `PATCH /api/pet/customize` | token | change body color, eye glow, accessory (validated against allowed lists) |
| `POST /api/chat` | token | AI reply in the pet's mood, plus an optional validated `action` (come, walk, stop, follow, sit, stand, jump, play, sleep, wave) |
| `POST /api/pet/touch` | token | `pet` (cooldown) or `flower` (capped) |
| `POST /api/play/start` | token | begin an explore run (needs some energy) |
| `POST /api/play/finish` | token | submit counts; server validates, caps and rewards |
| `GET /api/profile` | token | username, totals, achievements |
| `GET /api/leaderboard` | public | rank, pet name, species, owner username, stage, happiness, level, cosmetic look |
