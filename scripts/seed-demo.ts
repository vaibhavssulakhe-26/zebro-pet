// Creates the demo login and a few rival pets for the leaderboard.
// Usage: npm run seed   (needs FIREBASE_SERVICE_ACCOUNT in .env.local)
import { Timestamp } from "firebase-admin/firestore";
import { adminAuth, db } from "../src/lib/firebase-admin";

const DEMO = { email: "demo@zebro.pet", password: "Demo@1234", username: "demo_user" };
const HOUR = 3_600_000;

async function main() {
  const auth = adminAuth();
  const firestore = db();
  const now = Date.now();

  let uid: string;
  try {
    uid = (await auth.getUserByEmail(DEMO.email)).uid;
    await auth.updateUser(uid, { password: DEMO.password });
    console.log("demo user exists, password reset");
  } catch {
    uid = (await auth.createUser({ email: DEMO.email, password: DEMO.password })).uid;
    console.log("demo user created");
  }

  await firestore.collection("users").doc(uid).set({
    email: DEMO.email,
    username: DEMO.username,
    createdAt: Timestamp.fromMillis(now - 30 * HOUR),
  });

  const petRef = firestore.collection("pets").doc(uid);
  await petRef.set({
    petName: "Bolt",
    hunger: 72,
    energy: 64,
    happiness: 81,
    experience: 95,
    level: 3,
    personality: "playful",
    species: "panther",
    bodyColor: "orchid",
    eyeColor: "cyan",
    accessory: "scarf",
    lastUpdatedAt: Timestamp.fromMillis(now),
    createdAt: Timestamp.fromMillis(now - 29 * HOUR),
  });

  const old = await petRef.collection("activities").limit(100).get();
  await Promise.all(old.docs.map((d) => d.ref.delete()));
  const history = ["feed", "play", "charge", "feed", "play", "feed", "charge", "play"];
  await Promise.all(
    history.map((actionType, i) =>
      petRef.collection("activities").add({
        actionType,
        createdAt: Timestamp.fromMillis(now - (history.length - i) * 2 * HOUR),
      }),
    ),
  );

  const rivals = [
    ["Pixel", 92, 14, 520],
    ["Nova", 77, 9, 360],
    ["Gizmo", 58, 6, 220],
    ["Rusty", 33, 2, 60],
  ] as const;
  for (const [petName, happiness, level, experience] of rivals) {
    await firestore.collection("pets").doc(`seed-${petName.toLowerCase()}`).set({
      petName,
      hunger: 60,
      energy: 60,
      happiness,
      experience,
      level,
      personality: "curious",
      species: petName === "Nova" || petName === "Gizmo" ? "panda" : "panther",
      bodyColor: "lagoon",
      eyeColor: "lime",
      accessory: "goggles",
      lastUpdatedAt: Timestamp.fromMillis(now),
      createdAt: Timestamp.fromMillis(now - 72 * HOUR),
    });
  }

  console.log(`done. log in with ${DEMO.email} / ${DEMO.password}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
