<?php

class FarmInputStockService
{
    private $db;

    public function __construct()
    {
        $this->db = Database::getInstance()->getConnection();
    }

    public function receive($data, $createdBy = null)
    {
        $farmId = $this->positiveInteger($data['farm_id'] ?? null, 'Farm');
        $name = trim((string) ($data['input_name'] ?? ''));
        if ($name === '') {
            throw new InvalidArgumentException('Input name is required.');
        }

        $quantity = $this->amount($data['input_quantity'] ?? null, 'Quantity received', false);
        $unitCost = $this->amount($data['input_cost'] ?? null, 'Unit cost');
        $minimumStock = $this->amount($data['minimum_stock'] ?? 0, 'Minimum stock');
        $currency = trim((string) ($data['input_cost_currency'] ?? 'RWF')) ?: 'RWF';
        if (strlen($currency) > 10) {
            throw new InvalidArgumentException('Currency must be 10 characters or fewer.');
        }

        $inputType = $this->nullableString($data['input_type'] ?? null);
        $unit = $this->nullableString($data['input_unit'] ?? null);
        $supplierName = $this->nullableString($data['supplier_name'] ?? null);
        $supplierContact = $this->nullableString($data['supplier_contact'] ?? null);
        $purchaseDate = $this->dateValue($data['purchase_date'] ?? null) ?: date('Y-m-d');
        $expiryDate = $this->dateValue($data['expiry_date'] ?? null);
        $storageLocation = $this->nullableString($data['storage_location'] ?? null);
        $notes = $this->nullableString($data['notes'] ?? null);
        $userId = $this->nullableInteger($createdBy);

        $this->db->begin_transaction();
        try {
            $farmStatement = $this->execute(
                'SELECT `id` FROM `farms` WHERE `id` = ? FOR UPDATE',
                'i',
                [$farmId]
            );
            if (!$farmStatement->get_result()->fetch_assoc()) {
                throw new InvalidArgumentException('Farm not found.');
            }

            $findStatement = $this->execute(
                'SELECT * FROM `farm_inputs`
                 WHERE `farm_id` = ? AND LOWER(TRIM(`input_name`)) = LOWER(?)
                 ORDER BY `id` ASC LIMIT 1 FOR UPDATE',
                'is',
                [$farmId, $name]
            );
            $existing = $findStatement->get_result()->fetch_assoc();
            $before = $existing
                ? (float) ($existing['current_stock'] ?? 0)
                : 0.0;
            $after = round($before + $quantity, 2);
            $receiptCost = round($quantity * $unitCost, 2);

            if ($existing) {
                $inputId = (int) $existing['id'];
                $minimumStock = array_key_exists('minimum_stock', $data)
                    ? $minimumStock
                    : (float) ($existing['minimum_stock'] ?? 0);
                $inputQuantity = (float) ($existing['input_quantity'] ?? 0) + $quantity;
                $totalCost = (float) ($existing['total_cost'] ?? 0) + $receiptCost;

                $this->execute(
                    'UPDATE `farm_inputs`
                     SET `input_type` = COALESCE(?, `input_type`),
                         `input_quantity` = ?, `input_unit` = COALESCE(?, `input_unit`),
                         `supplier_name` = COALESCE(?, `supplier_name`),
                         `supplier_contact` = COALESCE(?, `supplier_contact`),
                         `purchase_date` = ?, `expiry_date` = COALESCE(?, `expiry_date`),
                         `current_stock` = ?, `minimum_stock` = ?, `input_cost` = ?,
                         `input_cost_currency` = ?, `total_cost` = ?,
                         `storage_location` = COALESCE(?, `storage_location`),
                         `updated_at` = CURRENT_TIMESTAMP
                     WHERE `id` = ?',
                    'sdsssssdddsdsi',
                    [
                        $inputType,
                        $inputQuantity,
                        $unit,
                        $supplierName,
                        $supplierContact,
                        $purchaseDate,
                        $expiryDate,
                        $after,
                        $minimumStock,
                        $unitCost,
                        $currency,
                        $totalCost,
                        $storageLocation,
                        $inputId,
                    ]
                );
            } else {
                $statement = $this->execute(
                    'INSERT INTO `farm_inputs`
                        (`farm_id`, `input_name`, `input_type`, `input_quantity`, `input_unit`,
                         `supplier_name`, `supplier_contact`, `purchase_date`, `expiry_date`,
                         `initial_stock`, `current_stock`, `minimum_stock`, `input_cost`,
                         `input_cost_currency`, `total_cost`, `storage_location`)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)',
                    'issdsssssdddsds',
                    [
                        $farmId,
                        $name,
                        $inputType,
                        $quantity,
                        $unit,
                        $supplierName,
                        $supplierContact,
                        $purchaseDate,
                        $expiryDate,
                        $after,
                        $minimumStock,
                        $unitCost,
                        $currency,
                        $receiptCost,
                        $storageLocation,
                    ]
                );
                $inputId = (int) $statement->insert_id;
            }

            $batchId = $this->insertBatch(
                $inputId,
                $quantity,
                $quantity,
                $unitCost,
                $currency,
                $supplierName,
                $supplierContact,
                $purchaseDate,
                $expiryDate,
                $storageLocation,
                $userId,
                $notes
            );
            $this->insertMovement(
                $inputId,
                $batchId,
                null,
                'stock_in',
                $quantity,
                $before,
                $after,
                $unitCost,
                $receiptCost,
                $currency,
                null,
                $userId,
                $notes
            );

            $input = $this->findInput($inputId);
            $batch = $this->findBatch($batchId);
            $this->db->commit();
            return ['input' => $input, 'batch' => $batch];
        } catch (Throwable $error) {
            $this->db->rollback();
            throw $error;
        }
    }

    public function adjust(
        $inputId,
        $adjustmentType,
        $quantity,
        $batchId,
        $minimumStock,
        $notes,
        $createdBy = null
    ) {
        $inputId = $this->positiveInteger($inputId, 'Farm input');
        $validTypes = ['correction', 'expired', 'damaged'];
        if (!in_array($adjustmentType, $validTypes, true)) {
            throw new InvalidArgumentException('Choose a valid adjustment reason.');
        }
        $minimumStock = $this->amount($minimumStock, 'Minimum stock');
        $notes = $this->nullableString($notes);
        if ($notes === null) {
            throw new InvalidArgumentException('An adjustment reason is required.');
        }
        $userId = $this->nullableInteger($createdBy);
        $batchId = $batchId === null || $batchId === ''
            ? null
            : $this->positiveInteger($batchId, 'Stock batch');
        if ($adjustmentType !== 'correction' && $batchId === null) {
            throw new InvalidArgumentException('Select the affected stock batch.');
        }
        $amount = $this->amount(
            $quantity,
            $adjustmentType === 'correction' ? 'Current stock' : 'Quantity to write off',
            $adjustmentType === 'correction'
        );

        $this->db->begin_transaction();
        try {
            $input = $this->findInputForUpdate($inputId);
            if (!$input) {
                throw new InvalidArgumentException('Farm input not found.');
            }

            $before = (float) ($input['current_stock'] ?? 0);
            $targetStock = $adjustmentType === 'correction'
                ? $amount
                : round($before - $amount, 2);
            if ($targetStock < 0) {
                throw new InvalidArgumentException('Write-off quantity exceeds available stock.');
            }
            $delta = round($targetStock - $before, 2);
            if ($delta > 0) {
                $unitCost = $this->nullableAmount($input['input_cost'] ?? null);
                $batchId = $this->insertBatch(
                    $inputId,
                    $delta,
                    $delta,
                    $unitCost,
                    $input['input_cost_currency'] ?: 'RWF',
                    null,
                    null,
                    date('Y-m-d'),
                    null,
                    null,
                    $userId,
                    $notes ?: 'Positive stock count correction'
                );
                $this->insertMovement(
                    $inputId,
                    $batchId,
                    null,
                    'correction',
                    $delta,
                    $before,
                    $targetStock,
                    $unitCost,
                    $unitCost === null ? null : round($delta * $unitCost, 2),
                    $input['input_cost_currency'] ?: 'RWF',
                    null,
                    $userId,
                    $notes
                );
            } elseif ($delta < 0) {
                $isWriteOff = $adjustmentType !== 'correction';
                $allocations = $this->removeFromBatches(
                    $inputId,
                    abs($delta),
                    $isWriteOff ? $batchId : null,
                    $adjustmentType === 'expired'
                );
                $balance = $before;
                foreach ($allocations as $allocation) {
                    $nextBalance = round($balance - $allocation['quantity'], 2);
                    $unitCost = $allocation['unit_cost'];
                    $this->insertMovement(
                        $inputId,
                        $allocation['batch_id'],
                        null,
                        $isWriteOff ? $adjustmentType : 'correction',
                        -$allocation['quantity'],
                        $balance,
                        $nextBalance,
                        $unitCost,
                        $unitCost === null
                            ? null
                            : round($allocation['quantity'] * $unitCost, 2),
                        $allocation['currency'],
                        null,
                        $userId,
                        $notes
                    );
                    $balance = $nextBalance;
                }
            }

            $this->execute(
                'UPDATE `farm_inputs`
                 SET `current_stock` = ?, `minimum_stock` = ?,
                     `updated_at` = CURRENT_TIMESTAMP
                 WHERE `id` = ?',
                'ddi',
                [$targetStock, $minimumStock, $inputId]
            );

            $updatedInput = $this->findInput($inputId);
            $this->db->commit();
            return $updatedInput;
        } catch (Throwable $error) {
            $this->db->rollback();
            throw $error;
        }
    }

    public function recordUsage($data, $createdBy = null)
    {
        $inputId = $this->positiveInteger($data['farm_input_id'] ?? null, 'Farm input');
        $employeeId = $this->positiveInteger($data['employee_id'] ?? null, 'Employee');
        $farmId = $this->positiveInteger($data['farm_id'] ?? null, 'Farm');
        $quantity = $this->amount($data['quantity_used'] ?? null, 'Quantity used', false);
        $usageDate = $this->dateValue($data['usage_date'] ?? null);
        if (!$usageDate) {
            throw new InvalidArgumentException('Usage date is required.');
        }
        $applicationMethod = $this->nullableString($data['application_method'] ?? null);
        $usageNotes = $this->nullableString($data['usage_notes'] ?? null);
        $status = $this->nullableString($data['status'] ?? null) ?: 'used';
        $userId = $this->nullableInteger($createdBy);

        $this->db->begin_transaction();
        try {
            $input = $this->findInputForUpdate($inputId);
            if (!$input) {
                throw new InvalidArgumentException('Farm input not found.');
            }
            if ((int) $input['farm_id'] !== $farmId) {
                throw new InvalidArgumentException('Farm input does not belong to the selected farm.');
            }

            $before = (float) ($input['current_stock'] ?? 0);
            if ($quantity > $before) {
                throw new InvalidArgumentException('Quantity used exceeds available stock.');
            }
            $allocations = $this->removeFromBatches($inputId, $quantity);

            $usageStatement = $this->execute(
                'INSERT INTO `farm_input_usage`
                    (`farm_input_id`, `employee_id`, `farm_id`, `quantity_used`, `usage_date`,
                     `application_method`, `usage_notes`, `status`)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                'iiidssss',
                [
                    $inputId,
                    $employeeId,
                    $farmId,
                    $quantity,
                    $usageDate,
                    $applicationMethod,
                    $usageNotes,
                    $status,
                ]
            );
            $usageId = (int) $usageStatement->insert_id;

            $balance = $before;
            foreach ($allocations as $allocation) {
                $nextBalance = round($balance - $allocation['quantity'], 2);
                $unitCost = $allocation['unit_cost'];
                $this->insertMovement(
                    $inputId,
                    $allocation['batch_id'],
                    $usageId,
                    'stock_out',
                    -$allocation['quantity'],
                    $balance,
                    $nextBalance,
                    $unitCost,
                    $unitCost === null
                        ? null
                        : round($allocation['quantity'] * $unitCost, 2),
                    $allocation['currency'],
                    $employeeId,
                    $userId,
                    $usageNotes ?: $applicationMethod
                );
                $balance = $nextBalance;
            }

            $this->execute(
                'UPDATE `farm_inputs`
                 SET `current_stock` = ?, `updated_at` = CURRENT_TIMESTAMP
                 WHERE `id` = ?',
                'di',
                [$balance, $inputId]
            );

            $usageResult = $this->execute(
                'SELECT * FROM `farm_input_usage` WHERE `id` = ?',
                'i',
                [$usageId]
            )->get_result()->fetch_assoc();

            $this->db->commit();
            return $usageResult;
        } catch (Throwable $error) {
            $this->db->rollback();
            throw $error;
        }
    }

    private function removeFromBatches($inputId, $quantity, $batchId = null, $expiredOnly = false)
    {
        $sql = 'SELECT `id`, `remaining_quantity`, `unit_cost`, `input_cost_currency`
                FROM `farm_input_batches`
                WHERE `farm_input_id` = ? AND `remaining_quantity` > 0';
        $types = 'i';
        $values = [$inputId];
        if ($batchId !== null) {
            $sql .= ' AND `id` = ?';
            $types .= 'i';
            $values[] = $batchId;
        }
        if ($expiredOnly) {
            $sql .= ' AND `expiry_date` IS NOT NULL AND `expiry_date` < CURDATE()';
        }
        $sql .= ' ORDER BY CASE WHEN `expiry_date` IS NULL THEN 1 ELSE 0 END,
                           `expiry_date` ASC, `id` ASC
                  FOR UPDATE';

        $statement = $this->execute(
            $sql,
            $types,
            $values
        );
        $batches = $statement->get_result();
        $remaining = round($quantity, 2);
        $allocations = [];

        while ($batch = $batches->fetch_assoc()) {
            if ($remaining <= 0.00001) break;
            $available = (float) $batch['remaining_quantity'];
            $taken = min($available, $remaining);
            $remaining = round($remaining - $taken, 2);
            $newBatchBalance = round($available - $taken, 2);

            $this->execute(
                'UPDATE `farm_input_batches` SET `remaining_quantity` = ? WHERE `id` = ?',
                'di',
                [$newBatchBalance, (int) $batch['id']]
            );
            $allocations[] = [
                'batch_id' => (int) $batch['id'],
                'quantity' => $taken,
                'unit_cost' => $this->nullableAmount($batch['unit_cost']),
                'currency' => $batch['input_cost_currency'],
            ];
        }

        if ($remaining > 0.00001) {
            if ($batchId !== null) {
                throw new InvalidArgumentException(
                    'The selected batch does not have enough available stock.'
                );
            }
            if ($expiredOnly) {
                throw new InvalidArgumentException(
                    'Expired batches do not contain enough stock for this write-off.'
                );
            }
            throw new RuntimeException('Available stock does not match the remaining quantities in its batches.');
        }

        return $allocations;
    }

    private function insertBatch(
        $inputId,
        $receivedQuantity,
        $remainingQuantity,
        $unitCost,
        $currency,
        $supplierName,
        $supplierContact,
        $purchaseDate,
        $expiryDate,
        $storageLocation,
        $createdBy,
        $notes
    ) {
        $statement = $this->execute(
            'INSERT INTO `farm_input_batches`
                (`farm_input_id`, `received_quantity`, `remaining_quantity`, `unit_cost`,
                 `input_cost_currency`, `supplier_name`, `supplier_contact`, `purchase_date`,
                 `expiry_date`, `storage_location`, `created_by`, `notes`)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            'idddssssssis',
            [
                $inputId,
                $receivedQuantity,
                $remainingQuantity,
                $unitCost,
                $currency,
                $supplierName,
                $supplierContact,
                $purchaseDate,
                $expiryDate,
                $storageLocation,
                $createdBy,
                $notes,
            ]
        );

        return (int) $statement->insert_id;
    }

    private function insertMovement(
        $inputId,
        $batchId,
        $referenceId,
        $type,
        $delta,
        $before,
        $after,
        $unitCost,
        $totalCost,
        $currency,
        $employeeId,
        $createdBy,
        $notes
    ) {
        $this->execute(
            'INSERT INTO `farm_input_movements`
                (`farm_input_id`, `batch_id`, `reference_id`, `movement_type`,
                 `quantity_delta`, `balance_before`, `balance_after`, `unit_cost`,
                `total_cost`, `input_cost_currency`, `employee_id`, `created_by`, `notes`)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            'isssdddddssss',
            [
                $inputId,
                $batchId,
                $referenceId,
                $type,
                $delta,
                $before,
                $after,
                $unitCost,
                $totalCost,
                $currency,
                $employeeId,
                $createdBy,
                $notes,
            ]
        );
    }

    private function findInputForUpdate($inputId)
    {
        $statement = $this->execute(
            'SELECT * FROM `farm_inputs` WHERE `id` = ? FOR UPDATE',
            'i',
            [$inputId]
        );

        return $statement->get_result()->fetch_assoc();
    }

    private function findInput($inputId)
    {
        $statement = $this->execute(
            'SELECT * FROM `farm_inputs` WHERE `id` = ?',
            'i',
            [$inputId]
        );

        return $statement->get_result()->fetch_assoc();
    }

    private function findBatch($batchId)
    {
        $statement = $this->execute(
            'SELECT * FROM `farm_input_batches` WHERE `id` = ?',
            'i',
            [$batchId]
        );

        return $statement->get_result()->fetch_assoc();
    }

    private function execute($sql, $types, $values)
    {
        $statement = $this->db->prepare($sql);
        if (!$statement) {
            throw new RuntimeException('Failed to prepare farm input stock operation.');
        }
        if ($types !== '') {
            $statement->bind_param($types, ...$values);
        }
        if (!$statement->execute()) {
            throw new RuntimeException('Failed to save farm input stock operation.');
        }

        return $statement;
    }

    private function amount($value, $label, $allowZero = true)
    {
        if (!is_numeric($value)) {
            throw new InvalidArgumentException($label . ' must be a number.');
        }
        $amount = round((float) $value, 2);
        if ($amount < 0 || (!$allowZero && $amount <= 0)) {
            throw new InvalidArgumentException(
                $label . ($allowZero ? ' cannot be negative.' : ' must be greater than zero.')
            );
        }

        return $amount;
    }

    private function nullableAmount($value)
    {
        return $value === null || $value === '' ? null : (float) $value;
    }

    private function positiveInteger($value, $label)
    {
        if (!is_numeric($value) || (int) $value <= 0) {
            throw new InvalidArgumentException($label . ' is invalid.');
        }

        return (int) $value;
    }

    private function nullableInteger($value)
    {
        return $value === null || $value === '' ? null : (int) $value;
    }

    private function nullableString($value)
    {
        $value = trim((string) ($value ?? ''));
        return $value === '' ? null : $value;
    }

    private function dateValue($value)
    {
        if ($value === null || trim((string) $value) === '') return null;
        $value = trim((string) $value);
        $date = DateTime::createFromFormat('!Y-m-d', $value);
        if (!$date || $date->format('Y-m-d') !== $value) {
            throw new InvalidArgumentException('Dates must use the YYYY-MM-DD format.');
        }
        return $value;
    }
}
