-- Mock Seed Data for Metroville (100% Fictional City & Anonymous Pings)

INSERT INTO city_zones (slug, name, center_x, center_y) VALUES
    ('downtown', 'Downtown Core', 480, 300),
    ('harbor', 'Harbor District', 760, 470),
    ('northgate', 'Northgate Tech', 480, 110),
    ('westside', 'Westside Loop', 190, 300),
    ('eastview', 'Eastview Park', 760, 150)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO road_segments (code, name, zone_id, x1, y1, x2, y2, speed_limit_kmh, lanes, current_avg_speed_kmh, traffic_status, report_count) VALUES
    ('MV-01', 'Central Grand Ave', (SELECT id FROM city_zones WHERE slug = 'downtown'), 280, 300, 680, 300, 50, 4, 10.5, 'red', 4),
    ('MV-02', 'Civic Plaza Blvd', (SELECT id FROM city_zones WHERE slug = 'downtown'), 480, 150, 480, 460, 50, 4, 14.0, 'red', 3),
    ('MV-03', 'Northgate Expressway', (SELECT id FROM city_zones WHERE slug = 'northgate'), 240, 150, 720, 150, 70, 4, 56.0, 'green', 2),
    ('MV-04', 'Silicon Creek Way', (SELECT id FROM city_zones WHERE slug = 'northgate'), 280, 70, 680, 70, 60, 2, 48.0, 'green', 2),
    ('MV-05', 'Westside Ring Rd', (SELECT id FROM city_zones WHERE slug = 'westside'), 140, 150, 140, 460, 60, 3, 27.5, 'yellow', 3),
    ('MV-06', 'Oakridge Connector', (SELECT id FROM city_zones WHERE slug = 'westside'), 140, 300, 280, 300, 50, 2, 24.0, 'yellow', 2),
    ('MV-07', 'Harbor Causeway', (SELECT id FROM city_zones WHERE slug = 'harbor'), 480, 460, 820, 460, 60, 4, 13.5, 'red', 3),
    ('MV-08', 'Dockside Promenade', (SELECT id FROM city_zones WHERE slug = 'harbor'), 720, 300, 820, 460, 40, 2, 22.0, 'yellow', 2),
    ('MV-09', 'Eastview Parkway', (SELECT id FROM city_zones WHERE slug = 'eastview'), 720, 150, 820, 300, 60, 3, 52.0, 'green', 2),
    ('MV-10', 'Botanic Tunnel Rd', (SELECT id FROM city_zones WHERE slug = 'eastview'), 680, 300, 820, 300, 50, 2, 43.0, 'green', 1),
    ('MV-11', 'Midtown Cross St', (SELECT id FROM city_zones WHERE slug = 'downtown'), 280, 150, 280, 460, 50, 2, 26.0, 'yellow', 2),
    ('MV-12', 'Southbay Bypass', (SELECT id FROM city_zones WHERE slug = 'harbor'), 140, 460, 480, 460, 70, 4, 61.0, 'green', 2),
    ('MV-13', 'Beacon Hill Link', (SELECT id FROM city_zones WHERE slug = 'northgate'), 280, 70, 280, 150, 50, 2, 41.0, 'green', 1),
    ('MV-14', 'Pier 9 Access Rd', (SELECT id FROM city_zones WHERE slug = 'eastview'), 680, 150, 680, 300, 45, 2, 16.0, 'yellow', 2)
ON CONFLICT (code) DO NOTHING;

INSERT INTO anonymous_traffic_reports (segment_id, anonymous_token_hash, reported_speed_kmh, reported_status, note, created_at)
SELECT id, 'anon_mock_a1b2c3d4', 10, 'red', 'Simulated morning gridlock near intersection', NOW() - INTERVAL '4 minutes'
FROM road_segments WHERE code = 'MV-01';

INSERT INTO anonymous_traffic_reports (segment_id, anonymous_token_hash, reported_speed_kmh, reported_status, note, created_at)
SELECT id, 'anon_mock_e5f6a7b8', 12, 'red', 'Slow queue at signal', NOW() - INTERVAL '2 minutes'
FROM road_segments WHERE code = 'MV-01';

INSERT INTO anonymous_traffic_reports (segment_id, anonymous_token_hash, reported_speed_kmh, reported_status, note, created_at)
SELECT id, 'anon_mock_9c8d7e6f', 26, 'yellow', 'Steady moving traffic', NOW() - INTERVAL '3 minutes'
FROM road_segments WHERE code = 'MV-05';

INSERT INTO anonymous_traffic_reports (segment_id, anonymous_token_hash, reported_speed_kmh, reported_status, note, created_at)
SELECT id, 'anon_mock_11223344', 58, 'green', 'Clear lanes, smooth flow', NOW() - INTERVAL '5 minutes'
FROM road_segments WHERE code = 'MV-03';
