<?php

class PhoneNumber
{
    /** International digits without "+"; local Rwandan numbers get 250. Null if invalid. */
    public static function international($phone)
    {
        $phone = trim((string) $phone);
        $isInternational = strpos($phone, '+') === 0;
        $digits = preg_replace('/\D+/', '', $phone);
        if (!$isInternational && strpos($digits, '00') === 0) {
            $digits = substr($digits, 2);
        } elseif (!$isInternational && preg_match('/^0?(7\d{8})$/', $digits, $match)) {
            $digits = '250' . $match[1];
        }

        return preg_match('/^[1-9]\d{8,14}$/', $digits) ? $digits : null;
    }
}
