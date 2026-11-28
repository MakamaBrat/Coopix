"use strict";
/* Проигрыватель таймлайна: планирование нот по часам AudioContext с упреждением, скорость, повтор, метроном, отсчёт, свинг */
(function (GT) {
  const A = GT.audio;
  const EPS = 1e-6;

  class Engine {
    constructor() {
      this.tl = null;
      this.bpm = 100;
      this.speed = 1;
      this.beat = 0;
      this.playing = false;
      this.loop = null;
      this.metro = false;
      this.countIn = false;
      this.swing = false;
      this.tun = GT.th.TUNINGS.standard.n.slice();
      this.capo = 0;
      this.timer = 0;
      this.anchors = [];
      this.idx = 0;
      this.mNext = 0;
      this.endAt = null;
    }
    load(tl, o) {
      this.halt();
      this.tl = tl;
      this.bpm = o.bpm || 100;
      this.swing = !!o.swing;
      this.beat = 0;
      this.loop = null;
    }
    /* свинг: восьмая на «и» сдвигается к 2/3 доли */
    w(b) {
      if (!this.swing) return b;
      const i = Math.floor(b), f = b - i;
      return i + (f < 0.5 ? (f * 4) / 3 : 2 / 3 + ((f - 0.5) * 2) / 3);
    }
    uw(t) {
      if (!this.swing) return t;
      const i = Math.floor(t), f = t - i;
      return i + (f < 2 / 3 ? f * 0.75 : 0.5 + (f - 2 / 3) * 1.5);
    }
    bps() {
      return (this.bpm * this.speed) / 60;
    }
    /* секунды от начала песни при скорости 100% */
    secs(b) {
      return (this.w(b) * 60) / this.bpm;
    }
    beatAtSecs(s) {
      return this.uw((s * this.bpm) / 60);
    }
    now() {
      if (!this.playing || !A.ctx) return this.beat;
      const ct = A.ctx.currentTime;
      while (this.anchors.length > 1 && this.anchors[1].t0 <= ct) this.anchors.shift();
      const a = this.anchors[0];
      if (!a) return this.beat;
      if (ct < a.t0) return a.b0;
      return Math.min(this.tl.total, this.uw(a.w0 + (ct - a.t0) * this.bps()));
    }
    find(b) {
      const ev = this.tl.events;
      let lo = 0, hi = ev.length;
      while (lo < hi) {
        const m = (lo + hi) >> 1;
        if (ev[m].beat < b - EPS) lo = m + 1;
        else hi = m;
      }
      return lo;
    }
    /* индекс события, звучащего в долю b (последнее с beat ≤ b) */
    at(b) {
      const ev = this.tl ? this.tl.events : [];
      let lo = 0, hi = ev.length - 1, r = -1;
      while (lo <= hi) {
        const m = (lo + hi) >> 1;
        if (ev[m].beat <= b + EPS) {
          r = m;
          lo = m + 1;
        } else hi = m - 1;
      }
      return r;
    }
    play(noCount) {
      const ctx = A.init();
      if (!ctx || !this.tl || !(this.tl.total > 0)) return false;
      if (this.beat >= this.tl.total - EPS) this.beat = 0;
      if (this.loop && (this.beat < this.loop[0] - EPS || this.beat >= this.loop[1] - EPS)) this.beat = this.loop[0];
      const ci = this.countIn && !noCount ? this.tl.barBeats : 0;
      const t0 = ctx.currentTime + 0.07 + ci / this.bps();
      for (let k = 0; k < Math.ceil(ci - EPS); k++) A.click(t0 - (ci - k) / this.bps(), k === 0);
      this.anchors = [{ t0, w0: this.w(this.beat), b0: this.beat }];
      this.idx = this.find(this.beat);
      this.mNext = Math.ceil(this.beat - EPS);
      this.endAt = null;
      this.playing = true;
      this.schedule();
      clearInterval(this.timer);
      this.timer = setInterval(() => this.schedule(), 25);
      GT.emit("engine", "play");
      return true;
    }
    schedule() {
      if (!this.playing) return;
      const ctx = A.ctx, horizon = ctx.currentTime + 0.16, ev = this.tl.events;
      for (let guard = 0; guard < 4000; guard++) {
        const a = this.anchors[this.anchors.length - 1];
        const T = (b) => a.t0 + (this.w(b) - a.w0) / this.bps();
        const end = this.loop ? this.loop[1] : this.tl.total;
        const e = ev[this.idx];
        const nb = e && e.beat < end - EPS ? e.beat : end;
        if (this.metro) {
          while (this.mNext < nb - EPS && T(this.mNext) < horizon) {
            const bar = this.mNext / this.tl.barBeats;
            if (this.mNext >= a.b0 - EPS) A.click(T(this.mNext), Math.abs(bar - Math.round(bar)) < EPS);
            this.mNext++;
          }
        }
        if (T(nb) >= horizon) break;
        if (e && e.beat < end - EPS) {
          this.fire(e, T(e.beat));
          this.idx++;
          continue;
        }
        if (this.loop) {
          this.anchors.push({ t0: T(end), w0: this.w(this.loop[0]), b0: this.loop[0] });
          this.idx = this.find(this.loop[0]);
          this.mNext = Math.ceil(this.loop[0] - EPS);
          continue;
        }
        if (this.endAt == null) this.endAt = T(end);
        break;
      }
      if (this.endAt != null && ctx.currentTime >= this.endAt + 0.05) {
        this.halt();
        this.beat = this.tl.total;
        GT.emit("engine", "end");
      }
    }
    fire(e, t) {
      let notes = e.notes;
      if (e.dir > 0) notes = notes.slice().sort((x, y) => y.s - x.s);
      else if (e.dir < 0) notes = notes.slice().sort((x, y) => x.s - y.s);
      const vel = e.vel || 0.85;
      notes.forEach((n, i) => {
        const tt = t + (e.dir ? i * 0.011 : 0);
        if (n.f < 0) A.dead(tt, vel, n.s);
        else A.pluck(this.tun[6 - n.s] + n.f + this.capo, tt, vel, n.s);
      });
    }
    /* послушать одно событие (нажатие на ноту) */
    preview(e) {
      if (!A.init() || !e) return;
      this.fire(e, A.ctx.currentTime + 0.01);
    }
    halt() {
      clearInterval(this.timer);
      if (this.playing) A.stopAll();
      this.playing = false;
      this.anchors = [];
    }
    pause() {
      if (!this.playing) return;
      this.beat = this.now();
      this.halt();
      GT.emit("engine", "pause");
    }
    toggle() {
      if (this.playing) this.pause();
      else this.play();
    }
    seek(b) {
      if (!this.tl) return;
      const was = this.playing;
      if (was) this.halt();
      this.beat = GT.clamp(b, 0, this.tl.total);
      if (was) this.play(true);
    }
    restart() {
      if (!this.playing) return;
      const b = this.now();
      this.halt();
      this.beat = b;
      this.play(true);
    }
    setSpeed(s) {
      if (this.playing) {
        const b = this.now();
        this.halt();
        this.beat = b;
        this.speed = s;
        this.play(true);
      } else this.speed = s;
    }
    setLoop(r) {
      this.loop = r && r[1] > r[0] + EPS ? r : null;
      this.restart();
    }
    setMetro(on) {
      this.metro = !!on;
      this.mNext = Math.ceil(this.now() + 0.02);
    }
  }

  GT.engine = new Engine();
})(window.GT);
