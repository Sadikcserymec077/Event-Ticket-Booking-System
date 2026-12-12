-- Create isolated test database alongside the default dev database
SELECT 'CREATE DATABASE event_booking_test'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'event_booking_test')\gexec
