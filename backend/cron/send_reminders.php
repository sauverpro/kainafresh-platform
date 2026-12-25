<?php
// Sends the reminders that are due. Run once a day from cron:
// 0 5 * * * php /path/to/backend/cron/send_reminders.php

if (isset($_SERVER['REQUEST_METHOD'])) {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/../config/load_env.php';
require_once __DIR__ . '/../core/Database.php';
require_once __DIR__ . '/../core/PhoneNumber.php';
require_once __DIR__ . '/../services/ReminderService.php';

try {
    $result = (new ReminderService(Database::getInstance()->getConnection()))->run('cron');
    echo date('Y-m-d H:i') . " emails: {$result['emails_sent']}, "
        . "texts: {$result['texts_sent']}, failed: {$result['failures']}\n";
    exit($result['failures'] > 0 ? 1 : 0);
} catch (Throwable $e) {
    fwrite(STDERR, 'Reminders failed: ' . $e->getMessage() . "\n");
    exit(1);
}
