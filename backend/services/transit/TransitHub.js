import { TransitService } from './TransitService.js';

export class TransitHub {
  constructor(services = []) {
    this._services = new Map();
    services.forEach((service) => this.registerService(service));
  }

  registerService(service) {
    if (!(service instanceof TransitService)) {
      throw new Error('TransitHub expects instances of TransitService');
    }
    this._services.set(service.mode, service);
    return this;
  }

  listModes() {
    return Array.from(this._services.values()).map((service) => service.getMetadata());
  }

  getService(mode) {
    return this._services.get(mode) || null;
  }

  listStops(mode) {
    return this._getOrThrow(mode).listStops();
  }

  getArrivals(mode, stopId, limit = 3) {
    return this._getOrThrow(mode).getArrivals(stopId, limit);
  }

  getStatus(mode) {
    return this._getOrThrow(mode).getStatus();
  }

  listStatuses() {
    return Array.from(this._services.entries()).map(([mode, service]) => ({
      mode,
      status: service.getStatus(),
    }));
  }

  searchStops(query) {
    const safeQuery = String(query || '').trim().toLowerCase();
    if (!safeQuery) return [];
    const matches = [];
    for (const [mode, service] of this._services.entries()) {
      for (const stop of service.listStops()) {
        const haystack = [stop.name, ...(stop.routes || [])].join(' ').toLowerCase();
        if (haystack.includes(safeQuery)) {
          matches.push({ mode, ...stop });
        }
      }
    }
    return matches;
  }

  _getOrThrow(mode) {
    const service = this.getService(mode);
    if (!service) {
      const err = new Error(`Transit mode ${mode} not registered`);
      err.code = 'MODE_NOT_FOUND';
      throw err;
    }
    return service;
  }
}
