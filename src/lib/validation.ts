export function passwordProblem(pw: string): string | null {
  if (pw.length < 8) return "Use at least 8 characters";
  if (!/[a-z]/.test(pw)) return "Add a lowercase letter";
  if (!/[A-Z]/.test(pw)) return "Add an uppercase letter";
  if (!/\d/.test(pw)) return "Add a number";
  return null;
}

export const usernameOk = (u: string) => /^[a-zA-Z0-9_]{3,20}$/.test(u);
export const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
