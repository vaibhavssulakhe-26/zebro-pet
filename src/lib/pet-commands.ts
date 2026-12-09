// The only things a pet can be told to do. The AI is asked to pick one of these (or none),
// and a local parser handles clear spoken phrases instantly. Anything outside this list is ignored.

export const PET_COMMANDS = ["come", "walk", "stop", "follow", "sit", "stand", "jump", "play", "sleep", "wave"] as const;
export type PetCommand = (typeof PET_COMMANDS)[number];

export const isPetCommand = (v: unknown): v is PetCommand => PET_COMMANDS.includes(v as PetCommand);

const RULES: [PetCommand, RegExp][] = [
  ["stop", /\b(stop|halt|wait|stay|freeze|hold on)\b/],
  ["follow", /\b(follow me|follow my|come with me|walk with me)\b/],
  ["come", /\b(come here|come over|come to me|come back|over here|come closer|get over here)\b/],
  ["walk", /\b(go for a walk|let'?s (go|walk|explore)|take a walk|walk along|explore|let us (go|walk)|start walking|go explore|walk the path)\b/],
  ["sit", /\b(sit|sit down|take a seat)\b/],
  ["stand", /\b(stand up|get up|stand)\b/],
  ["jump", /\b(jump|hop|leap|bounce)\b/],
  ["sleep", /\b(go to sleep|sleep|nap|rest|lie down|good night|goodnight)\b/],
  ["play", /\b(let'?s play|play with me|want to play|play time|playtime|play a game|play)\b/],
  ["wave", /\b(wave|say hi|say hello|hello there|greet)\b/],
];

// Maps what the player said to a command. Returns null when it's just conversation.
export function parseCommand(text: string): PetCommand | null {
  const t = text.toLowerCase().replace(/[^a-z' ]+/g, " ");
  for (const [cmd, re] of RULES) if (re.test(t)) return cmd;
  return null;
}

// The chat model may end its reply with [[action:name]]. Strip it and validate it.
export function splitAction(reply: string): { text: string; action: PetCommand | null } {
  const m = reply.match(/\[\[\s*action\s*:\s*([a-z]+)\s*\]\]/i);
  const text = reply.replace(/\[\[[^\]]*\]\]/g, "").trim();
  const name = m?.[1]?.toLowerCase();
  return { text, action: isPetCommand(name) ? name : null };
}
