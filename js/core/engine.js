/*
 * Drift-free playback engine for a timeline.
 * Position is derived from performance.now(), so the clock stays correct even if
 * frames are dropped or the tab is throttled. rAF drives smooth UI while visible;
 * a 250 ms interval keeps cues firing when rAF is paused (background tab).
 *
 * Events:
 *   segment  { seg, prev, playing }        - entered a new segment
 *   second   { seg, remaining, playing }   - whole-second countdown changed
 *   tick     { pos, seg, remaining, progress, sessionElapsed }
 *   state    { playing, finished }
 *   complete {}
 */
window.BJJ = window.BJJ || {};

window.BJJ.Engine = class Engine {
  constructor(tl, { speed = 1 } = {}) {
    this.tl = tl;
    this.speed = speed > 0 ? speed : 1;
    this.playing = false;
    this.finished = false;
    this._base = 0;
    this._anchor = 0;
    this._segIndex = -1;
    this._lastSecond = null;
    this._raf = 0;
    this._interval = 0;
    this._pendingAnnounce = false;
    this._listeners = {};
    this._loop = this._loop.bind(this);
  }

  on(evt, fn) {
    (this._listeners[evt] ||= []).push(fn);
    return () => {
      this._listeners[evt] = this._listeners[evt].filter((f) => f !== fn);
    };
  }

  _emit(evt, payload) {
    (this._listeners[evt] || []).forEach((fn) => fn(payload));
  }

  get pos() {
    if (!this.playing) return this._base;
    return Math.min(this.tl.total, this._base + ((performance.now() - this._anchor) / 1000) * this.speed);
  }

  get segment() {
    return this.tl.segments[Math.max(0, this._segIndex)];
  }

  get sessionElapsed() {
    return Math.max(0, this.pos - this.tl.leadIn);
  }

  play() {
    if (this.playing || this.finished) return;
    this._anchor = performance.now();
    this.playing = true;
    // A seek while paused re-announces the segment once playback starts.
    if (this._pendingAnnounce) {
      this._pendingAnnounce = false;
      this._segIndex = -1;
      this._lastSecond = null;
    }
    this._startLoops();
    this._emit('state', { playing: true, finished: false });
    this.update();
  }

  pause() {
    if (!this.playing) return;
    this._base = this.pos;
    this.playing = false;
    this._stopLoops();
    this._emit('state', { playing: false, finished: this.finished });
    this.update();
  }

  toggle() {
    if (this.playing) this.pause();
    else this.play();
  }

  seek(pos) {
    if (this.finished) this.finished = false;
    this._base = Math.min(Math.max(0, pos), this.tl.total - 0.001);
    this._anchor = performance.now();
    this._segIndex = -1;
    this._lastSecond = null;
    if (!this.playing) this._pendingAnnounce = true;
    this.update();
  }

  jumpTo(i) {
    const seg = this.tl.segments[i];
    if (seg) this.seek(seg.start);
  }

  next() {
    const i = this.segment ? this.segment.i : 0;
    if (i >= this.tl.segments.length - 1) this._finish();
    else this.jumpTo(i + 1);
  }

  /** Restart the current segment, or go back one if we're within its first 3 s. */
  prev() {
    const seg = this.segment;
    if (!seg) return;
    const into = this.pos - seg.start;
    this.jumpTo(into > 3 || seg.i === 0 ? seg.i : seg.i - 1);
  }

  restartSegment() {
    if (this.segment) this.jumpTo(this.segment.i);
  }

  update() {
    const pos = this.pos;
    if (pos >= this.tl.total && !this.finished) {
      this._finish();
      return;
    }
    const i = window.BJJ.timeline.indexAt(this.tl, pos);
    const seg = this.tl.segments[i];

    if (i !== this._segIndex) {
      const prev = this.tl.segments[this._segIndex] || null;
      this._segIndex = i;
      this._lastSecond = null;
      this._emit('segment', { seg, prev, playing: this.playing });
    }

    const remaining = seg.end - pos;
    const whole = Math.ceil(remaining - 1e-6);
    if (whole !== this._lastSecond) {
      const continuous = this._lastSecond !== null && this._lastSecond - whole === 1;
      this._lastSecond = whole;
      this._emit('second', { seg, remaining: whole, playing: this.playing, continuous });
    }

    this._emit('tick', {
      pos,
      seg,
      remaining,
      progress: (pos - seg.start) / seg.dur,
      sessionElapsed: Math.max(0, pos - this.tl.leadIn),
    });
  }

  _finish() {
    this._base = this.tl.total;
    this.playing = false;
    this.finished = true;
    this._stopLoops();
    this._segIndex = this.tl.segments.length - 1;
    const seg = this.tl.segments[this._segIndex];
    this._emit('tick', { pos: this.tl.total, seg, remaining: 0, progress: 1, sessionElapsed: this.tl.sessionTotal });
    this._emit('state', { playing: false, finished: true });
    this._emit('complete', {});
  }

  _loop() {
    if (!this.playing) return;
    this.update();
    this._raf = requestAnimationFrame(this._loop);
  }

  _startLoops() {
    this._stopLoops();
    this._raf = requestAnimationFrame(this._loop);
    this._interval = setInterval(() => this.playing && this.update(), 250);
  }

  _stopLoops() {
    cancelAnimationFrame(this._raf);
    clearInterval(this._interval);
  }

  destroy() {
    this._stopLoops();
    this.playing = false;
    this._listeners = {};
  }
};
