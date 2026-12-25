<?php

require_once __DIR__ . '/../../services/ReminderService.php';

/** Notification settings; every route is limited to admins. */
class ReminderController extends BaseController
{
    private $reminders;

    public function __construct()
    {
        $this->reminders = new ReminderService(Database::getInstance()->getConnection());
    }

    /** GET /api/reminder-settings */
    public function show()
    {
        $this->jsonResponse(['success' => true, 'data' => $this->reminders->settings()]);
    }

    /** PUT /api/reminder-settings */
    public function update()
    {
        $data = $this->getRequestData();
        if (!is_array($data['reminders'] ?? null) || !is_array($data['recipients'] ?? null)) {
            $this->reject('Reminders and recipients are required.');
        }
        try {
            $this->reminders->saveSettings($data['reminders'], $data['recipients']);
        } catch (InvalidArgumentException $e) {
            $this->reject($e->getMessage());
        }
        $this->jsonResponse([
            'success' => true,
            'message' => 'Notification settings saved.',
            'data' => $this->reminders->settings(),
        ]);
    }

    /** POST /api/reminder-settings/test with `recipient`, an email address or phone number */
    public function test()
    {
        $value = $this->getRequestData()['recipient'] ?? '';
        $channel = is_string($value) && strpos($value, '@') !== false ? 'email' : 'phone';
        try {
            $recipient = ReminderService::recipient($channel, $value);
        } catch (InvalidArgumentException $e) {
            $this->reject($e->getMessage());
        }
        if ($channel === 'phone' && !SmsSender::isConfigured()) {
            $this->reject('Text messages are not set up yet. Add SMS_API_TOKEN to backend/.env first.');
        }
        if (!$this->reminders->sendTest($channel, $recipient)) {
            $this->reject(
                $channel === 'email'
                    ? 'The test email could not be sent. Check the mail settings in backend/.env.'
                    : 'The test text message could not be sent. Check the SMS settings in backend/.env.',
                502
            );
        }
        $this->jsonResponse(['success' => true, 'message' => "Test sent to $recipient."]);
    }

    /** POST /api/reminder-settings/send */
    public function send()
    {
        try {
            $result = $this->reminders->run('manual');
        } catch (RuntimeException $e) {
            if ($e instanceof mysqli_sql_exception) {
                throw $e;
            }
            $this->reject($e->getMessage(), 409);
        }
        $this->jsonResponse(['success' => true, 'data' => $result]);
    }

    private function reject($message, $status = 422)
    {
        $this->jsonResponse(['success' => false, 'message' => $message], $status);
    }
}
