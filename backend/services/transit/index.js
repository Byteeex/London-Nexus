import { TransitHub } from './TransitHub.js';
import { TransitService } from './TransitService.js';
import { TubeService } from './TubeService.js';
import { BusService } from './BusService.js';
import { BikeShareService } from './BikeShareService.js';

export function createDefaultTransitHub() {
  return new TransitHub([
    new TubeService(),
    new BusService(),
    new BikeShareService(),
  ]);
}

export {
  TransitHub,
  TransitService,
  TubeService,
  BusService,
  BikeShareService,
};
