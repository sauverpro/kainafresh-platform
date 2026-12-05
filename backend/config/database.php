<?php
require_once __DIR__ . '/load_env.php';

return [
    'host' => getenv('DB_HOST') ?: '127.0.0.1',
    'port' => (int) (getenv('DB_PORT') ?: 3306),
    'dbname' => getenv('DB_NAME') ?: (getenv('DB_DATABASE') ?: 'kainafresh'),
    'username' => getenv('DB_USER') ?: (getenv('DB_USERNAME') ?: 'root'),
    'password' => getenv('DB_PASSWORD') ?: '',
];
