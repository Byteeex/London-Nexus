export class TransitService {
  constructor({ mode, label, color = '#666666', description = '', stops = [], statusResolver = null } = {}) {
    if (!mode) throw new Error('TransitService requires a mode identifier');
    this.mode = mode;
    this.label = label || mode;
    this.color = color;
    this.description = description;
    this._stops = stops;
    this.statusResolver = statusResolver;
  }

  getMetadata() {
    return {
      mode: this.mode,
      label: this.label,
      color: this.color,
      description: this.description,
      stops: this.listStops().length,
    };
  }

  listStops() {
    return this._stops.map(({ id, name, location = null, routes = [] }) => ({
      id,
      name,
      routes,
      location,
    }));
  }

  getStopById(stopId) {
    return this._stops.find((s) => s.id === stopId) || null;
  }

  getStatus() {
    if (typeof this.statusResolver === 'function') {
      return this.statusResolver();
    }
    return { level: 'ok', message: `${this.label} running normally` };
  }

  getArrivals(stopId, limit = 3) {
    const stop = this.getStopById(stopId);
    if (!stop) {
      const err = new Error(`Stop ${stopId} not found for mode ${this.mode}`);
      err.code = 'STOP_NOT_FOUND';
      throw err;
    }
    return this.buildArrivals(stop, limit);
  }

  buildArrivals(stop, limit) {
    if (!Array.isArray(stop.schedule) || !stop.schedule.length) {
      return [];
    }
    const now = new Date();
    const results = [];
    const maxIterations = limit * 4;
    let iterations = 0;

    while (results.length < limit && iterations < maxIterations) {
      for (const rule of stop.schedule) {
        const next = this._nextArrivalFromRule(rule, now, results.at(-1)?.time);
        if (!next) continue;
        if (!results.some((entry) => entry.time === next.time && entry.route === next.route)) {
          results.push({ ...next, mode: this.mode, stopId: stop.id, stopName: stop.name });
        }
        if (results.length >= limit) break;
      }
      iterations += 1;
    }
    return results
      .sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime())
      .slice(0, limit);
  }

  _nextArrivalFromRule(rule, now, afterTime) {
    const { route = this.label, start = '05:00', end = '23:30', every = 10, offset = 0 } = rule;
    const base = new Date(now);
    base.setSeconds(0, 0);

    const startDate = this._timeToday(start, base);
    let endDate = this._timeToday(end, base);
    if (endDate <= startDate) {
      endDate.setDate(endDate.getDate() + 1);
    }

    let candidate = new Date(startDate);
    if (offset) {
      candidate = new Date(candidate.getTime() + offset * 60000);
    }

    while (candidate <= now) {
      candidate = new Date(candidate.getTime() + every * 60000);
      if (candidate > endDate) {
        candidate = new Date(candidate.getTime() - every * 60000);
        candidate.setDate(candidate.getDate() + 1);
        break;
      }
    }

    if (afterTime) {
      const afterDate = new Date(afterTime);
      while (candidate <= afterDate) {
        candidate = new Date(candidate.getTime() + every * 60000);
      }
    }

    if (candidate > endDate) {
      candidate.setDate(candidate.getDate() + 1);
    }

    const minutesAway = Math.round((candidate.getTime() - now.getTime()) / 60000);
    return {
      route,
      time: candidate.toISOString(),
      minutesAway,
    };
  }

  _timeToday(timeStr, baseDate) {
    const [hours = '0', minutes = '0'] = String(timeStr).split(':');
    const d = new Date(baseDate);
    d.setHours(Number(hours), Number(minutes), 0, 0);
    return d;
  }
}
