import { TransitService } from './TransitService.js';

const busStops = [
  {
    id: 'oxford-circus',
    name: 'Oxford Circus (Stop OE)',
    location: { lat: 51.5154, lon: -0.1410 },
    routes: ['55', '73', '98'],
    schedule: [
      { route: '55', start: '05:15', end: '00:55', every: 8 },
      { route: '73', start: '05:05', end: '00:45', every: 7, offset: 2 },
      { route: '98', start: '05:30', end: '01:10', every: 10, offset: 4 },
    ],
  },
  {
    id: 'liverpool-street',
    name: 'Liverpool Street Station (Stop F)',
    location: { lat: 51.5178, lon: -0.0824 },
    routes: ['11', '42', '788'],
    schedule: [
      { route: '11', start: '05:20', end: '00:30', every: 9 },
      { route: '42', start: '05:40', end: '23:50', every: 12 },
      { route: '788', start: '06:10', end: '21:40', every: 20 },
    ],
  },
  {
    id: 'canary-wharf',
    name: 'Canary Wharf Station (Stop F)',
    location: { lat: 51.5036, lon: -0.0195 },
    routes: ['135', '277', 'D8'],
    schedule: [
      { route: '135', start: '05:25', end: '00:05', every: 9, offset: 1 },
      { route: '277', start: '05:35', end: '00:15', every: 11 },
      { route: 'D8', start: '05:50', end: '23:50', every: 13, offset: 3 },
    ],
  },
];

function busStatus() {
  const now = new Date();
  const day = now.getDay();
  if (day === 0) {
    return {
      level: 'reduced',
      message: 'Sunday timetable in effect; expect longer wait times.',
    };
  }
  return {
    level: 'ok',
    message: 'Buses running on standard schedules.',
  };
}

export class BusService extends TransitService {
  constructor() {
    super({
      mode: 'bus',
      label: 'TfL Bus Network',
      color: '#DC241F',
      description: 'Representative arrivals for key central London bus stops.',
      stops: busStops,
      statusResolver: busStatus,
    });
  }
}
