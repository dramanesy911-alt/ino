import { z } from 'zod';
import { isInServiceZone } from './distance';

export const zPoint = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const zRoute = z.object({ pickup: zPoint, dropoff: zPoint });

export const zNewRide = zRoute.extend({
  direction: z.enum(['SEND', 'RECEIVE']),
  pickupAddress: z.string().trim().min(3).max(200),
  dropoffAddress: z.string().trim().min(3).max(200),
  contactPhone: z.string().max(30),
  parcelType: z.string().trim().min(1).max(100),
});

export function isRouteInZone(route: z.infer<typeof zRoute>): boolean {
  return isInServiceZone(route.pickup) && isInServiceZone(route.dropoff);
}
