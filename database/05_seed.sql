-- =============================================================================
-- 05_seed.sql  -  Warehouse Management System  |  Essential Admin Data
-- Ukrainian business context. Runs AFTER 01-04 on a fresh database.
-- Includes basic roles and initial administrators.
-- All other demo data is initialized via the system's management interface.
-- =============================================================================

-- Disable audit trigger noise during seeding
SET app.current_user_id = '1';
SET app.current_ip = '127.0.0.1';

-- =============================================================================
-- ROLES  (Standard Operational Roles)
-- =============================================================================
INSERT INTO role (name, description) VALUES
    ('admin',       'Повний доступ до системи'),
    ('accountant',  'Управління документами та звітами'),
    ('storekeeper', 'Управління операціями складу');

-- =============================================================================
-- ESSENTIAL SYSTEM USERS
-- =============================================================================
INSERT INTO app_user (username, password, full_name, email, role_id, is_system) VALUES
    ('admin',
     'admin123',
     'Іван Адміністратор',
     'admin@wms.com',
     (SELECT id FROM role WHERE name = 'admin'),
     TRUE),

    ('accountant',
     'acc123',
     'Марія Бухгалтер',
     'accountant@wms.com',
     (SELECT id FROM role WHERE name = 'accountant'),
     FALSE),

    ('storekeeper',
     'store123',
     'Петро Комірник',
     'store@wms.com',
     (SELECT id FROM role WHERE name = 'storekeeper'),
     FALSE);
