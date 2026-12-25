<?php

/**
 * Buyer category and delivery rules shared by every place a farm sale or farm
 * customer is created. Requires BaseController::jsonResponse().
 */
trait SaleDetailsValidation
{
    protected function validatedBuyerCategory($data, $required)
    {
        $options = [
            'buyer_market' => ['Local', 'Export'],
            'buyer_type' => ['Wholesale', 'Retail'],
        ];
        $category = [];
        foreach ($options as $field => $allowed) {
            $value = trim((string) ($data[$field] ?? ''));
            if ($value === '' && !$required) {
                $category[$field] = null;
                continue;
            }
            if (!in_array($value, $allowed, true)) {
                $this->rejectSaleDetails(
                    'Choose the buyer category: Local or Export, and Wholesale or Retail.'
                );
            }
            $category[$field] = $value;
        }

        return $category;
    }

    /**
     * Delivery details are all-or-nothing: a partially filled delivery is
     * rejected even where the delivery itself is optional.
     */
    protected function validatedDelivery($data, $required, $harvestDate = null)
    {
        $limits = [
            'delivery_vehicle_plate' => 30,
            'delivery_driver_name' => 255,
            'delivery_driver_id' => 100,
            'delivery_destination' => 1000,
            'delivery_date' => 10,
            'delivery_time' => 8,
        ];
        $delivery = [];
        foreach ($limits as $field => $limit) {
            $value = trim((string) ($data[$field] ?? ''));
            if (strlen($value) > $limit) {
                $this->rejectSaleDetails('Delivery details exceed the allowed length.');
            }
            $delivery[$field] = $value === '' ? null : $value;
        }

        $filled = array_filter($delivery, function ($value) {
            return $value !== null;
        });
        if (!$filled && !$required) {
            return $delivery;
        }
        if (count($filled) !== count($limits)) {
            $this->rejectSaleDetails(
                'Delivery details need the vehicle plate, driver name, driver ID, destination, date, and time.'
            );
        }

        $date = DateTime::createFromFormat('!Y-m-d', $delivery['delivery_date']);
        if (!$date || $date->format('Y-m-d') !== $delivery['delivery_date']) {
            $this->rejectSaleDetails('Enter a valid delivery date.');
        }
        if (!preg_match('/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/', $delivery['delivery_time'])) {
            $this->rejectSaleDetails('Enter a valid delivery time.');
        }
        if (
            $harvestDate &&
            $delivery['delivery_date'] < substr((string) $harvestDate, 0, 10)
        ) {
            $this->rejectSaleDetails('Delivery date cannot be before the harvest date.');
        }
        $delivery['delivery_vehicle_plate'] = strtoupper($delivery['delivery_vehicle_plate']);

        return $delivery;
    }

    private function rejectSaleDetails($message)
    {
        $this->jsonResponse(['success' => false, 'message' => $message], 422);
    }
}
