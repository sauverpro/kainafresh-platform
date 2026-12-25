<?php
// services/SmsSender.php

/**
 * Sends text messages with Pindo (https://pindo.io). To use another SMS
 * service, change only send().
 */
class SmsSender
{
    public static function isConfigured(): bool
    {
        return (bool) getenv('SMS_API_TOKEN');
    }

    /** @param string $to international digits, as PhoneNumber::international() returns them */
    public static function send(string $to, string $text): bool
    {
        if (!self::isConfigured()) {
            return false;
        }

        $request = curl_init(getenv('SMS_API_URL') ?: 'https://api.pindo.io/v1/sms/');
        curl_setopt_array($request, [
            CURLOPT_POST => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 20,
            CURLOPT_HTTPHEADER => [
                'Authorization: Bearer ' . getenv('SMS_API_TOKEN'),
                'Content-Type: application/json',
            ],
            CURLOPT_POSTFIELDS => json_encode([
                'to' => '+' . $to,
                'text' => $text,
                'sender' => getenv('SMS_SENDER') ?: 'KainaFresh',
            ]),
        ]);
        $response = curl_exec($request);
        $status = curl_getinfo($request, CURLINFO_HTTP_CODE);
        if ($status >= 200 && $status < 300) {
            return true;
        }
        error_log("[SmsSender] HTTP $status " . (curl_error($request) ?: substr((string) $response, 0, 300)));

        return false;
    }
}
