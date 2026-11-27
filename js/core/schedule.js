/*
 * Academy timetable logic (pure, no DOM): what's on now / next, in the academy's own time
 * zone (Europe/Lisbon), whatever the device clock's zone is.
 *   schedule.localNow(tz, date?)      -> { day: 1..7 (Mon..Sun), min: minutes since 00:00 }
 *   schedule.status(classes, tz, date?) -> { live, cls, day, inDays } for the current / next class
 *   schedule.byDay(classes)           -> [[...classes on Mon], ..., [...on Sun]] sorted by start
 * classes: [{ days: [1, 3, 5], start: '21:00', end: '22:30' }, ...]
 */
window.BJJ = window.BJJ || {};

window.BJJ.schedule = (() => {
  const DAYS = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
  const toMin = (hhmm) => {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  };

  function localNow(tz, date = new Date()) {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
        .formatToParts(date)
        .map((p) => [p.type, p.value]),
    );
    return { day: DAYS[parts.weekday], min: Number(parts.hour) * 60 + Number(parts.minute) };
  }

  function byDay(classes) {
    return [1, 2, 3, 4, 5, 6, 7].map((d) =>
      classes.filter((c) => c.days.includes(d)).sort((a, b) => toMin(a.start) - toMin(b.start)),
    );
  }

  /** The class running now, else the next one (looking up to a week ahead). */
  function status(classes, tz, date = new Date()) {
    const { day, min } = localNow(tz, date);
    const week = byDay(classes);
    const live = week[day - 1].find((c) => toMin(c.start) <= min && min < toMin(c.end));
    if (live) return { live: true, cls: live, day, inDays: 0 };
    for (let k = 0; k < 8; k++) {
      const d = ((day - 1 + k) % 7) + 1;
      const next = week[d - 1].find((c) => k > 0 || toMin(c.start) > min);
      if (next) return { live: false, cls: next, day: d, inDays: k };
    }
    return null;
  }

  return { localNow, status, byDay, toMin };
})();
