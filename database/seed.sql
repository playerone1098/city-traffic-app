-- 100% Mock & Placeholder Seed Data (No Real City, Street, or User Data)

INSERT INTO city_zones (slug, name, center_x, center_y) VALUES
    ('zone_alpha', 'Zone Alpha (Mock)', 480, 300),
    ('zone_beta', 'Zone Beta (Mock)', 760, 470),
    ('zone_gamma', 'Zone Gamma (Mock)', 480, 110),
    ('zone_delta', 'Zone Delta (Mock)', 190, 300),
    ('zone_epsilon', 'Zone Epsilon (Mock)', 760, 150)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO road_segments (code, name, zone_id, x1, y1, x2, y2, speed_limit_kmh, lanes, current_avg_speed_kmh, traffic_status, report_count) VALUES
    ('SIM-01', 'Placeholder Corridor A1', (SELECT id FROM city_zones WHERE slug = 'zone_alpha'), 280, 300, 680, 300, 50, 4, 10.5, 'red', 4),
    ('SIM-02', 'Placeholder Corridor A2', (SELECT id FROM city_zones WHERE slug = 'zone_alpha'), 480, 150, 480, 460, 50, 4, 14.0, 'red', 3),
    ('SIM-03', 'Placeholder Artery B1', (SELECT id FROM city_zones WHERE slug = 'zone_gamma'), 240, 150, 720, 150, 70, 4, 56.0, 'green', 2),
    ('SIM-04', 'Placeholder Artery B2', (SELECT id FROM city_zones WHERE slug = 'zone_gamma'), 280, 70, 680, 70, 60, 2, 48.0, 'green', 2),
    ('SIM-05', 'Placeholder Loop C1', (SELECT id FROM city_zones WHERE slug = 'zone_delta'), 140, 150, 140, 460, 60, 3, 27.5, 'yellow', 3),
    ('SIM-06', 'Placeholder Link C2', (SELECT id FROM city_zones WHERE slug = 'zone_delta'), 140, 300, 280, 300, 50, 2, 24.0, 'yellow', 2),
    ('SIM-07', 'Placeholder Causeway D1', (SELECT id FROM city_zones WHERE slug = 'zone_beta'), 480, 460, 820, 460, 60, 4, 13.5, 'red', 3),
    ('SIM-08', 'Placeholder Connector D2', (SELECT id FROM city_zones WHERE slug = 'zone_beta'), 720, 300, 820, 460, 40, 2, 22.0, 'yellow', 2),
    ('SIM-09', 'Placeholder Bypass E1', (SELECT id FROM city_zones WHERE slug = 'zone_epsilon'), 720, 150, 820, 300, 60, 3, 52.0, 'green', 2),
    ('SIM-10', 'Placeholder Tunnel E2', (SELECT id FROM city_zones WHERE slug = 'zone_epsilon'), 680, 300, 820, 300, 50, 2, 43.0, 'green', 1),
    ('SIM-11', 'Placeholder Cross A3', (SELECT id FROM city_zones WHERE slug = 'zone_alpha'), 280, 150, 280, 460, 50, 2, 26.0, 'yellow', 2),
    ('SIM-12', 'Placeholder Bypass D3', (SELECT id FROM city_zones WHERE slug = 'zone_beta'), 140, 460, 480, 460, 70, 4, 61.0, 'green', 2),
    ('SIM-13', 'Placeholder Link B3', (SELECT id FROM city_zones WHERE slug = 'zone_gamma'), 280, 70, 280, 150, 50, 2, 41.0, 'green', 1),
    ('SIM-14', 'Placeholder Access E3', (SELECT id FROM city_zones WHERE slug = 'zone_epsilon'), 680, 150, 680, 300, 45, 2, 16.0, 'yellow', 2)
ON CONFLICT (code) DO NOTHING;

INSERT INTO anonymous_traffic_reports (segment_id, anonymous_token_hash, reported_speed_kmh, reported_status, note, created_at)
SELECT id, 'anon_mock_a1b2c3d4', 10, 'red', '[Mock] Placeholder morning gridlock', NOW() - INTERVAL '4 minutes'
FROM road_segments WHERE code = 'SIM-01';

INSERT INTO anonymous_traffic_reports (segment_id, anonymous_token_hash, reported_speed_kmh, reported_status, note, created_at)
SELECT id, 'anon_mock_e5f6a7b8', 12, 'red', '[Mock] Placeholder signal queue', NOW() - INTERVAL '2 minutes'
FROM road_segments WHERE code = 'SIM-01';

INSERT INTO anonymous_traffic_reports (segment_id, anonymous_token_hash, reported_speed_kmh, reported_status, note, created_at)
SELECT id, 'anon_mock_9c8d7e6f', 26, 'yellow', '[Mock] Placeholder steady flow', NOW() - INTERVAL '3 minutes'
FROM road_segments WHERE code = 'SIM-05';

INSERT INTO anonymous_traffic_reports (segment_id, anonymous_token_hash, reported_speed_kmh, reported_status, note, created_at)
SELECT id, 'anon_mock_11223344', 58, 'green', '[Mock] Placeholder clear lanes', NOW() - INTERVAL '5 minutes'
FROM road_segments WHERE code = 'SIM-03';
