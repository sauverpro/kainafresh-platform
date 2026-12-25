<?php

class FarmInputStockService
{
    private const COMPOST_TYPE = 'Organic manure/compost';
    private const COMPOST_QUALITIES = ['Excellent', 'Good', 'Fair', 'Poor'];

    private $db;

    public function __construct()
    {
        $this->db = Database::getInstance()->getConnection();
    }

    public function receive($data, $createdBy = null)
    {
        $this->db->begin_transaction();
        try {
            $receipt = $this->receiveWithinTransaction($data, $createdBy);
            $this->db->commit();
            return $receipt;
        } catch (Throwable $error) {
            $this->db->rollback();
            throw $error;
        }
    }

    /**
     * Finds the farm's compost input by name, or registers it without stock.
     * Must run inside a transaction.
     */
    public function findOrCreateCompostInput($farmId, $name, $unit)
    {
        $name = trim((string) $name);
        if ($name === '') {
            throw new InvalidArgumentException('Input name is required.');
        }
        $this->execute('SELECT `id` FROM `farms` WHERE `id` = ? FOR UPDATE', 'i', [$farmId]);
        $input = $this->findInputByName($farmId, $name);
        if ($input) {
            $type = $this->nullableString($input['input_type'] ?? null);
            if ($type !== null && strcasecmp($type, self::COMPOST_TYPE) !== 0) {
                throw new InvalidArgumentException("$name is registered as $type, not as compost.");
            }
            if ($type === null) {
                $this->execute(
                    'UPDATE `farm_inputs` SET `input_type` = ? WHERE `id` = ?',
                    'si',
                    [self::COMPOST_TYPE, (int) $input['id']]
                );
            }
            return $input;
        }

        $unit = $this->nullableString($unit);
        if ($unit === null || strlen($unit) > 20) {
            throw new InvalidArgumentException('Enter a unit of 20 characters or fewer for the compost.');
        }
        return (new FarmInput())->create([
            'farm_id' => $farmId,
            'input_name' => $name,
            'input_type' => self::COMPOST_TYPE,
            'input_quantity' => 0,
            'input_unit' => $unit,
            'initial_stock' => 0,
            'current_stock' => 0,
            'minimum_stock' => 0,
            'input_cost' => 0,
            'input_cost_currency' => 'RWF',
            'total_cost' => 0,
        ]);
    }

    /**
     * Records the harvest of a locked compost batch and receives it into stock.
     * Must run inside a transaction.
     */
    public function harvestCompost($compost, $data, $createdBy = null)
    {
        $harvestedAt = DateTime::createFromFormat(
            '!Y-m-d H:i',
            str_replace('T', ' ', substr((string) ($data['harvested_at'] ?? ''), 0, 16))
        );
        // One day of allowance covers users ahead of the server's time zone.
        if (!$harvestedAt || $harvestedAt > new DateTime('+1 day')) {
            throw new InvalidArgumentException('Enter a valid harvest date and time that is not in the future.');
        }
        $harvestDate = $harvestedAt->format('Y-m-d');
        $endDate = $this->dateValue($data['end_date'] ?? null) ?: $harvestDate;
        if ($endDate < $compost['start_date'] || $endDate > $harvestDate) {
            throw new InvalidArgumentException(
                'Composting must finish after it started and not after the harvest.'
            );
        }
        $quality = $data['harvest_quality'] ?? null;
        if (!in_array($quality, self::COMPOST_QUALITIES, true)) {
            throw new InvalidArgumentException('Choose the harvest quality.');
        }
        $quantity = $this->amount($data['harvest_quantity'] ?? null, 'Harvest quantity', false);

        $logs = (new CompostBatch())->logSummary((int) $compost['id']);
        $missing = array_keys(array_filter([
            'a temperature reading' => !(int) $logs['temperatures'],
            'a moisture reading' => !(int) $logs['moistures'],
            'a turning date' => !(int) $logs['turnings'],
        ]));
        if ($missing) {
            throw new InvalidArgumentException('Before harvest, log ' . implode(', ', $missing) . '.');
        }
        if ($logs['last_date'] > $harvestDate) {
            throw new InvalidArgumentException("Harvest cannot be before the last log ({$logs['last_date']}).");
        }

        $batch = (new InputBatch())->find((int) $compost['input_batch_id']);
        $input = $this->findInputForUpdate((int) $batch['farm_input_id']);
        $notes = $this->nullableString($data['harvest_notes'] ?? null);
        $this->receiveWithinTransaction([
            'farm_id' => $input['farm_id'],
            'input_name' => $input['input_name'],
            'input_quantity' => $quantity,
            'input_cost' => ($data['unit_cost'] ?? '') === '' ? 0 : $data['unit_cost'],
            'input_cost_currency' => $input['input_cost_currency'],
            'purchase_date' => $harvestDate,
            'storage_location' => $data['storage_location'] ?? null,
            'input_batch_id' => $batch['id'],
            'notes' => 'Compost harvest' . ($notes === null ? '' : ": $notes"),
        ], $createdBy, true);

        (new CompostBatch())->update((int) $compost['id'], [
            'end_date' => $endDate,
            'harvested_at' => $harvestedAt->format('Y-m-d H:i:s'),
            'harvest_quantity' => $quantity,
            'harvest_quality' => $quality,
            'harvest_notes' => $notes,
        ]);
    }

    private function receiveWithinTransaction($data, $createdBy, $isCompostHarvest = false)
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

        $farmStatement = $this->execute(
            'SELECT `id` FROM `farms` WHERE `id` = ? FOR UPDATE',
            'i',
            [$farmId]
        );
        if (!$farmStatement->get_result()->fetch_assoc()) {
            throw new InvalidArgumentException('Farm not found.');
        }

        $existing = $this->findInputByName($farmId, $name);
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

        $inputBatch = $this->resolveInputBatch($inputId, $data, $expiryDate, $userId);
        if (
            $inputBatch === null &&
            strcasecmp((string) ($inputType ?? $existing['input_type'] ?? ''), self::COMPOST_TYPE) === 0
        ) {
            throw new InvalidArgumentException('Enter the batch ID for organic manure or compost.');
        }
        if ($inputBatch !== null) {
            if (!$isCompostHarvest && $this->isFarmCompost((int) $inputBatch['id'])) {
                throw new InvalidArgumentException(
                    "Batch {$inputBatch['batch_code']} is composted on the farm. "
                    . 'Add it to stock by harvesting it under Compost batches.'
                );
            }
            $expiryDate = $inputBatch['expiry_date'];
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
            $notes,
            $inputBatch === null ? null : (int) $inputBatch['id']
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
        return ['input' => $input, 'batch' => $batch];
    }

    private function findInputByName($farmId, $name)
    {
        return $this->execute(
            'SELECT * FROM `farm_inputs`
             WHERE `farm_id` = ? AND LOWER(TRIM(`input_name`)) = LOWER(?)
             ORDER BY `id` ASC LIMIT 1 FOR UPDATE',
            'is',
            [$farmId, $name]
        )->get_result()->fetch_assoc();
    }

    /**
     * Finds the batch a receipt belongs to, or registers a new batch ID. The
     * input row is locked by the caller, so a batch ID is never created twice.
     */
    private function resolveInputBatch($inputId, $data, $expiryDate, $userId)
    {
        $batches = new InputBatch();
        $batchId = $this->nullableInteger($data['input_batch_id'] ?? null);
        $code = $this->nullableString($data['batch_code'] ?? null);
        if ($batchId !== null) {
            $batch = $this->requireInputBatch($batchId, $inputId);
        } elseif ($code !== null) {
            if (mb_strlen($code) > 100) {
                throw new InvalidArgumentException('Batch ID must be 100 characters or fewer.');
            }
            $batch = $batches->findByCode($inputId, $code);
            if (!$batch) {
                return $batches->create([
                    'farm_input_id' => $inputId,
                    'batch_code' => $code,
                    'expiry_date' => $expiryDate,
                    'created_by' => $userId,
                ]);
            }
        } else {
            return null;
        }

        // A batch has one expiry date, whichever purchase it came with.
        if ($expiryDate !== null && $batch['expiry_date'] === null) {
            $this->execute(
                'UPDATE `farm_input_batches` SET `expiry_date` = ? WHERE `input_batch_id` = ?',
                'si',
                [$expiryDate, (int) $batch['id']]
            );
            return $batches->update((int) $batch['id'], ['expiry_date' => $expiryDate]);
        }
        if ($expiryDate !== null && $expiryDate !== $batch['expiry_date']) {
            throw new InvalidArgumentException(
                "Batch {$batch['batch_code']} already has the expiry date {$batch['expiry_date']}."
            );
        }

        return $batch;
    }

    private function requireInputBatch($batchId, $inputId)
    {
        $batch = (new InputBatch())->find((int) $batchId);
        if (!$batch || (int) $batch['farm_input_id'] !== (int) $inputId) {
            throw new InvalidArgumentException('The selected batch does not belong to this input.');
        }

        return $batch;
    }

    private function isFarmCompost($inputBatchId)
    {
        return (bool) $this->execute(
            'SELECT `id` FROM `compost_batches` WHERE `input_batch_id` = ?',
            'i',
            [$inputBatchId]
        )->get_result()->fetch_assoc();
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
        $this->db->begin_transaction();
        try {
            $usage = $this->recordUsageWithinTransaction($data, $createdBy);
            $this->db->commit();
            return $usage;
        } catch (Throwable $error) {
            $this->db->rollback();
            throw $error;
        }
    }

    public function recordPestTreatment($treatmentData, $cropPlanId, $createdBy = null)
    {
        $pestId = $this->positiveInteger(
            $treatmentData['farm_pest_id'] ?? null,
            'Pest record'
        );
        $cropPlanId = $this->positiveInteger($cropPlanId, 'Crop plan');
        $dosage = $this->amount(
            $treatmentData['dosage_used'] ?? null,
            'Treatment dosage',
            false
        );
        if ($dosage <= 0) {
            throw new InvalidArgumentException('Treatment dosage must be greater than zero.');
        }
        $treatmentNotes = $this->nullableString(
            $treatmentData['treatment_notes'] ?? null
        );
        $usageData = [
            'crop_plan_id' => $cropPlanId,
            'farm_input_id' => $treatmentData['treatment_used'] ?? null,
            'employee_id' => $treatmentData['treated_by'] ?? null,
            'farm_id' => $treatmentData['farm_id'] ?? null,
            'quantity_used' => $dosage,
            'usage_date' => $treatmentData['treatment_date'] ?? null,
            'application_method' => $treatmentData['application_method'] ?? null,
            'usage_notes' => 'Pest treatment #' . $pestId .
                ($treatmentNotes ? ': ' . $treatmentNotes : ''),
            'status' => 'used',
        ];

        $this->db->begin_transaction();
        try {
            $usage = $this->recordUsageWithinTransaction($usageData, $createdBy);
            $treatmentData['farm_input_usage_id'] = (int) $usage['id'];
            $treatment = (new FarmPestTreatment())->create($treatmentData);
            if (!$treatment) {
                throw new RuntimeException('Failed to record pest treatment.');
            }

            $this->db->commit();
            return $treatment;
        } catch (Throwable $error) {
            $this->db->rollback();
            throw $error;
        }
    }

    private function recordUsageWithinTransaction($data, $createdBy = null)
    {
        $inputId = $this->positiveInteger($data['farm_input_id'] ?? null, 'Farm input');
        $employeeId = $this->positiveInteger($data['employee_id'] ?? null, 'Employee');
        $farmId = $this->positiveInteger($data['farm_id'] ?? null, 'Farm');
        $cropPlanId = null;
        if (
            array_key_exists('crop_plan_id', $data) &&
            $data['crop_plan_id'] !== null &&
            $data['crop_plan_id'] !== ''
        ) {
            $cropPlanId = $this->positiveInteger($data['crop_plan_id'], 'Crop plan');
        }
        $quantity = $this->amount($data['quantity_used'] ?? null, 'Quantity used', false);
        $usageDate = $this->dateValue($data['usage_date'] ?? null);
        if (!$usageDate) {
            throw new InvalidArgumentException('Usage date is required.');
        }
        $applicationMethod = $this->nullableString($data['application_method'] ?? null);
        $usageNotes = $this->nullableString($data['usage_notes'] ?? null);
        $status = $this->nullableString($data['status'] ?? null) ?: 'used';
        $userId = $this->nullableInteger($createdBy);

        $input = $this->findInputForUpdate($inputId);
        if (!$input) {
            throw new InvalidArgumentException('Farm input not found.');
        }
        if ((int) $input['farm_id'] !== $farmId) {
            throw new InvalidArgumentException('Farm input does not belong to the selected farm.');
        }

        // Without a chosen batch, stock is taken from the earliest expiry first.
        $inputBatchId = $this->nullableInteger($data['input_batch_id'] ?? null);
        if ($inputBatchId !== null) {
            $this->requireInputBatch($inputBatchId, $inputId);
        }

        $before = (float) ($input['current_stock'] ?? 0);
        if ($quantity > $before) {
            throw new InvalidArgumentException('Quantity used exceeds available stock.');
        }
        $allocations = $this->removeFromBatches($inputId, $quantity, null, false, $inputBatchId);

        $usageStatement = $this->execute(
            'INSERT INTO `farm_input_usage`
                (`crop_plan_id`, `farm_input_id`, `employee_id`, `farm_id`,
                 `quantity_used`, `usage_date`,
                 `application_method`, `usage_notes`, `status`, `input_batch_id`)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            'iiiidssssi',
            [
                $cropPlanId,
                $inputId,
                $employeeId,
                $farmId,
                $quantity,
                $usageDate,
                $applicationMethod,
                $usageNotes,
                $status,
                $inputBatchId,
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

        return $this->execute(
            'SELECT * FROM `farm_input_usage` WHERE `id` = ?',
            'i',
            [$usageId]
        )->get_result()->fetch_assoc();
    }

    public function updateUsage($usageId, $data, $updatedBy = null)
    {
        $usageId = $this->positiveInteger($usageId, 'Input usage');
        $userId = $this->nullableInteger($updatedBy);

        $this->db->begin_transaction();
        try {
            $usage = $this->execute(
                'SELECT * FROM `farm_input_usage` WHERE `id` = ? FOR UPDATE',
                'i',
                [$usageId]
            )->get_result()->fetch_assoc();
            if (!$usage) {
                throw new InvalidArgumentException('Input usage not found.');
            }

            $inputId = $this->positiveInteger(
                $data['farm_input_id'] ?? $usage['farm_input_id'],
                'Farm input'
            );
            $employeeId = $this->positiveInteger(
                $data['employee_id'] ?? $usage['employee_id'],
                'Employee'
            );
            $farmId = $this->positiveInteger(
                $data['farm_id'] ?? $usage['farm_id'],
                'Farm'
            );
            $cropPlanValue = array_key_exists('crop_plan_id', $data)
                ? $data['crop_plan_id']
                : ($usage['crop_plan_id'] ?? null);
            $cropPlanId = $cropPlanValue === null || $cropPlanValue === ''
                ? null
                : $this->positiveInteger($cropPlanValue, 'Crop plan');
            $quantity = $this->amount(
                $data['quantity_used'] ?? $usage['quantity_used'],
                'Quantity used',
                false
            );
            $usageDate = $this->dateValue(
                $data['usage_date'] ?? $usage['usage_date']
            );
            if (!$usageDate) {
                throw new InvalidArgumentException('Usage date is required.');
            }
            $applicationMethod = $this->nullableString(
                array_key_exists('application_method', $data)
                    ? $data['application_method']
                    : $usage['application_method']
            );
            $usageNotes = $this->nullableString(
                array_key_exists('usage_notes', $data)
                    ? $data['usage_notes']
                    : $usage['usage_notes']
            );
            $status = $this->nullableString(
                array_key_exists('status', $data) ? $data['status'] : $usage['status']
            ) ?: 'used';

            $oldInputId = (int) $usage['farm_input_id'];
            $inputIds = array_values(array_unique([$oldInputId, $inputId]));
            sort($inputIds, SORT_NUMERIC);
            $lockedInputs = [];
            foreach ($inputIds as $lockedInputId) {
                $lockedInput = $this->findInputForUpdate($lockedInputId);
                if (!$lockedInput) {
                    throw new InvalidArgumentException('Farm input not found.');
                }
                $lockedInputs[$lockedInputId] = $lockedInput;
            }
            if ((int) $lockedInputs[$inputId]['farm_id'] !== $farmId) {
                throw new InvalidArgumentException(
                    'Farm input does not belong to the selected farm.'
                );
            }

            $oldInputBatchId = $this->nullableInteger($usage['input_batch_id'] ?? null);
            if (array_key_exists('input_batch_id', $data)) {
                $inputBatchId = $this->nullableInteger($data['input_batch_id']);
            } else {
                $inputBatchId = $oldInputId === $inputId ? $oldInputBatchId : null;
            }
            if ($inputBatchId !== null) {
                $this->requireInputBatch($inputBatchId, $inputId);
            }

            $oldQuantity = (float) $usage['quantity_used'];
            $requiresReallocation =
                $oldInputId !== $inputId ||
                $oldInputBatchId !== $inputBatchId ||
                abs($oldQuantity - $quantity) > 0.00001;
            $balances = [];
            foreach ($lockedInputs as $lockedInputId => $lockedInput) {
                $balances[$lockedInputId] = (float) ($lockedInput['current_stock'] ?? 0);
            }
            $restorations = [];

            if ($requiresReallocation) {
                $movementResult = $this->execute(
                    'SELECT `batch_id`, `quantity_delta`
                     FROM `farm_input_movements`
                     WHERE `reference_id` = ?
                       AND `movement_type` IN (\'stock_out\', \'usage\', \'usage_reversal\')
                     ORDER BY `id` ASC
                     FOR UPDATE',
                    'i',
                    [$usageId]
                )->get_result();
                $netByBatch = [];
                while ($movement = $movementResult->fetch_assoc()) {
                    $batchId = (int) $movement['batch_id'];
                    $netByBatch[$batchId] = ($netByBatch[$batchId] ?? 0) +
                        (float) $movement['quantity_delta'];
                }

                foreach ($netByBatch as $batchId => $netQuantity) {
                    if ($netQuantity < -0.00001) {
                        $restorations[(int) $batchId] = round(-$netQuantity, 2);
                    }
                }
                if (!$restorations && $requiresReallocation) {
                    throw new InvalidArgumentException(
                        'This usage predates the stock ledger and its quantity or input cannot be edited safely.'
                    );
                }
                if ($restorations && (
                    abs(
                        array_sum($restorations) - $oldQuantity
                    ) > 0.01
                )) {
                    throw new RuntimeException(
                        'Usage movement history does not match its recorded quantity.'
                    );
                }

                ksort($restorations, SORT_NUMERIC);
                foreach ($restorations as $batchId => $restoreQuantity) {
                    $batch = $this->execute(
                        'SELECT `farm_input_id`, `received_quantity`, `remaining_quantity`,
                                `unit_cost`, `input_cost_currency`
                         FROM `farm_input_batches`
                         WHERE `id` = ?
                         FOR UPDATE',
                        'i',
                        [$batchId]
                    )->get_result()->fetch_assoc();
                    if (!$batch || (int) $batch['farm_input_id'] !== $oldInputId) {
                        throw new RuntimeException(
                            'Usage history references an invalid stock batch.'
                        );
                    }

                    $remaining = round(
                        (float) $batch['remaining_quantity'] + $restoreQuantity,
                        2
                    );
                    if ($remaining > (float) $batch['received_quantity'] + 0.01) {
                        throw new RuntimeException(
                            'Restoring this usage would exceed its batch quantity.'
                        );
                    }
                    $this->execute(
                        'UPDATE `farm_input_batches`
                         SET `remaining_quantity` = ?
                         WHERE `id` = ?',
                        'di',
                        [$remaining, $batchId]
                    );

                    $before = $balances[$oldInputId];
                    $after = round($before + $restoreQuantity, 2);
                    $unitCost = $this->nullableAmount($batch['unit_cost']);
                    $this->insertMovement(
                        $oldInputId,
                        $batchId,
                        $usageId,
                        'usage_reversal',
                        $restoreQuantity,
                        $before,
                        $after,
                        $unitCost,
                        $unitCost === null
                            ? null
                            : round($restoreQuantity * $unitCost, 2),
                        $batch['input_cost_currency'],
                        (int) $usage['employee_id'],
                        $userId,
                        'Reversal for edited input usage'
                    );
                    $balances[$oldInputId] = $after;
                }
            }

            if ($requiresReallocation && $restorations) {
                if ($quantity > $balances[$inputId]) {
                    throw new InvalidArgumentException(
                        'Quantity used exceeds available stock.'
                    );
                }
                $allocations = $this->removeFromBatches($inputId, $quantity, null, false, $inputBatchId);
                foreach ($allocations as $allocation) {
                    $before = $balances[$inputId];
                    $after = round($before - $allocation['quantity'], 2);
                    $unitCost = $allocation['unit_cost'];
                    $this->insertMovement(
                        $inputId,
                        $allocation['batch_id'],
                        $usageId,
                        'stock_out',
                        -$allocation['quantity'],
                        $before,
                        $after,
                        $unitCost,
                        $unitCost === null
                            ? null
                            : round($allocation['quantity'] * $unitCost, 2),
                        $allocation['currency'],
                        $employeeId,
                        $userId,
                        $usageNotes ?: $applicationMethod
                    );
                    $balances[$inputId] = $after;
                }

                foreach ($balances as $affectedInputId => $balance) {
                    $this->execute(
                        'UPDATE `farm_inputs`
                         SET `current_stock` = ?, `updated_at` = CURRENT_TIMESTAMP
                         WHERE `id` = ?',
                        'di',
                        [$balance, $affectedInputId]
                    );
                }
            }

            $this->execute(
                'UPDATE `farm_input_usage`
                 SET `crop_plan_id` = ?, `farm_input_id` = ?, `employee_id` = ?,
                     `farm_id` = ?, `quantity_used` = ?, `usage_date` = ?,
                     `application_method` = ?, `usage_notes` = ?, `status` = ?,
                     `input_batch_id` = ?
                 WHERE `id` = ?',
                'iiiidssssii',
                [
                    $cropPlanId,
                    $inputId,
                    $employeeId,
                    $farmId,
                    $quantity,
                    $usageDate,
                    $applicationMethod,
                    $usageNotes,
                    $status,
                    $inputBatchId,
                    $usageId,
                ]
            );
            $updatedUsage = $this->execute(
                'SELECT * FROM `farm_input_usage` WHERE `id` = ?',
                'i',
                [$usageId]
            )->get_result()->fetch_assoc();

            $this->db->commit();
            return $updatedUsage;
        } catch (Throwable $error) {
            $this->db->rollback();
            throw $error;
        }
    }

    private function removeFromBatches($inputId, $quantity, $batchId = null, $expiredOnly = false, $inputBatchId = null)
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
        if ($inputBatchId !== null) {
            $sql .= ' AND `input_batch_id` = ?';
            $types .= 'i';
            $values[] = $inputBatchId;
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
            if ($batchId !== null || $inputBatchId !== null) {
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
        $notes,
        $inputBatchId = null
    ) {
        $statement = $this->execute(
            'INSERT INTO `farm_input_batches`
                (`farm_input_id`, `received_quantity`, `remaining_quantity`, `unit_cost`,
                 `input_cost_currency`, `supplier_name`, `supplier_contact`, `purchase_date`,
                 `expiry_date`, `storage_location`, `created_by`, `notes`, `input_batch_id`)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            'idddssssssisi',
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
                $inputBatchId,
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
