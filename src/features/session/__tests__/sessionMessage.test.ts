import { type SignInPhase, sessionMessage } from "../sessionMessage";

const PHASES: SignInPhase[] = [
  "ask",
  "checking",
  "wrong",
  "tooShort",
  "unreachable",
];

describe("sessionMessage", () => {
  it("asks for the password, or for a first one on an empty deployment", () => {
    expect([
      sessionMessage("fr", "ask", false),
      sessionMessage("en", "ask", true),
    ]).toEqual([
      "C’est toi ? Ton mot de passe.",
      "Welcome. Pick a password, I’ll remember it.",
    ]);
  });

  it("says the minimum length of a first password", () => {
    expect(sessionMessage("fr", "tooShort", true)).toBe(
      "Un peu court. Il faut au moins 8 caractères.",
    );
  });

  it("has a text for every phase in both languages, without an em dash", () => {
    const texts = PHASES.flatMap((phase) =>
      (["fr", "en"] as const).map((locale) =>
        sessionMessage(locale, phase, false),
      ),
    );
    expect(texts.filter((t) => t.length === 0 || t.includes("—"))).toEqual([]);
  });
});
