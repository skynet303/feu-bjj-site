/*
 * Resolves clip ids to local files, plus simple preloading.
 *   "<giphyId>"    -> js/data/media.js       (article clips, Giphy CDN fallback)
 *   "local:<name>" -> js/data/media-local.js (imported clips, no remote copy)
 * Each clip carries `ar` = aspect ratio of the real picture inside the black
 * pillarbox bars, so views can crop the bars without cutting the athlete.
 */
window.BJJ = window.BJJ || {};

window.BJJ.mediaLib = (() => {
  const DEFAULT_AR = 1.2;
  const remoteGif = (id) => `https://media.giphy.com/media/${id}/giphy.gif`;
  const remoteStill = (id) => `https://media.giphy.com/media/${id}/480w_s.jpg`;
  const isLocal = (id) => String(id).startsWith('local:');

  function entry(id) {
    return (window.BJJ.media || {})[id] || (window.BJJ.mediaLocal || {})[id] || null;
  }

  function resolve(id) {
    const e = entry(id);
    const local = isLocal(id);
    return {
      id,
      gif: e ? e.gif : local ? '' : remoteGif(id),
      still: e ? e.still : local ? '' : remoteStill(id),
      remoteGif: local ? null : remoteGif(id),
      remoteStill: local ? null : remoteStill(id),
      ar: (e && e.ar) || DEFAULT_AR,
    };
  }

  /** Clip `index` of an exercise (wraps), default the first. */
  function clipFor(exercise, index = 0) {
    const clips = exercise.clips;
    return resolve(clips[((index % clips.length) + clips.length) % clips.length]);
  }

  /** Point an <img> at a src, falling back to the remote copy once if the local file fails. */
  function setImg(img, src, fallback) {
    if (img.dataset.src === src) return;
    img.dataset.src = src;
    img.onerror = fallback
      ? () => {
          img.onerror = null;
          img.src = fallback;
        }
      : null;
    img.src = src;
  }

  const cache = new Map();
  function preload(urls) {
    urls.forEach((u) => {
      if (!u || cache.has(u)) return;
      const im = new Image();
      im.decoding = 'async';
      im.src = u;
      cache.set(u, im);
    });
  }

  function preloadExercises(exercises) {
    const urls = [];
    exercises.forEach((e) =>
      e.clips.forEach((id) => {
        const r = resolve(id);
        urls.push(r.gif, r.still);
      }),
    );
    preload(urls);
  }

  return { resolve, clipFor, setImg, preload, preloadExercises, DEFAULT_AR };
})();
