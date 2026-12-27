/* Bounded presentation of observed request arrivals. Never creates traffic. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.KisewayTrafficMotion = api;
})(globalThis, function () {
  class TrafficMotion {
    constructor({ random = Math.random, linger = 6500 } = {}) {
      this.random = random; this.linger = linger;
      this.pending = []; this.active = []; this.nextStart = 0;
    }
    enqueue(items, now) {
      const known = new Set([...this.pending, ...this.active].map(item => item.id));
      for (const item of items) {
        if (!item.id || known.has(item.id)) continue;
        known.add(item.id); this.pending.push({ ...item, observed: now });
      }
      // Sample across paths, so one busy client does not hide every other source.
      // Only presentation is sampled; the log model retains every request.
      if (this.pending.length > 48) {
        const lanes = new Map();
        for (const item of this.pending) {
          const lane = item.lane || item.id;
          if (!lanes.has(lane)) lanes.set(lane, []);
          lanes.get(lane).push(item);
        }
        const groups = [...lanes.values()];
        for (let i = groups.length - 1; i > 0; i--) {
          const j = Math.floor(this.random() * (i + 1));
          [groups[i], groups[j]] = [groups[j], groups[i]];
        }
        this.pending = [];
        for (let round = 0; this.pending.length < 48; round++) {
          for (const group of groups) {
            if (group[round]) this.pending.push(group[round]);
            if (this.pending.length === 48) break;
          }
        }
      }
    }
    tick(now) {
      this.active = this.active.filter(item => now - item.start < this.linger);
      this.pending = this.pending.filter(item => now - item.observed < 15_000);
      const moving = this.active.filter(item => now - item.start < 3400);
      const lanes = new Map();
      for (const item of moving) { const lane = item.lane || item.id; lanes.set(lane, (lanes.get(lane) || 0) + 1); }
      if (this.pending.length && now >= this.nextStart && moving.length < 8 && this.active.length < 12) {
        let index = this.pending.findIndex(item => !lanes.has(item.lane || item.id));
        if (index < 0) index = this.pending.findIndex(item => (lanes.get(item.lane || item.id) || 0) < 2);
        if (index < 0) return this.active;
        this.active.push({ ...this.pending.splice(index, 1)[0], start: now });
        this.nextStart = now + 350 + this.random() * 800;
      }
      return this.active;
    }
    clear() { this.pending = []; this.active = []; this.nextStart = 0; }
    get busy() { return this.active.length > 0 || this.pending.length > 0; }
  }
  return { TrafficMotion };
});
