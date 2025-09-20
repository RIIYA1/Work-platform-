import { Loader } from '@googlemaps/js-api-loader';

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

export interface Location {
  lat: number;
  lng: number;
  address?: string;
}

export class MapsService {
  private static instance: MapsService;
  private loader: Loader | null = null;
  private geocoder: google.maps.Geocoder | null = null;
  private isAvailable: boolean = false;

  static getInstance() {
    if (!MapsService.instance) {
      MapsService.instance = new MapsService();
    }
    return MapsService.instance;
  }

  private constructor() {
    if (GOOGLE_MAPS_API_KEY) {
      this.loader = new Loader({
        apiKey: GOOGLE_MAPS_API_KEY,
        version: 'weekly',
        libraries: ['places', 'geometry']
      });
    }
  }

  async initialize() {
    if (!GOOGLE_MAPS_API_KEY) {
      console.warn('Google Maps API key not provided. Location features will be disabled.');
      return false;
    }

    if (!this.loader) {
      return false;
    }

    try {
      await this.loader.load();
      this.geocoder = new google.maps.Geocoder();
      this.isAvailable = true;
      return true;
    } catch (error) {
      console.warn('Google Maps failed to load. Location features will be disabled.', error);
      this.isAvailable = false;
      return false;
    }
  }

  isGoogleMapsAvailable(): boolean {
    return this.isAvailable;
  }

  async geocodeAddress(address: string): Promise<Location | null> {
    if (!this.isAvailable || !this.geocoder) {
      console.warn('Google Maps not available for geocoding');
      return null;
    }

    return new Promise((resolve) => {
      this.geocoder!.geocode({ address }, (results, status) => {
        if (status === 'OK' && results && results[0]) {
          const location = results[0].geometry.location;
          resolve({
            lat: location.lat(),
            lng: location.lng(),
            address: results[0].formatted_address
          });
        } else {
          resolve(null);
        }
      });
    });
  }

  async reverseGeocode(lat: number, lng: number): Promise<string | null> {
    if (!this.isAvailable || !this.geocoder) {
      console.warn('Google Maps not available for reverse geocoding');
      return null;
    }

    return new Promise((resolve) => {
      this.geocoder!.geocode({ location: { lat, lng } }, (results, status) => {
        if (status === 'OK' && results && results[0]) {
          resolve(results[0].formatted_address);
        } else {
          resolve(null);
        }
      });
    });
  }

  calculateDistance(point1: Location, point2: Location): number {
    if (this.isAvailable && window.google && window.google.maps) {
      const distance = google.maps.geometry.spherical.computeDistanceBetween(
        new google.maps.LatLng(point1.lat, point1.lng),
        new google.maps.LatLng(point2.lat, point2.lng)
      );
      return distance / 1000; // Convert to kilometers
    }

    // Fallback to Haversine formula
    return this.haversineDistance(point1, point2);
  }

  private haversineDistance(point1: Location, point2: Location): number {
    const R = 6371; // Earth's radius in kilometers
    const dLat = this.toRadians(point2.lat - point1.lat);
    const dLng = this.toRadians(point2.lng - point1.lng);
    
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(this.toRadians(point1.lat)) * Math.cos(this.toRadians(point2.lat)) *
              Math.sin(dLng / 2) * Math.sin(dLng / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private toRadians(degrees: number): number {
    return degrees * (Math.PI / 180);
  }

  getCurrentLocation(): Promise<Location | null> {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        console.warn('Geolocation not supported by this browser');
        resolve(null);
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            lat: position.coords.latitude,
            lng: position.coords.longitude
          });
        },
        (error) => {
          console.warn('Error getting current location:', error.message);
          resolve(null);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 300000 // 5 minutes
        }
      );
    });
  }
}

export const mapsService = MapsService.getInstance();