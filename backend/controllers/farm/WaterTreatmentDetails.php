<?php

/** Checks the details of a treatment applied to a water source. */
class WaterTreatmentDetails
{
    private const TEXT_LIMITS = [
        'treatment_method' => 100,
        'product_used' => 150,
        'dosage' => 100,
        'treated_by' => 150,
        'notes' => 2000,
    ];

    /** Returns the cleaned treatment, or throws InvalidArgumentException. */
    public static function validate(array $data)
    {
        $clean = [];
        foreach (self::TEXT_LIMITS as $field => $limit) {
            $value = is_string($data[$field] ?? null) ? trim($data[$field]) : '';
            if (mb_strlen($value) > $limit) {
                throw new InvalidArgumentException(ucfirst(str_replace('_', ' ', $field)) . " cannot exceed $limit characters.");
            }
            $clean[$field] = $value === '' ? null : $value;
        }
        if ($clean['treatment_method'] === null) {
            throw new InvalidArgumentException('Choose the treatment method.');
        }

        $clean['treatment_date'] = self::date($data['treatment_date'] ?? null);
        // One day of allowance covers users ahead of the server's time zone.
        if ($clean['treatment_date'] === null || $clean['treatment_date'] > date('Y-m-d', strtotime('+1 day'))) {
            throw new InvalidArgumentException('Enter a valid treatment date that is not in the future.');
        }
        $clean['next_treatment_date'] = null;
        if (!empty($data['next_treatment_date'])) {
            $clean['next_treatment_date'] = self::date($data['next_treatment_date']);
            if ($clean['next_treatment_date'] === null || $clean['next_treatment_date'] <= $clean['treatment_date']) {
                throw new InvalidArgumentException('The next treatment must be after this treatment.');
            }
        }

        return $clean;
    }

    private static function date($value)
    {
        $date = is_string($value) ? DateTime::createFromFormat('!Y-m-d', $value) : false;

        return $date && $date->format('Y-m-d') === $value ? $value : null;
    }
}
