import { TransitService } from './TransitService.js';

const tubeStops = [
  {
    id: 'victoria-station',
    name: 'Victoria Station',
    location: { lat: 51.4965, lon: -0.1447 },
    routes: ['Victoria', 'District', 'Circle'],
    schedule: [
      { route: 'Victoria Line', start: '05:05', end: '00:45', every: 4 },
      { route: 'District Line', start: '05:15', end: '00:20', every: 7, offset: 2 },
      { route: 'Circle Line', start: '05:30', end: '23:55', every: 8, offset: 4 },
    ],
  },
  {
    id: 'london-bridge',
    name: 'London Bridge',
    location: { lat: 51.5055, lon: -0.0865 },
    routes: ['Northern', 'Jubilee'],
    schedule: [
      { route: 'Northern Line', start: '05:20', end: '00:30', every: 5 },
      { route: 'Jubilee Line', start: '05:30', end: '00:50', every: 6, offset: 1 },
    ],
  },
  {
    id: 'paddington',
    name: 'Paddington',
    location: { lat: 51.5150, lon: -0.1754 },
    routes: ['Elizabeth', 'Circle', 'Bakerloo'],
    schedule: [
      { route: 'Elizabeth Line', start: '05:20', end: '00:30', every: 6 },
      { route: 'Circle Line', start: '05:45', end: '00:05', every: 9, offset: 3 },
      { route: 'Bakerloo Line', start: '05:10', end: '00:25', every: 7 },
    ],
  },
];

function undergroundStatus() {
  const hour = new Date().getHours();
  if (hour >= 1 && hour < 5) {
    return {
      level: 'reduced',
      message: 'Night Tube service operating on limited lines',
    };
  }
  return {
    level: 'ok',
    message: 'Underground lines running normally',
  };
}

export class TubeService extends TransitService {
  constructor() {
    super({
      mode: 'tube',
      label: 'London Underground',
      color: '#0039A6',
      description: 'Simulated arrival data for selected Underground stations.',
      stops: tubeStops,
      statusResolver: undergroundStatus,
    });
  }
}
