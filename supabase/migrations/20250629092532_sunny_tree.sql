/*
  # Sample Data for WorkerConnect Platform

  1. Sample Workers
    - Create sample workers with different professions
    - Add location coordinates for testing location-based search
    - Include various experience levels and ratings

  2. Sample Users
    - Create sample customer accounts for testing

  Note: This is optional sample data for development/testing
*/

-- Insert sample users (customers)
INSERT INTO users (name, email, phone, address, password_hash) VALUES
  ('John Smith', 'john@example.com', '+1234567890', '123 Main St, New York, NY 10001', '$2a$10$example.hash.for.password123'),
  ('Sarah Johnson', 'sarah@example.com', '+1234567891', '456 Oak Ave, Los Angeles, CA 90210', '$2a$10$example.hash.for.password123'),
  ('Mike Wilson', NULL, '+1234567892', '789 Pine Rd, Chicago, IL 60601', '$2a$10$example.hash.for.password123')
ON CONFLICT (email) DO NOTHING;

-- Insert sample workers with coordinates (New York area)
DO $$
DECLARE
  ac_tech_id uuid;
  plumber_id uuid;
  mechanic_id uuid;
  electrician_id uuid;
  carpenter_id uuid;
BEGIN
  -- Get profession IDs
  SELECT id INTO ac_tech_id FROM professions WHERE name = 'AC Technician';
  SELECT id INTO plumber_id FROM professions WHERE name = 'Plumber';
  SELECT id INTO mechanic_id FROM professions WHERE name = 'Auto Mechanic';
  SELECT id INTO electrician_id FROM professions WHERE name = 'Electrician';
  SELECT id INTO carpenter_id FROM professions WHERE name = 'Carpenter';

  -- Insert sample workers
  INSERT INTO workers (name, email, phone, address, experience, speciality, profession_id, rating, total_ratings, password_hash, latitude, longitude, location_verified) VALUES
    ('David Rodriguez', 'david@example.com', '+1555001001', '100 Broadway, New York, NY 10005', 8, 'AC Technician', ac_tech_id, 4.8, 25, '$2a$10$example.hash.for.password123', 40.7128, -74.0060, true),
    ('Maria Garcia', 'maria@example.com', '+1555001002', '200 5th Ave, New York, NY 10010', 12, 'Plumber', plumber_id, 4.9, 40, '$2a$10$example.hash.for.password123', 40.7505, -73.9934, true),
    ('James Chen', 'james@example.com', '+1555001003', '300 Park Ave, New York, NY 10022', 6, 'Auto Mechanic', mechanic_id, 4.6, 18, '$2a$10$example.hash.for.password123', 40.7614, -73.9776, true),
    ('Lisa Thompson', 'lisa@example.com', '+1555001004', '400 Lexington Ave, New York, NY 10017', 15, 'Electrician', electrician_id, 4.9, 55, '$2a$10$example.hash.for.password123', 40.7549, -73.9756, true),
    ('Robert Kim', 'robert@example.com', '+1555001005', '500 Madison Ave, New York, NY 10022', 10, 'Carpenter', carpenter_id, 4.7, 32, '$2a$10$example.hash.for.password123', 40.7590, -73.9732, true),
    ('Anna Petrov', NULL, '+1555001006', '600 3rd Ave, New York, NY 10016', 5, 'AC Technician', ac_tech_id, 4.5, 12, '$2a$10$example.hash.for.password123', 40.7489, -73.9680, true),
    ('Carlos Martinez', 'carlos@example.com', NULL, '700 2nd Ave, New York, NY 10016', 7, 'Plumber', plumber_id, 4.6, 22, '$2a$10$example.hash.for.password123', 40.7456, -73.9712, true)
  ON CONFLICT (email) DO NOTHING;

  -- Update profession usage counts
  UPDATE professions SET usage_count = (
    SELECT COUNT(*) FROM workers WHERE profession_id = professions.id
  );
END $$;