-- PostgreSQL + PostGIS spatial extensions and indexes (Slide 11 & Slide 12)
-- Executed automatically by Docker PostgreSQL initdb on container startup
CREATE EXTENSION IF NOT EXISTS postgis;

-- PostGIS spatial helper view/index applied after Hibernate creates restaurants table
-- (In production, managed with Flyway migrations)
-- CREATE INDEX IF NOT EXISTS idx_restaurants_location_gist
--   ON restaurants USING GIST (ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)::geography);
