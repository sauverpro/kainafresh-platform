<?php
require_once __DIR__ . '/load_env.php';

return [
    'host' => getenv('DB_HOST') ?:'sdb-57.hosting.stackcp.net',
    'port' => getenv('DB_PORT') ?: 3306,
    'dbname' => getenv('DB_NAME') ?: 'kainafresh-35303135d080',
    'username' => getenv('DB_USER') ?: 'kainafresh_user',
    'password'=> getenv('DB_PASSWORD') ?: 'Myhandle12',
];
// return [
//     'host' => getenv('DB_HOST') ?:'127.0.0.1',
//     'port' => getenv('DB_PORT') ?: 3306,
//     'dbname' => getenv('DB_NAME') ?: 'kainafresh',
//     'username' => getenv('DB_USER') ?: 'root',
//     'password'=> getenv('DB_PASSWORD') ?: '',
// ];