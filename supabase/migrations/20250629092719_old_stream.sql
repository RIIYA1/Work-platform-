/*
  # Add Professions Table and Related Functions

  1. New Tables
    - `professions`
      - `id` (uuid, primary key)
      - `name` (text, unique)
      - `is_default` (boolean, default false)
      - `created_by` (uuid, foreign key to workers)
      - `created_at` (timestamp)
      - `usage_count` (integer, default 0)

  2. Functions
    - `get_or_create_profession` - RPC function to get or create professions
    - `increment_profession_usage` - Trigger function to update usage count
    - `find_workers_within_radius` - RPC function for location-based search

  3. Security
    - Enable RLS on `professions` table
    - Add policies for reading and creating professions

  4. Data
    - Insert default professions
    - Update existing workers to link with professions
*/

-- Create professions table
CREATE TABLE IF NOT EXISTS professions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  is_default boolean DEFAULT false,
  created_by uuid,
  created_at timestamptz DEFAULT now(),
  usage_count integer DEFAULT 0
);

-- Add indexes for professions
CREATE INDEX IF NOT EXISTS idx_professions_name ON professions (name);
CREATE INDEX IF NOT EXISTS idx_professions_usage_count ON professions (usage_count DESC);

-- Enable RLS
ALTER TABLE professions ENABLE ROW LEVEL SECURITY;

-- Add RLS policies
CREATE POLICY "Anyone can read professions"
  ON professions
  FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Workers can create professions"
  ON professions
  FOR INSERT
  TO public
  WITH CHECK (true);

-- Add foreign key constraint to workers table if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'workers_profession_id_fkey'
  ) THEN
    ALTER TABLE workers ADD CONSTRAINT workers_profession_id_fkey 
    FOREIGN KEY (profession_id) REFERENCES professions(id);
  END IF;
END $$;

-- Add foreign key constraint from professions to workers
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'professions_created_by_fkey'
  ) THEN
    ALTER TABLE professions ADD CONSTRAINT professions_created_by_fkey 
    FOREIGN KEY (created_by) REFERENCES workers(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Insert default professions
INSERT INTO professions (name, is_default, usage_count) VALUES
  ('AC Technician', true, 0),
  ('Plumber', true, 0),
  ('Tyre Work', true, 0),
  ('Bike Mechanic', true, 0),
  ('Car Mechanic', true, 0),
  ('Carpenter', true, 0),
  ('Electrician', true, 0),
  ('Painter', true, 0),
  ('Cleaner', true, 0),
  ('Gardener', true, 0),
  ('Driver', true, 0),
  ('Cook', true, 0),
  ('Security Guard', true, 0),
  ('Delivery Person', true, 0),
  ('Handyman', true, 0),
  ('Other', true, 0)
ON CONFLICT (name) DO NOTHING;

-- Function to get or create profession
CREATE OR REPLACE FUNCTION get_or_create_profession(
  profession_name text,
  worker_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  profession_id uuid;
BEGIN
  -- Try to find existing profession
  SELECT id INTO profession_id
  FROM professions
  WHERE name = profession_name;
  
  -- If not found, create new profession
  IF profession_id IS NULL THEN
    INSERT INTO professions (name, created_by)
    VALUES (profession_name, worker_id)
    RETURNING id INTO profession_id;
  END IF;
  
  RETURN profession_id;
END;
$$;

-- Function to increment profession usage count
CREATE OR REPLACE FUNCTION increment_profession_usage()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Increment usage count for the profession
  IF NEW.profession_id IS NOT NULL THEN
    UPDATE professions 
    SET usage_count = usage_count + 1
    WHERE id = NEW.profession_id;
  END IF;
  
  -- If updating and profession changed, decrement old and increment new
  IF TG_OP = 'UPDATE' AND OLD.profession_id IS DISTINCT FROM NEW.profession_id THEN
    -- Decrement old profession
    IF OLD.profession_id IS NOT NULL THEN
      UPDATE professions 
      SET usage_count = GREATEST(usage_count - 1, 0)
      WHERE id = OLD.profession_id;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger for profession usage tracking
DROP TRIGGER IF EXISTS trigger_increment_profession_usage ON workers;
CREATE TRIGGER trigger_increment_profession_usage
  AFTER INSERT OR UPDATE ON workers
  FOR EACH ROW
  EXECUTE FUNCTION increment_profession_usage();

-- Function for location-based worker search
CREATE OR REPLACE FUNCTION find_workers_within_radius(
  center_lat numeric,
  center_lng numeric,
  radius_km numeric,
  profession_filter uuid DEFAULT NULL,
  search_term text DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  name text,
  email text,
  phone text,
  address text,
  experience integer,
  speciality text,
  profession_id uuid,
  custom_work_type text,
  rating numeric,
  total_ratings integer,
  created_at timestamptz,
  updated_at timestamptz,
  latitude numeric,
  longitude numeric,
  location_verified boolean,
  distance_km numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    w.id,
    w.name,
    w.email,
    w.phone,
    w.address,
    w.experience,
    w.speciality,
    w.profession_id,
    w.custom_work_type,
    w.rating,
    w.total_ratings,
    w.created_at,
    w.updated_at,
    w.latitude,
    w.longitude,
    w.location_verified,
    CASE 
      WHEN w.latitude IS NOT NULL AND w.longitude IS NOT NULL THEN
        (6371 * acos(cos(radians(center_lat)) * cos(radians(w.latitude)) * 
        cos(radians(w.longitude) - radians(center_lng)) + 
        sin(radians(center_lat)) * sin(radians(w.latitude))))
      ELSE NULL
    END as distance_km
  FROM workers w
  WHERE 
    (profession_filter IS NULL OR w.profession_id = profession_filter)
    AND (search_term IS NULL OR w.speciality ILIKE '%' || search_term || '%')
    AND (
      w.latitude IS NULL OR w.longitude IS NULL OR
      (6371 * acos(cos(radians(center_lat)) * cos(radians(w.latitude)) * 
      cos(radians(w.longitude) - radians(center_lng)) + 
      sin(radians(center_lat)) * sin(radians(w.latitude)))) <= radius_km
    )
  ORDER BY 
    CASE 
      WHEN w.latitude IS NOT NULL AND w.longitude IS NOT NULL THEN
        (6371 * acos(cos(radians(center_lat)) * cos(radians(w.latitude)) * 
        cos(radians(w.longitude) - radians(center_lng)) + 
        sin(radians(center_lat)) * sin(radians(w.latitude))))
      ELSE 999999
    END,
    w.rating DESC;
END;
$$;

-- Update existing workers to link with professions based on their speciality
DO $$
DECLARE
  worker_record RECORD;
  profession_id uuid;
BEGIN
  FOR worker_record IN 
    SELECT id, speciality FROM workers WHERE profession_id IS NULL
  LOOP
    -- Get or create profession for this worker's speciality
    SELECT get_or_create_profession(worker_record.speciality, worker_record.id) INTO profession_id;
    
    -- Update worker with profession_id
    UPDATE workers 
    SET profession_id = profession_id 
    WHERE id = worker_record.id;
  END LOOP;
END $$;