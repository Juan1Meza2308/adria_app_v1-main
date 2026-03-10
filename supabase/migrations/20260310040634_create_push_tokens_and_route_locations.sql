/*
  # GPS Tracking & Push Notifications

  ## New Tables

  ### push_tokens
  Stores device push notification tokens per user.
  - `id` (uuid, primary key)
  - `user_id` (uuid) - references auth.users
  - `token` (text) - Expo push token
  - `platform` (text) - 'ios', 'android', or 'web'
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)
  - Unique constraint on (user_id, token) for upsert support

  ### route_locations
  Time-series GPS breadcrumb trail for active routes.
  - `id` (uuid, primary key)
  - `route_id` (text) - route identifier
  - `driver_id` (text) - driver identifier
  - `lat` / `lng` (float8) - WGS84 coordinates
  - `accuracy` (float8, nullable) - meters
  - `speed` (float8, nullable) - m/s
  - `heading` (float8, nullable) - degrees
  - `recorded_at` (timestamptz, default now())

  ## Security
  - RLS enabled on both tables
  - push_tokens: users can only manage their own tokens
  - route_locations: drivers can insert; can read own records
*/

CREATE TABLE IF NOT EXISTS push_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token text NOT NULL,
  platform text NOT NULL DEFAULT 'unknown',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE (user_id, token)
);

ALTER TABLE push_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert own push tokens"
  ON push_tokens FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own push tokens"
  ON push_tokens FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can select own push tokens"
  ON push_tokens FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own push tokens"
  ON push_tokens FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS route_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id text NOT NULL,
  driver_id text NOT NULL,
  lat float8 NOT NULL,
  lng float8 NOT NULL,
  accuracy float8,
  speed float8,
  heading float8,
  recorded_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_route_locations_route_id ON route_locations (route_id);
CREATE INDEX IF NOT EXISTS idx_route_locations_driver_id ON route_locations (driver_id);
CREATE INDEX IF NOT EXISTS idx_route_locations_recorded_at ON route_locations (recorded_at DESC);

ALTER TABLE route_locations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Drivers can insert own location updates"
  ON route_locations FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid()::text = driver_id);

CREATE POLICY "Drivers can select own location history"
  ON route_locations FOR SELECT
  TO authenticated
  USING (auth.uid()::text = driver_id);
