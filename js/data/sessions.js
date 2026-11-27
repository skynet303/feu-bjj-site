/*
 * 35-minute session plan - every round is different.
 *
 * Each session: 3 rounds x 11 drills x 1 min + 2 x 1 min rest = 35:00 exactly.
 * No drill repeats inside a session, so a session is 33 different drills.
 *
 *   Part 1 (Sessions 1-2) introduces all 62 drills, easiest variations first,
 *                         with harder variants building across the rounds
 *                         (triangle -> 180 triangle -> double triangle, etc).
 *   Part 2 (Sessions 3-4) runs all 62 again, remixed into new combinations.
 *
 * 4 x 33 = 132 slots: every drill appears twice across the plan, and 8 core
 * fundamentals (triangle, quick knee cut, bridging, walrus walk...) three times.
 * Left/right pairs stay back to back, and Rope Pull flows into Push The Wall.
 */
window.BJJ = window.BJJ || {};

window.BJJ.plan = {
  targetSec: 35 * 60,
  format: { workSec: 60, restSec: 60 },
  parts: [
    { id: 1, title: 'Part 1 · Learn every drill', text: 'Sessions 1 and 2 cover all 62 drills, easiest variations first.', sessions: [1, 2] },
    { id: 2, title: 'Part 2 · Remix', text: 'Sessions 3 and 4 run all 62 again in brand-new combinations.', sessions: [3, 4] },
  ],
  sessions: [
    {
      id: 1,
      part: 1,
      title: 'Foundations',
      subtitle: 'Rolls, shrimps, bridges, the knee cut and your first takedown',
      rounds: [
        {
          label: 'Learn to move',
          exercises: [
            'rock-and-kick', 'backward-shoulder-roll', 'shoulder-shuffle', 'the-short-knee-cut',
            'kicking-up', 'the-bear-crawl', 'step-up-from-kneeling', '180-rock',
            'technical-standup-left', 'technical-standup-right', 'walrus-walk',
          ],
        },
        {
          label: 'Build the base',
          exercises: [
            'rocking-s-sit', 'the-knee-cut', 'bridging', 'crab-walk',
            'shrimping-right', 'shrimping-left', 'monkey-shuffle', 'standing-up-from-kneeling',
            'rope-pull', 'push-the-wall', 'the-sprawl',
          ],
        },
        {
          label: 'Put it together',
          exercises: [
            'forward-shoulder-rolls', 'quick-knee-cut', 'one-legged-bridge-left', 'one-legged-bridge-right',
            'pepper-mill', 'leg-circles-right', 'leg-circles-left', 'sumo-step',
            'triangle-choke', 'seated-break-fall', 'double-leg-takedown',
          ],
        },
      ],
    },
    {
      id: 2,
      part: 1,
      title: 'Level Up',
      subtitle: 'Pepper mills, the triangle series, one-foot shrimps and explosive passing',
      rounds: [
        {
          label: 'Balance & control',
          exercises: [
            'alternating-s-sit', 'knee-cut-follow-through', 'stationary-shrimp-left', 'stationary-shrimp-right',
            'alternating-technical-standups', 'walrus-walk', 'triangle-choke', 'ski-slopes',
            'forward-shoulder-rolls', 'inch-worm', 'seated-breakfall-hands-feet',
          ],
        },
        {
          label: 'Explosive power',
          exercises: [
            'the-gyro', 'single-side-knee-cut', 'shrimping-one-foot', 'donkey-kick',
            '180-triangle-choke', 'long-step', 'explosive-bridge', 'pepper-mill-elbow',
            'egg-beaters', 'army-crawl', 'single-foot-hop',
          ],
        },
        {
          label: 'Hardest variations',
          exercises: [
            'the-granby', 'standing-knee-cut', 'shrimping-alternate-foot', 'scorpion-kick',
            'double-triangle-choke', 'pepper-mill-shoulder', 'bridge-and-turn', 'spiderman-pushups',
            'quick-knee-cut', 'breakfall-from-feet', 'sprawl-double-leg-combo',
          ],
        },
      ],
    },
    {
      id: 3,
      part: 2,
      title: 'Remix: Flow & Pass',
      subtitle: 'Every guard-flow drill remixed with the hardest passing work',
      rounds: [
        {
          label: 'Flow',
          exercises: [
            'kicking-up', 'knee-cut-follow-through', 'shrimping-right', 'shrimping-left',
            'long-step', '180-triangle-choke', 'scorpion-kick', 'leg-circles-right',
            'leg-circles-left', 'spiderman-pushups', 'seated-breakfall-hands-feet',
          ],
        },
        {
          label: 'Hips & power',
          exercises: [
            '180-rock', 'single-side-knee-cut', 'one-legged-bridge-left', 'one-legged-bridge-right',
            'pepper-mill-elbow', 'rocking-s-sit', 'ski-slopes', 'backward-shoulder-roll',
            'army-crawl', 'quick-knee-cut', 'sprawl-double-leg-combo',
          ],
        },
        {
          label: 'Burn-out',
          exercises: [
            'rock-and-kick', 'standing-knee-cut', 'bridging', 'pepper-mill-shoulder',
            'double-triangle-choke', 'donkey-kick', 'shoulder-shuffle', 'inch-worm',
            'crab-walk', 'single-foot-hop', 'breakfall-from-feet',
          ],
        },
      ],
    },
    {
      id: 4,
      part: 2,
      title: 'Remix: Escape & Take Down',
      subtitle: 'Escapes, standups and takedowns remixed with the fundamentals',
      rounds: [
        {
          label: 'Fundamentals',
          exercises: [
            'the-gyro', 'the-short-knee-cut', 'stationary-shrimp-left', 'stationary-shrimp-right',
            'triangle-choke', 'monkey-shuffle', 'technical-standup-left', 'technical-standup-right',
            'bridging', 'walrus-walk', 'seated-break-fall',
          ],
        },
        {
          label: 'Build',
          exercises: [
            'egg-beaters', 'the-knee-cut', 'shrimping-one-foot', 'step-up-from-kneeling',
            '180-triangle-choke', 'the-bear-crawl', 'explosive-bridge', 'rope-pull',
            'push-the-wall', 'sumo-step', 'the-sprawl',
          ],
        },
        {
          label: 'Finish strong',
          exercises: [
            'alternating-s-sit', 'standing-up-from-kneeling', 'shrimping-alternate-foot', 'pepper-mill',
            'the-granby', 'double-leg-takedown', 'forward-shoulder-rolls', 'bridge-and-turn',
            'alternating-technical-standups', 'breakfall-from-feet', 'sprawl-double-leg-combo',
          ],
        },
      ],
    },
  ],
};

window.BJJ.sessionById = Object.fromEntries(window.BJJ.plan.sessions.map((s) => [String(s.id), s]));

/** Session ids a drill appears in, e.g. sessionsFor('bridging') -> [1, 3, 4] */
window.BJJ.sessionsFor = (exerciseId) =>
  window.BJJ.plan.sessions
    .filter((s) => s.rounds.some((r) => r.exercises.includes(exerciseId)))
    .map((s) => s.id);
