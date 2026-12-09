export interface AchievementInput {
  total: number;
  feed: number;
  charge: number;
  play: number;
  level: number;
  ageMs: number;
}

const DAY = 86_400_000;

const defs = [
  { id: "hatched", title: "Hello, World", desc: "Hatched your first robot", test: () => true },
  { id: "first-feed", title: "First Bite", desc: "Fed your pet", test: (s: AchievementInput) => s.feed >= 1 },
  { id: "first-charge", title: "Plugged In", desc: "Charged your pet", test: (s: AchievementInput) => s.charge >= 1 },
  { id: "first-play", title: "Playmate", desc: "Played together", test: (s: AchievementInput) => s.play >= 1 },
  { id: "caretaker", title: "Dedicated Caretaker", desc: "25 care actions", test: (s: AchievementInput) => s.total >= 25 },
  { id: "level5", title: "Teen Bot", desc: "Reached level 5", test: (s: AchievementInput) => s.level >= 5 },
  { id: "level10", title: "Legendary Bot", desc: "Reached level 10", test: (s: AchievementInput) => s.level >= 10 },
  { id: "day-one", title: "One Whole Day", desc: "Pet is a day old", test: (s: AchievementInput) => s.ageMs >= DAY },
];

export function achievementsFor(input: AchievementInput) {
  return defs.map(({ id, title, desc, test }) => ({ id, title, desc, unlocked: test(input) }));
}
