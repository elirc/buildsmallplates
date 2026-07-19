/**
 * Plain-language education sheets. No videos, no server — just honest words.
 */

export interface EducationSheet {
  id: string;
  title: string;
  body: string;
}

export const EDUCATION: EducationSheet[] = [
  {
    id: 'rpe',
    title: "What's RPE?",
    body: `RPE — Rating of Perceived Exertion — is a 6-to-10 score for how hard a set felt.

10 means you had nothing left: one more rep was impossible. 9 means one rep left in the tank, 8 means two, and so on down to 6, which is a warm-up-ish effort. Half steps like 8.5 mean "one more rep for sure, maybe two."

RIR (Reps In Reserve) is the same idea flipped: RIR 2 = RPE 8. Use whichever reads better to you — the app converts.

Why bother? Most working sets should live around RPE 7–9. Constant 10s bury you; constant 6s waste your time. Logging RPE teaches you to feel the difference — a skill that matters more each year you train. It's always optional per set.`,
  },
  {
    id: 'deload',
    title: 'What’s a deload?',
    body: `A deload is a planned step backward: the app drops a stalled lift by about 10%, and you climb again.

It isn't a punishment and it isn't failure. When you miss reps three sessions in a row, grinding the same weight a fourth time rarely works — fatigue is the problem, not effort. Dropping the weight lets you accumulate quality reps and momentum, and the lighter weeks feel great.

Lifters rebuild past their old sticking point more often than not. If the same lift needs a second deload, that style of session-to-session progress has done its job — the app will suggest switching that lift to a rep-range progression, which keeps working for years.`,
  },
  {
    id: 'amrap',
    title: 'What’s an AMRAP set?',
    body: `AMRAP means "As Many Reps As Possible" — on the last set of some lifts, instead of stopping at the target, you keep going until you couldn't complete another rep with good form.

Stop when your form breaks or the bar speed grinds to a crawl. It should be hard; it shouldn't be dangerous.

The app uses your AMRAP number to make smarter decisions: hit the target, and the normal increment applies. Blow past it by 5+ reps and the app suggests a double jump so easy weights don't waste your sessions. The engine proposes — you decide.`,
  },
  {
    id: 'warmup',
    title: 'Why these warm-up sets?',
    body: `Cold muscles lift badly. Before each barbell lift the app ramps you up: an empty bar set, then roughly 40%, 60%, and 80% of the day's working weight, with fewer reps each step so you're warm but not tired.

Every warm-up weight is rounded to plates you actually have, so there's no arithmetic at the rack. Feel free to add an extra light set on cold days — warm-ups are free; missed working sets aren't.`,
  },
  {
    id: 'start-light',
    title: 'Why start so light?',
    body: `Because the weights are coming for you either way. Adding 2.5 kg per session means +30 kg in three months — starting 10 kg "too light" costs you two easy weeks and buys you months of momentum, practiced technique, and zero missed reps.

Starting too heavy does the opposite: you stall in week three, deload, and end up behind the lifter who started with the empty bar. Swallow the ego now; it's the last time the bar will ever feel this light.`,
  },
  {
    id: 'double-progression',
    title: 'What’s double progression?',
    body: `Double progression moves two dials, one at a time: reps first, then weight.

Each exercise has a rep range, say 8–12. You stay at one weight, adding a rep per session — 3×8, 3×9, 3×10… — until every set hits 12. Then the weight goes up and you drop back to 3×8 with the new load.

It's slower than adding weight every session, and that's the point: it keeps delivering long after session-to-session jumps stop, and it works beautifully for dumbbell and cable exercises where the next weight up is a big percentage jump.`,
  },
];

export const EDUCATION_MAP: Record<string, EducationSheet> = Object.fromEntries(
  EDUCATION.map((e) => [e.id, e]),
);
