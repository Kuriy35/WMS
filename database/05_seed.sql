SET app.current_user_id = '1';
SET app.current_ip = '127.0.0.1';

INSERT INTO role (name, description) VALUES
    ('admin',       'Повний доступ до системи'),
    ('accountant',  'Управління документами та звітами'),
    ('storekeeper', 'Управління операціями складу');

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
