import * as Location from 'expo-location';
import type { GeoPoint } from './api';

/**
 * Best-effort foreground GPS capture for shift clock-in / clock-out.
 * Returns null when permission is denied or no fix can be obtained, so the
 * shift action itself is never blocked by location problems.
 */
export async function captureLocation(): Promise<GeoPoint | null> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    try {
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      return { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
    } catch {
      const last = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000 });
      if (last) return { latitude: last.coords.latitude, longitude: last.coords.longitude };
      return null;
    }
  } catch {
    return null;
  }
}
