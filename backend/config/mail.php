<?php
require_once __DIR__ . '/load_env.php';

return [
    'host'         => getenv('MAIL_HOST') ?: 'smtp.kainafresh.rw',
    'port'         => getenv('MAIL_PORT') ?: 465,
    'username'     => getenv('MAIL_USERNAME') ?: 'info@kainafresh.rw',
    'password'     => getenv('MAIL_PASSWORD') ?: '',
    'encryption'   => getenv('MAIL_ENCRYPTION') ?: 'ssl',
    'from_address' => getenv('MAIL_FROM_ADDRESS') ?: 'info@kainafresh.rw',
    'from_name'    => getenv('MAIL_FROM_NAME') ?: 'KainaFresh',
    'reply_to'     => getenv('MAIL_REPLY_TO') ?: 'info@kainafresh.rw',
];