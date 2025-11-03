import { TransitService } from './TransitService.js';

const bikeDocks = [
  {
    id: 'waterloo-bridge-dock',
    name: 'Waterloo Bridge',
    location: { lat: 51.5066, lon: -0.1145 },
    routes: ['Santander Cycles'],
    capacity: 34,
    currentBikes: 18,
    restock: { start: '06:00', end: '22:30', every: 45, delta: 6 },
  },
  {
    id: 'covent-garden-dock',
    name: 'Covent Garden',
    location: { lat: 51.5129, lon: -0.1222 },
    routes: ['Santander Cycles'],
    capacity: 27,
    currentBikes: 8,
    restock: { start: '06:15', end: '23:00', every: 60, delta: 8, offset: 15 },
  },
  {
    id: 'canary-wharf-dock',
    name: 'Canary Wharf',
    location: { lat: 51.5055, lon: -0.0181 },
    routes: ['Santander Cycles'],
    capacity: 38,
    currentBikes: 24,
    restock: { start: '05:45', end: '23:15', every: 50, delta: 7, offset: 20 },
  },
];

function bikeShareStatus() {
  const hour = new Date().getHours();
  if (hour >= 18 && hour <= 20) {
    return {
      level: 'busy',
      message: 'Peak demand window; popular docks may empty quickly.',
    };
  }
  return {
    level: 'ok',
    message: 'Bike share docks balanced across central London.',
  };
}

export class BikeShareService extends TransitService {
  constructor() {
    super({
      mode: 'bike-share',
      label: 'Santander Cycles',
      color: '#E2231A',
      description: 'Predictive restocking times and availability for key docks.',
      stops: bikeDocks,
      statusResolver: bikeShareStatus,
    });
  }

  listStops() {
    return this._stops.map((stop) => ({
      id: stop.id,
      name: stop.name,
      routes: stop.routes,
      location: stop.location,
      capacity: stop.capacity,
      availableBikes: stop.currentBikes,
    }));
  }

  buildArrivals(stop, limit) {
    const { restock, currentBikes = 0, capacity = 0 } = stop;
    if (!restock) return [];

    const now = new Date();
    const results = [];
    const every = Number(restock.every || 60);
    const delta = Number(restock.delta || 5);
    const offset = Number(restock.offset || 0);
    const max = Math.min(limit, 5);

    let nextTime = this._timeToday(restock.start || '06:00', now);
    if (offset) {
      nextTime = new Date(nextTime.getTime() + offset * 60000);
    }

    while (nextTime <= now) {
      nextTime = new Date(nextTime.getTime() + every * 60000);
    }

    let predictedStock = currentBikes;

    for (let i = 0; i < max; i += 1) {
      const minutesAway = Math.round((nextTime - now) / 60000);
      predictedStock = Math.min(capacity, Math.max(0, predictedStock + delta));
      results.push({
        route: 'Redistribution Vehicle',
        time: nextTime.toISOString(),
        minutesAway,
        mode: this.mode,
        stopId: stop.id,
        stopName: stop.name,
        predictedStock,
        capacity,
      });
      nextTime = new Date(nextTime.getTime() + every * 60000);
    }

    return results;
  }
}
