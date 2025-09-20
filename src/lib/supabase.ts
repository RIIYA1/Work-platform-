import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// Check if Supabase configuration is available
const isSupabaseConfigured = supabaseUrl && supabaseAnonKey;

if (!isSupabaseConfigured) {
  console.error('Supabase configuration missing. Please check your environment variables:');
  console.error('- VITE_SUPABASE_URL');
  console.error('- VITE_SUPABASE_ANON_KEY');
}

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co', 
  supabaseAnonKey || 'placeholder-key'
);

// Helper function to check if Supabase is properly configured
export const isSupabaseAvailable = () => isSupabaseConfigured;

// Database types
export interface User {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  address: string;
  created_at: string;
  updated_at: string;
}

export interface Profession {
  id: string;
  name: string;
  is_default: boolean;
  created_by?: string;
  created_at: string;
  usage_count: number;
}

export interface Worker {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  address: string;
  experience: number;
  speciality: string;
  profession_id?: string;
  custom_work_type?: string;
  rating: number;
  total_ratings: number;
  created_at: string;
  updated_at: string;
  professions?: Profession;
  distance_km?: number;
}

export interface Booking {
  id: string;
  user_id: string;
  worker_id: string;
  service_type: string;
  service_date: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  user_address: string;
  notes?: string;
  created_at: string;
  updated_at: string;
  users?: User;
  workers?: Worker;
}

export interface Rating {
  id: string;
  user_id: string;
  worker_id: string;
  booking_id: string;
  rating: number;
  comment?: string;
  created_at: string;
  users?: User;
  bookings?: Booking;
}

export interface BookingHistory {
  id: string;
  booking_id: string;
  user_id: string;
  worker_id: string;
  service_type: string;
  service_date: string;
  status: string;
  rating_given?: number;
  created_at: string;
  users?: User;
  workers?: Worker;
}

// Profession management functions
export const professionService = {
  // Get all professions ordered by usage
  async getAllProfessions(): Promise<Profession[]> {
    if (!isSupabaseConfigured) {
      console.warn('Supabase not configured, returning empty professions list');
      return [];
    }

    try {
      const { data, error } = await supabase
        .from('professions')
        .select('*')
        .order('usage_count', { ascending: false })
        .order('name', { ascending: true });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching professions:', error);
      return [];
    }
  },

  // Get or create a profession
  async getOrCreateProfession(name: string, workerId?: string): Promise<string> {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase not configured');
    }

    const { data, error } = await supabase
      .rpc('get_or_create_profession', {
        profession_name: name.trim(),
        worker_id: workerId || null
      });

    if (error) throw error;
    return data;
  },

  // Search professions by name
  async searchProfessions(query: string): Promise<Profession[]> {
    if (!isSupabaseConfigured) {
      console.warn('Supabase not configured, returning empty search results');
      return [];
    }

    try {
      const { data, error } = await supabase
        .from('professions')
        .select('*')
        .ilike('name', `%${query}%`)
        .order('usage_count', { ascending: false })
        .limit(10);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error searching professions:', error);
      return [];
    }
  }
};

export const SPECIALITIES = [
  'AC Technician',
  'Plumber',
  'Tyre Work',
  'Bike Mechanic',
  'Car Mechanic',
  'Carpenter',
  'Electrician',
  'Painter',
  'Cleaner',
  'Gardener',
  'Driver',
  'Cook',
  'Security Guard',
  'Delivery Person',
  'Handyman',
  'Other'
];