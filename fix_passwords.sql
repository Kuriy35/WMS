UPDATE app_user SET password_hash = '$2a$12$2WeB5jUZZ.UrJEEnUkSzD.A3RVFzmji6qqNdWffx/4q.QmWpbirl.';
SELECT id, username, length(password_hash), password_hash FROM app_user;
