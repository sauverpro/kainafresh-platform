<?php
// services/ReminderService.php

require_once __DIR__ . '/MailTemplates.php';
require_once __DIR__ . '/SmsSender.php';

/** Finds dates that are coming up and reminds the people chosen by the admin. */
class ReminderService
{
    public const GROUPS = ['hr' => 'HR', 'farm' => 'Farm', 'inventory' => 'Inventory'];
    private const TIME_ZONE = 'Africa/Kigali';
    private const TEXT_LENGTH = 450;

    /**
     * Every reminder: its group, name, page, and a query for records that are
     * still open, as `id`, `due_date` and `detail`.
     */
    private const REMINDERS = [
        'contract_end' => ['hr', 'Employee contract ends', '/admin/hr/employees', "
            SELECT id, contract_end_date AS due_date, fullname AS detail FROM employee_profiles
            WHERE COALESCE(status, '') NOT IN ('terminated', 'inactive')"],
        'probation_end' => ['hr', 'Probation ends', '/admin/hr/employees', "
            SELECT id, probation_end_date AS due_date, fullname AS detail FROM employee_profiles
            WHERE COALESCE(status, '') NOT IN ('terminated', 'inactive')
                AND COALESCE(probation_status, '') NOT IN ('confirmed', 'failed')"],
        'insurance_expiry' => ['hr', 'Insurance expires', '/admin/hr/insurance', "
            SELECT i.id, i.expiration_date AS due_date,
                CONCAT_WS(', ', e.fullname, i.insurance_type, i.policy_number) AS detail
            FROM insurances i LEFT JOIN employee_profiles e ON e.id = i.employee_id
            WHERE COALESCE(i.status, '') <> 'expired'"],
        'leave_start' => ['hr', 'Approved leave starts', '/admin/hr/leave', "
            SELECT l.id, l.start_date AS due_date, CONCAT_WS(', ', e.fullname, l.leave_type) AS detail
            FROM leave_managements l LEFT JOIN employee_profiles e ON e.id = l.employee_id
            WHERE l.status = 'approved'"],
        'leave_end' => ['hr', 'Approved leave ends', '/admin/hr/leave', "
            SELECT l.id, l.end_date AS due_date, CONCAT_WS(', ', e.fullname, l.leave_type) AS detail
            FROM leave_managements l LEFT JOIN employee_profiles e ON e.id = l.employee_id
            WHERE l.status = 'approved'"],
        'payroll_payment' => ['hr', 'Salary payment due', '/admin/hr/payroll', "
            SELECT p.id, p.pay_date AS due_date, e.fullname AS detail
            FROM payrolls p LEFT JOIN employee_profiles e ON e.id = p.employee_id
            WHERE COALESCE(p.payment_status, '') <> 'paid'"],
        'performance_review' => ['hr', 'Performance review planned', '/admin/hr/performance', "
            SELECT r.id, r.review_date AS due_date, CONCAT_WS(', ', e.fullname, r.review_period) AS detail
            FROM performance_reviews r LEFT JOIN employee_profiles e ON e.id = r.employee_id
            WHERE r.review_date > DATE(r.created_at)"],
        'training_start' => ['hr', 'Training starts', '/admin/hr/training', "
            SELECT t.id, t.start_date AS due_date, CONCAT_WS(', ', t.training_name, e.fullname) AS detail
            FROM trainings t LEFT JOIN employee_profiles e ON e.id = t.emp_id
            WHERE COALESCE(t.status, '') NOT IN ('completed', 'cancelled')"],
        'training_end' => ['hr', 'Training ends', '/admin/hr/training', "
            SELECT t.id, t.end_date AS due_date, CONCAT_WS(', ', t.training_name, e.fullname) AS detail
            FROM trainings t LEFT JOIN employee_profiles e ON e.id = t.emp_id
            WHERE COALESCE(t.status, '') NOT IN ('completed', 'cancelled')"],
        'crop_planting' => ['farm', 'Crop planting date', '/admin/farm/crop-planning', "
            SELECT p.id, p.planting_date AS due_date, CONCAT_WS(', ', p.crop_name, z.zone_name) AS detail
            FROM crop_plans p LEFT JOIN crop_zones z ON z.id = p.crop_zone_id
            WHERE COALESCE(p.status, 'planned') = 'planned'"],
        'crop_harvest' => ['farm', 'Expected harvest date', '/admin/farm/crop-planning', "
            SELECT p.id, p.harvest_date AS due_date, CONCAT_WS(', ', p.crop_name, z.zone_name) AS detail
            FROM crop_plans p LEFT JOIN crop_zones z ON z.id = p.crop_zone_id
            WHERE COALESCE(p.status, '') NOT IN ('completed', 'cancelled', 'harvested')
                AND NOT EXISTS (SELECT 1 FROM havests h WHERE h.crop_plan_id = p.id
                    AND COALESCE(NULLIF(h.status, ''), 'harvested') IN ('harvested', 'completed'))"],
        'input_expiry' => ['farm', 'Farm input expires', '/admin/farm/inputs', "
            SELECT b.id, b.expiry_date AS due_date, CONCAT_WS(', ', i.input_name, n.batch_code) AS detail
            FROM farm_input_batches b
            INNER JOIN farm_inputs i ON i.id = b.farm_input_id
            LEFT JOIN input_batches n ON n.id = b.input_batch_id
            WHERE b.remaining_quantity > 0"],
        'compost_application' => ['farm', 'Compost application date', '/admin/farm/inputs', "
            SELECT c.id, c.application_date AS due_date, n.batch_code AS detail
            FROM compost_batches c INNER JOIN input_batches n ON n.id = c.input_batch_id"],
        'water_treatment' => ['farm', 'Next water treatment', '/admin/farm/profile', "
            SELECT t.id, t.next_treatment_date AS due_date,
                CONCAT_WS(', ', w.source_name, t.treatment_method) AS detail
            FROM water_treatments t INNER JOIN water_resources w ON w.id = t.water_resource_id
            WHERE NOT EXISTS (SELECT 1 FROM water_treatments n
                WHERE n.water_resource_id = t.water_resource_id AND n.treatment_date > t.treatment_date)"],
        'pest_treatment' => ['farm', 'Next pest treatment', '/admin/farm/pest-disease', "
            SELECT t.id, t.next_treatment_date AS due_date, p.pest_name AS detail
            FROM farm_pest_treatments t INNER JOIN farm_pests p ON p.id = t.farm_pest_id
            WHERE COALESCE(p.status, '') NOT IN ('controlled', 'resolved')
                AND COALESCE(t.status, '') <> 'cancelled'
                AND NOT EXISTS (SELECT 1 FROM farm_pest_treatments n
                    WHERE n.farm_pest_id = t.farm_pest_id AND n.treatment_date > t.treatment_date)"],
        'pest_followup' => ['farm', 'Pest follow-up check', '/admin/farm/pest-disease', "
            SELECT v.id, v.followup_date AS due_date, p.pest_name AS detail
            FROM farm_pest_evaluation v INNER JOIN farm_pests p ON p.id = v.farm_pest_id
            WHERE COALESCE(p.status, '') NOT IN ('controlled', 'resolved')
                AND NOT EXISTS (SELECT 1 FROM farm_pest_evaluation n
                    WHERE n.farm_pest_id = v.farm_pest_id AND n.evaluation_date > v.evaluation_date)"],
        'equipment_maintenance' => ['farm', 'Equipment maintenance due', '/admin/farm/equipment', "
            SELECT m.id, m.maintenance_date AS due_date,
                CONCAT_WS(', ', q.equipment_name, m.maintenance_type) AS detail
            FROM farm_equipment_maintenances m
            LEFT JOIN farm_equipments q ON q.id = m.farm_equipment_id
            WHERE m.completion_date IS NULL AND COALESCE(m.status, '') NOT IN ('completed', 'cancelled')"],
        'delivery' => ['farm', 'Customer delivery planned', '/admin/farm/harvest-history', "
            SELECT r.id, r.delivery_date AS due_date,
                CONCAT_WS(', ', c.full_name, r.delivery_destination) AS detail
            FROM farm_revenues r LEFT JOIN farm_customers c ON c.id = r.farm_customer_id
            WHERE r.delivered_at IS NULL"],
        'risk_review' => ['farm', 'Risk review date', '/admin/farm/risk-assessment', "
            SELECT id, review_date AS due_date, CONCAT_WS(', ', risk_type, risk_area) AS detail
            FROM farm_risk_assessments
            WHERE COALESCE(status, '') NOT IN ('mitigated', 'closed')"],
        'stock_shelf_life' => ['inventory', 'Product stock reaches its shelf life', '/stock', "
            SELECT s.id, DATE_ADD(COALESCE(s.pack_date, s.harvest_date), INTERVAL p.shelf_life DAY) AS due_date,
                CONCAT_WS(', ', p.name, s.variety) AS detail
            FROM stocks s INNER JOIN products p ON p.id = s.productid
            WHERE s.quantity > 0 AND p.shelf_life > 0 AND s.harvest_recall_id IS NULL"],
    ];

    private mysqli $db;
    private ?MailTemplates $mailer = null;

    public function __construct(mysqli $db)
    {
        $this->db = $db;
    }

    public function settings(): array
    {
        $saved = array_column(
            $this->db->query('SELECT * FROM reminder_settings')->fetch_all(MYSQLI_ASSOC),
            null,
            'reminder_key'
        );
        $reminders = [];
        foreach (self::REMINDERS as $key => [$group, $label]) {
            $row = $saved[$key] ?? null;
            $reminders[] = [
                'key' => $key,
                'group' => $group,
                'label' => $label,
                'enabled' => (bool) ($row['enabled'] ?? false),
                'days_before' => (int) ($row['days_before'] ?? 7),
                'by_email' => (bool) ($row['by_email'] ?? true),
                'by_phone' => (bool) ($row['by_phone'] ?? false),
            ];
        }

        $recipients = [];
        foreach (self::GROUPS as $group => $label) {
            $recipients[$group] = ['label' => $label, 'email' => [], 'phone' => []];
        }
        foreach ($this->db->query('SELECT * FROM reminder_recipients ORDER BY id') as $row) {
            $recipients[$row['reminder_group']][$row['channel']][] = $row['recipient'];
        }

        return [
            'reminders' => $reminders,
            'recipients' => $recipients,
            'sms_ready' => SmsSender::isConfigured(),
            'last_automatic_run' => $this->db->query(
                "SELECT * FROM reminder_runs WHERE source = 'cron' ORDER BY id DESC LIMIT 1"
            )->fetch_assoc(),
        ];
    }

    /**
     * @param array $reminders rows as settings() returns them
     * @param array $recipients group => ['email' => string[], 'phone' => string[]]
     */
    public function saveSettings(array $reminders, array $recipients): void
    {
        $clean = [];
        foreach (self::GROUPS as $group => $label) {
            foreach (['email', 'phone'] as $channel) {
                $values = $recipients[$group][$channel] ?? [];
                $clean[$group][$channel] = array_values(array_unique(array_map(
                    fn ($value) => self::recipient($channel, $value),
                    is_array($values) ? $values : []
                )));
            }
        }

        $rows = [];
        foreach ($reminders as $reminder) {
            $key = is_array($reminder) ? ($reminder['key'] ?? '') : '';
            if (!is_string($key) || !isset(self::REMINDERS[$key])) {
                throw new InvalidArgumentException('Unknown reminder.');
            }
            [$group, $label] = self::REMINDERS[$key];
            $days = filter_var($reminder['days_before'] ?? null, FILTER_VALIDATE_INT, [
                'options' => ['min_range' => 0, 'max_range' => 365],
            ]);
            if ($days === false) {
                throw new InvalidArgumentException("$label: days before must be from 0 to 365.");
            }
            $enabled = (int) !empty($reminder['enabled']);
            $channels = ['email' => (int) !empty($reminder['by_email']), 'phone' => (int) !empty($reminder['by_phone'])];
            if ($enabled && !array_filter($channels)) {
                throw new InvalidArgumentException("$label: choose email, phone, or both.");
            }
            foreach ($channels as $channel => $chosen) {
                if ($enabled && $chosen && !$clean[$group][$channel]) {
                    throw new InvalidArgumentException(sprintf(
                        '%s: add %s for %s reminders.',
                        $label,
                        $channel === 'email' ? 'an email address' : 'a phone number',
                        self::GROUPS[$group]
                    ));
                }
            }
            $rows[] = [$key, $enabled, $days, $channels['email'], $channels['phone']];
        }

        $this->db->begin_transaction();
        try {
            $save = '
                INSERT INTO reminder_settings (reminder_key, enabled, days_before, by_email, by_phone)
                VALUES (?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE enabled = VALUES(enabled), days_before = VALUES(days_before),
                    by_email = VALUES(by_email), by_phone = VALUES(by_phone)
            ';
            foreach ($rows as $row) {
                $this->execute($save, $row);
            }
            $this->db->query('DELETE FROM reminder_recipients');
            foreach ($clean as $group => $channels) {
                foreach ($channels as $channel => $values) {
                    foreach ($values as $value) {
                        $this->execute(
                            'INSERT INTO reminder_recipients (reminder_group, channel, recipient) VALUES (?, ?, ?)',
                            [$group, $channel, $value]
                        );
                    }
                }
            }
            $this->db->commit();
        } catch (Throwable $e) {
            $this->db->rollback();
            throw $e;
        }
    }

    /** Checks an email address or phone number and returns it as it is stored. */
    public static function recipient(string $channel, $value): string
    {
        $value = is_string($value) ? trim($value) : '';
        if ($channel === 'email') {
            if (strlen($value) > 255 || !filter_var($value, FILTER_VALIDATE_EMAIL)) {
                throw new InvalidArgumentException("\"$value\" is not a valid email address.");
            }
            return strtolower($value);
        }
        $phone = PhoneNumber::international($value);
        if ($phone === null) {
            throw new InvalidArgumentException("\"$value\" is not a valid phone number.");
        }

        return '+' . $phone;
    }

    /**
     * Sends everything that is coming up and was not sent yet today, so each
     * reminder repeats daily from its first day until its date.
     *
     * @param string $source "cron" or "manual"
     * @return array{emails_sent: int, texts_sent: int, failures: int}
     */
    public function run(string $source): array
    {
        $result = ['emails_sent' => 0, 'texts_sent' => 0, 'failures' => 0];
        if (!$this->db->query("SELECT GET_LOCK('kainafresh_reminders', 0)")->fetch_row()[0]) {
            throw new RuntimeException('Reminders are already being sent.');
        }

        try {
            $settings = $this->settings();
            $due = [];
            foreach ($settings['reminders'] as $reminder) {
                if ($reminder['enabled']) {
                    $items = $this->dueItems($reminder['key'], $reminder['days_before']);
                    foreach (['email' => 'by_email', 'phone' => 'by_phone'] as $channel => $flag) {
                        if ($reminder[$flag]) {
                            $due[$reminder['group']][$channel] = array_merge(
                                $due[$reminder['group']][$channel] ?? [],
                                $items
                            );
                        }
                    }
                }
            }

            // Someone listed for several groups gets one message.
            $messages = [];
            foreach ($due as $group => $channels) {
                foreach ($channels as $channel => $items) {
                    foreach ($settings['recipients'][$group][$channel] as $recipient) {
                        foreach ($items as $item) {
                            if (!$this->wasSent($item, $channel, $recipient)) {
                                $messages[$channel][$recipient][] = $item;
                            }
                        }
                    }
                }
            }
            foreach ($messages as $channel => $recipients) {
                foreach ($recipients as $recipient => $items) {
                    usort($items, fn ($a, $b) => strcmp($a['due_date'], $b['due_date']));
                    $batches = $channel === 'email' ? [$items] : $this->textBatches($items);
                    foreach ($batches as $batch) {
                        if ($this->send($channel, $recipient, $batch)) {
                            $this->logSent($batch, $channel, $recipient);
                            $result[$channel === 'email' ? 'emails_sent' : 'texts_sent']++;
                        } else {
                            $result['failures']++;
                        }
                    }
                }
            }

            $this->execute(
                'INSERT INTO reminder_runs (source, emails_sent, texts_sent, failures) VALUES (?, ?, ?, ?)',
                [$source, ...array_values($result)]
            );
        } finally {
            $this->db->query("SELECT RELEASE_LOCK('kainafresh_reminders')");
        }

        return $result;
    }

    public function sendTest(string $channel, string $recipient): bool
    {
        return $this->send($channel, $recipient, [[
            'text' => 'Test reminder. Your KainaFresh reminders reach you here.',
            'url' => self::siteUrl('/admin/notification-settings'),
        ]]);
    }

    private function dueItems(string $key, int $days): array
    {
        [, $label, $path, $sql] = self::REMINDERS[$key];
        $today = self::today();
        $rows = $this->execute(
            "SELECT * FROM ($sql) AS open_records WHERE due_date BETWEEN ? AND ? ORDER BY due_date, id",
            [$today->format('Y-m-d'), $today->modify("+$days days")->format('Y-m-d')]
        )->get_result()->fetch_all(MYSQLI_ASSOC);

        return array_map(function ($row) use ($key, $label, $path, $today) {
            $dueDate = new DateTimeImmutable($row['due_date'], $today->getTimezone());
            $left = (int) $today->diff($dueDate)->days;
            $detail = implode(', ', array_filter(explode(', ', (string) $row['detail']), 'strlen'));
            $when = $left === 0 ? 'today' : ($left === 1 ? 'tomorrow' : "in $left days");

            return [
                'key' => $key,
                'id' => (int) $row['id'],
                'due_date' => $dueDate->format('Y-m-d'),
                'text' => "$label: " . ($detail ?: "record {$row['id']}")
                    . '. ' . $dueDate->format('j M Y') . " ($when)",
                'url' => self::siteUrl($path),
            ];
        }, $rows);
    }

    private function wasSent(array $item, string $channel, string $recipient): bool
    {
        return (bool) $this->execute('
            SELECT 1 FROM reminder_log
            WHERE reminder_key = ? AND record_id = ? AND due_date = ? AND channel = ? AND recipient = ?
                AND sent_on = ?
        ', [
            $item['key'], $item['id'], $item['due_date'], $channel, $recipient, self::today()->format('Y-m-d'),
        ])->get_result()->fetch_row();
    }

    private function logSent(array $items, string $channel, string $recipient): void
    {
        foreach ($items as $item) {
            $this->execute('
                INSERT IGNORE INTO reminder_log (reminder_key, record_id, due_date, channel, recipient, sent_on)
                VALUES (?, ?, ?, ?, ?, ?)
            ', [
                $item['key'], $item['id'], $item['due_date'], $channel, $recipient, self::today()->format('Y-m-d'),
            ]);
        }
    }

    /** Groups reminders into as few text messages as fit. */
    private function textBatches(array $items): array
    {
        $batches = [];
        $length = self::TEXT_LENGTH;
        foreach ($items as $item) {
            $length += mb_strlen($item['text']) + 1;
            if ($length > self::TEXT_LENGTH) {
                $batches[] = [];
                $length = mb_strlen($item['text']) + 1;
            }
            $batches[array_key_last($batches)][] = $item;
        }

        return $batches;
    }

    private function send(string $channel, string $recipient, array $items): bool
    {
        if ($channel === 'phone') {
            return SmsSender::send(
                ltrim($recipient, '+'),
                "KainaFresh reminders\n" . implode("\n", array_column($items, 'text'))
            );
        }

        try {
            $this->mailer ??= new MailTemplates(require __DIR__ . '/../config/mail.php');

            return $this->mailer->sendReminders($recipient, $items);
        } catch (Throwable $e) {
            error_log('[ReminderService] ' . $e->getMessage());
            return false;
        }
    }

    private function execute(string $sql, array $values): mysqli_stmt
    {
        $statement = $this->db->prepare($sql);
        $statement->bind_param(str_repeat('s', count($values)), ...$values);
        $statement->execute();

        return $statement;
    }

    private static function today(): DateTimeImmutable
    {
        return new DateTimeImmutable('today', new DateTimeZone(self::TIME_ZONE));
    }

    private static function siteUrl(string $path): string
    {
        return rtrim(getenv('FRONTEND_URL') ?: 'https://kainafresh.rw', '/') . $path;
    }
}
