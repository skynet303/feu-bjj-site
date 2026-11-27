/*
 * Digital belt ("faixa digital") - a long-term level system for home training.
 * Every counted training adds one stripe; with all stripes on a coloured belt, the next
 * counted training is the graduation to the next belt. On black belt, a degree is earned
 * every `blackEvery` trainings up to `blackMax`.
 * A training only counts when at least `minTrainedRatio` of the session was actually
 * trained (time played, not skipped).
 * Belt order follows the IBJJF colours (kids' grey/yellow/orange/green, then adult belts).
 */
window.BJJ = window.BJJ || {};

window.BJJ.beltConfig = {
  minTrainedRatio: 0.8,
  stripes: 4,
  perBelt: 5,
  blackEvery: 5,
  blackMax: 6,
  levels: [
    { id: 'white', body: '#f3efe6', bar: '#151515' },
    { id: 'grey', body: '#8d9196', bar: '#151515' },
    { id: 'yellow', body: '#f1c232', bar: '#151515' },
    { id: 'orange', body: '#ec7a1f', bar: '#151515' },
    { id: 'green', body: '#2f8a4c', bar: '#151515' },
    { id: 'blue', body: '#1f4ea6', bar: '#151515' },
    { id: 'purple', body: '#6a2d9f', bar: '#151515' },
    { id: 'brown', body: '#6e4224', bar: '#151515' },
    { id: 'black', body: '#141414', bar: '#d10f15' },
  ],
};
