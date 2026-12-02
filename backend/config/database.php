<?php

return [
    'host' => getenv('DB_HOST') ?:'sdb-57.hosting.stackcp.net',
    'port' => getenv('DB_PORT') ?: 3306,
    'dbname' => getenv('DB_NAME') ?: 'kainafresh-35303135d080',
    'username' => getenv('DB_USER') ?: 'kainafresh_user',
    'password'=> getenv('DB_PASSWORD') ?: 'Myhandle12',
];