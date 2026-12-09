# Zebro Pet

A 3D robot pet that keeps living while you're away. Hatch an egg, feed, charge and play with your robot, and chat with an AI personality that knows how it's feeling.

**Live demo:** https://zebro-pet.vercel.app
**Repo:** https://github.com/vaibhavssulakhe-26/zebro-pet
**Demo login:** demo@zebro.pet / Demo@1234

Built for **RoboFiesta, Problem Statement 3** (virtual pet / companion with a real backend).

## Problem statement (PS3)

Build a full-stack virtual pet where the pet's state is real and server-owned: needs decay with time (even when the owner is offline), care actions are validated, progress is persisted in a database, and the owner can interact with the pet through an AI conversation.

How Zebro Pet answers it:

- Stats (fullness, energy, happiness) are stored in Firestore with a `lastUpdatedAt` timestamp. Every fetch and action recomputes the decay on the server, clamps to 0-100 and writes it back. The client never sends stats.
- Care actions have rules (too full, too tired, too hungry to play), give XP, and are logged per pet.
- Chat goes through a backend route that builds a prompt from the pet's live stats, recent activity and personality. If the AI call fails, it falls back to mood-based canned replies.

## What's inside

- **A robot panda, in real 3D.** Built in Three.js (no model file needed): jointed legs with two-bone IK and planted feet, sit / sleep / jump, blinking, jaw, ears, tail, head and eye tracking of your cursor, idle behaviours (look around, sniff, stretch, yawn, sit, play with the ball), a tired pet that slows down and yawns, a happy pet that hops and sparkles. Drop a hand-made `public/models/panda.glb` in and it replaces the procedural panda automatically (animations named like *idle* / *walk* are played; falls back if the file is missing).
- **A cosy golden-hour garden.** Cottage with smoke and a glowing window, stone path, flower beds, vegetable patch, fence, swing, trees, and a reflective pond with lily pads and ripples. Gradient sky with clouds, sun glow and light shafts. It follows your device clock: bright day, warm sunset, then a glowing night where the pet carries a lantern. Butterflies, birds, petals, fireflies. Post effects: bloom, depth of field, vignette (desktop); mobile drops shadows and heavy effects. Add `?tod=day` or `?tod=night` to force a time.
- **Scroll adventure (landing).** Dark intro with *Start the trail* / *Start muted*, the pet carries a lantern, the world fades into day. Native scroll (or Space / Up) walks the pet along the path with a chase camera; a joystick or WASD lets you wander off and return. HUD with stage counter, distance, trail map, sound toggle; 7 stages with signs, tablets and banners.
- **Dashboard.** Full-screen scene with glass HUD cards, slide-up chat, and big Feed / Charge / Play buttons. Tap the pet (server cooldown), drag Food or Battery onto it, tap the bowl, charger, ball and swing, or click the ground to walk it there. Orbit, zoom and free-look camera.
- **Talk to it.** Mic (after a click) -> browser speech recognition -> `/api/chat` (Groq, server-side) -> spoken reply with lip-sync. Commands (*come here, let's go for a walk, stop, follow me, sit, jump, let's play, go to sleep*) run through a local matcher, plus an optional model-suggested action that the server validates against a whitelist.
- **/play.** Explore the garden and nearby woods for 60 seconds with WASD or the joystick, collecting fireflies and fruit and avoiding dark blobs. The server recomputes the score, caps it, and adds happiness and XP.
- **Sound, no music.** All generated with WebAudio: wind, water, birds, crickets, frog, rustles, footsteps, feed / charge / collect effects and a soft pet voice blip. Muted by default, nothing plays before a click, with a toggle and volume slider.
- **Everything else:** hatch with a personality pick, real-time server decay, leaderboard (podium), profile, achievements. a short text message when WebGL fails (no flat images anywhere), reduced-motion support, DPR up to 2 on desktop and 1.5 on mobile, 400px layout.

Live: https://zebro-pet.vercel.app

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


## 3D only, rendering and assets

Every place a pet appears is real 3D: the landing trail, login/sign-up (the panda waits by the cottage door and reacts to typing, wrong passwords and success), hatch (egg on a pedestal, the panda emerges), dashboard, `/play`, leaderboard podium and rows (small live canvases that only exist while visible), and the profile turntable. If WebGL is missing you get a short text message, never a picture. The pet is a robot panda only; `npm run migrate:panda` converts any saved pet to it.

Render pipeline: ACES filmic tone mapping and sRGB output, PBR materials, image-based lighting, 2048 shadow maps (desktop), MSAA 4 + bloom + vignette + film grain on desktop, DPR up to 2 on desktop and 1.5 on mobile. No depth of field or blur.

Drop-in assets (all optional; the app works without them and says so on screen):

| File | Used for |
| --- | --- |
| `public/models/panda.glb` | the pet (clips named like idle / walk / sit / sleep / run are played with crossfades) |
| `public/hdri/sky.hdr` | environment lighting and reflections (a built-in studio environment is used if absent) |
| `public/models/garden/*.glb` | not wired in yet, the garden is built from code |

## Credits

| Asset | File | Source | License |
| --- | --- | --- | --- |
| Sky HDRI `kloofendal_48d_partly_cloudy_puresky` (2048x1024, image-based lighting and reflections) | `public/hdri/sky.hdr` | [Poly Haven](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) | CC0 |
| Trees, bushes, fern, flowers, rock, pebble (12 models) | `public/models/garden/*.glb` | Quaternius, [Stylized Nature MegaKit](https://quaternius.itch.io/stylized-nature-megakit) | CC0 1.0 (see `public/models/garden/LICENSE.txt`) |
| Draco decoder | `public/draco/*` | Copied from three.js (`examples/jsm/libs/draco/gltf`) | MIT / Apache-2.0 |
| Panda model | `public/models/panda.glb` | not added yet (fill in) | - |

The garden models are already Draco-compressed with WebP textures (about 2.9 MB for all twelve, 5.2 MB for the HDRI), so nothing needed re-optimising. They are drawn as instanced meshes, with the built-in code-made trees, bushes, flowers and rocks kept as a fallback if a file fails to load. Until `panda.glb` exists the app uses the procedural panda and shows a banner. All sound is generated in code and there is no music.
