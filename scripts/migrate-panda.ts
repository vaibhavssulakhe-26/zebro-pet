// One-off: every saved pet becomes a robot panda (the only species now).
import { db } from "../src/lib/firebase-admin";

async function main() {
  const snap = await db().collection("pets").get();
  let n = 0;
  for (const d of snap.docs) {
    if (d.get("species") !== "panda") {
      await d.ref.update({ species: "panda" });
      n++;
    }
  }
  console.log(`checked ${snap.size} pets, migrated ${n} to panda`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
