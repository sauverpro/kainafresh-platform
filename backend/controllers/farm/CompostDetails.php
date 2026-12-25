<?php

/**
 * Validates compost records. Used when a pile is started, when it is logged, and
 * when it is recorded into stock. Throws InvalidArgumentException.
 */
class CompostDetails
{
    public const INPUT_TYPE = 'Organic manure/compost';
    private const MATERIALS = [
        'Dry leaves', 'Green leaves', 'Manure', 'Paper', 'Woody materials', 'Eggshells',
    ];
    private const QUALITIES = ['Excellent', 'Good', 'Fair', 'Poor'];

    public static function pile($data)
    {
        $pile = [
            'start_date' => self::pastDate($data['start_date'] ?? null, 'composting start'),
            'notes' => self::text($data['notes'] ?? null),
        ];
        foreach (['pile_length', 'pile_width', 'pile_height'] as $field) {
            $pile[$field] = self::number($data[$field] ?? null, 'Pile length, width, and height', 0.01, 10000);
        }

        return $pile;
    }

    /** @return array<string, float> kilograms by material */
    public static function feedstocks($entries, $required = true)
    {
        $feedstocks = [];
        foreach (is_array($entries) ? $entries : [] as $entry) {
            $material = is_array($entry) ? ($entry['material'] ?? null) : null;
            if (!in_array($material, self::MATERIALS, true) || isset($feedstocks[$material])) {
                throw new InvalidArgumentException('Choose each feedstock from the list once.');
            }
            $feedstocks[$material] = self::number(
                $entry['quantity_kg'] ?? null,
                "$material quantity",
                0.01,
                99999999
            );
        }
        if (!$feedstocks && $required) {
            throw new InvalidArgumentException('Add at least one feedstock with its quantity.');
        }

        return $feedstocks;
    }

    public static function log($data, $startDate)
    {
        $data = is_array($data) ? $data : [];
        $log = [
            'log_date' => self::pastDate($data['log_date'] ?? null, 'measurement or turning'),
            'temperature' => self::optionalNumber($data['temperature'] ?? null, 'Temperature', -20, 100),
            'moisture' => self::optionalNumber($data['moisture'] ?? null, 'Moisture', 0, 100),
            'turned' => filter_var($data['turned'] ?? false, FILTER_VALIDATE_BOOLEAN) ? 1 : 0,
            'notes' => self::text($data['notes'] ?? null),
        ];
        if ($startDate !== null && $log['log_date'] < $startDate) {
            throw new InvalidArgumentException('Measurements and turnings cannot be before composting started.');
        }
        if ($log['temperature'] === null && $log['moisture'] === null && !$log['turned']) {
            throw new InvalidArgumentException(
                'Each log needs a temperature or moisture reading, or must be marked as turned.'
            );
        }

        return $log;
    }

    /**
     * The compost record saved when a batch goes into stock. Every detail is
     * optional except the harvest time, which closes the batch. Returns null
     * when no details were given, as for compost that was bought.
     */
    public static function harvested($data, $quantity)
    {
        if (!is_array($data)) {
            return null;
        }
        $pile = ['start_date' => null, 'notes' => self::text($data['notes'] ?? null)];
        if (self::text($data['start_date'] ?? null) !== null) {
            $pile['start_date'] = self::pastDate($data['start_date'], 'composting start');
        }
        foreach (['pile_length' => 'length', 'pile_width' => 'width', 'pile_height' => 'height'] as $field => $label) {
            $pile[$field] = self::optionalNumber($data[$field] ?? null, "Pile $label", 0.01, 10000);
        }
        $feedstocks = self::feedstocks($data['feedstocks'] ?? null, false);
        $logs = array_map(function ($log) use ($pile) {
            return self::log($log, $pile['start_date']);
        }, is_array($data['logs'] ?? null) ? array_values($data['logs']) : []);

        $harvestedAt = DateTime::createFromFormat(
            '!Y-m-d H:i',
            str_replace('T', ' ', substr((string) ($data['harvested_at'] ?? ''), 0, 16))
        );
        // One day of allowance covers users ahead of the server's time zone.
        if (!$harvestedAt || $harvestedAt > new DateTime('+1 day')) {
            throw new InvalidArgumentException(
                'Compost details need a valid harvest date and time that is not in the future.'
            );
        }
        $harvestDate = $harvestedAt->format('Y-m-d');
        if ($pile['start_date'] !== null && $pile['start_date'] > $harvestDate) {
            throw new InvalidArgumentException('Harvest cannot be before composting started.');
        }
        if ($logs && max(array_column($logs, 'log_date')) > $harvestDate) {
            throw new InvalidArgumentException('Harvest cannot be before the last measurement or turning.');
        }
        $endDate = self::text($data['end_date'] ?? null);
        if ($endDate !== null) {
            self::date($endDate, 'composting end');
            if (($pile['start_date'] !== null && $endDate < $pile['start_date']) || $endDate > $harvestDate) {
                throw new InvalidArgumentException(
                    'Composting must finish after it started and not after the harvest.'
                );
            }
        }
        $quality = self::text($data['harvest_quality'] ?? null);
        if ($quality !== null && !in_array($quality, self::QUALITIES, true)) {
            throw new InvalidArgumentException('Choose the harvest quality from the list.');
        }
        $applicationDate = self::text($data['application_date'] ?? null);
        if ($applicationDate !== null && self::date($applicationDate, 'application') < $harvestDate) {
            throw new InvalidArgumentException('Application cannot be before the harvest.');
        }

        return [
            'compost' => $pile + [
                'end_date' => $endDate,
                'harvested_at' => $harvestedAt->format('Y-m-d H:i:s'),
                'harvest_quantity' => $quantity,
                'harvest_quality' => $quality,
                'harvest_notes' => self::text($data['harvest_notes'] ?? null),
                'application_date' => $applicationDate,
            ],
            'feedstocks' => $feedstocks,
            'logs' => $logs,
        ];
    }

    private static function date($value, $label)
    {
        $date = is_string($value) ? DateTime::createFromFormat('!Y-m-d', $value) : false;
        if (!$date || $date->format('Y-m-d') !== $value) {
            throw new InvalidArgumentException("Enter a valid $label date.");
        }

        return $value;
    }

    private static function pastDate($value, $label)
    {
        if (self::date($value, $label) > date('Y-m-d', strtotime('+1 day'))) {
            throw new InvalidArgumentException("The $label date cannot be in the future.");
        }

        return $value;
    }

    private static function number($value, $label, $minimum, $maximum)
    {
        if (!is_numeric($value) || round((float) $value, 2) < $minimum || (float) $value > $maximum) {
            throw new InvalidArgumentException("$label must be between $minimum and $maximum.");
        }

        return round((float) $value, 2);
    }

    private static function optionalNumber($value, $label, $minimum, $maximum)
    {
        return $value === null || $value === '' ? null : self::number($value, $label, $minimum, $maximum);
    }

    private static function text($value)
    {
        $value = is_string($value) ? trim($value) : '';

        return $value === '' ? null : $value;
    }
}
