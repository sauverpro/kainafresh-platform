<?php

/**
 * Compost made on the farm: the pile, its daily or weekly logs, and the harvest
 * that adds it to input stock under its batch ID.
 */
class CompostBatchController extends FarmFinanceController
{
    private const MATERIALS = [
        'Dry leaves', 'Green leaves', 'Manure', 'Paper', 'Woody materials', 'Eggshells',
    ];

    private $compostModel;
    private $logModel;
    private $batchModel;
    private $inputModel;
    private $stockService;

    public function __construct()
    {
        parent::__construct();
        $this->compostModel = new CompostBatch();
        $this->logModel = new CompostLog();
        $this->batchModel = new InputBatch();
        $this->inputModel = new FarmInput();
        $this->stockService = new FarmInputStockService();
    }

    /**
     * GET /api/compost-batches
     */
    public function index()
    {
        $this->requireStaff();
        $this->jsonResponse(['success' => true, 'data' => $this->compostModel->withDetails()]);
    }

    /**
     * POST /api/compost-batches
     */
    public function store()
    {
        $this->requireStaff();
        $data = $this->getRequestData();
        $farmId = $this->requireFarm($data['farm_id'] ?? 0);
        $details = $this->validatedDetails($data);

        $this->transaction(function () use ($data, $farmId, $details) {
            $input = $this->stockService->findOrCreateCompostInput(
                $farmId,
                $data['input_name'] ?? null,
                $data['input_unit'] ?? null
            );
            $this->ensureCodeIsFree((int) $input['id'], $details['code']);
            $batch = $this->batchModel->create([
                'farm_input_id' => (int) $input['id'],
                'batch_code' => $details['code'],
                'created_by' => $this->getAuthenticatedUserId(),
            ]);
            $compost = $this->compostModel->create(
                ['input_batch_id' => (int) $batch['id']] + $details['pile']
            );
            $this->compostModel->replaceFeedstocks((int) $compost['id'], $details['feedstocks']);

            return (int) $compost['id'];
        }, 'Compost batch started successfully', 201);
    }

    /**
     * PUT /api/compost-batches/{id}
     */
    public function update($id)
    {
        $this->requireStaff();
        $details = $this->validatedDetails($this->getRequestData());

        $this->transaction(function () use ($id, $details) {
            $compost = $this->openBatch($id);
            $firstLog = $this->compostModel->logSummary((int) $compost['id'])['first_date'];
            if ($firstLog && $details['pile']['start_date'] > $firstLog) {
                throw new InvalidArgumentException("Start date cannot be after the first log ($firstLog).");
            }
            $batch = $this->batchModel->find((int) $compost['input_batch_id']);
            $this->ensureCodeIsFree((int) $batch['farm_input_id'], $details['code'], (int) $batch['id']);
            $this->batchModel->update((int) $batch['id'], ['batch_code' => $details['code']]);
            $this->compostModel->update((int) $compost['id'], $details['pile']);
            $this->compostModel->replaceFeedstocks((int) $compost['id'], $details['feedstocks']);

            return (int) $compost['id'];
        }, 'Compost batch updated successfully');
    }

    /**
     * DELETE /api/compost-batches/{id}
     */
    public function delete($id)
    {
        $this->requireStaff();
        $this->transaction(function () use ($id) {
            $compost = $this->openBatch($id);
            $this->compostModel->delete((int) $compost['id']);
            $this->batchModel->delete((int) $compost['input_batch_id']);

            return null;
        }, 'Compost batch deleted successfully');
    }

    /**
     * POST /api/compost-batches/{id}/logs
     */
    public function addLog($id)
    {
        $this->requireStaff();
        $data = $this->getRequestData();
        $date = $this->pastDate($data['log_date'] ?? null, 'log');
        $temperature = $this->reading($data['temperature'] ?? null, 'Temperature', -20, 100);
        $moisture = $this->reading($data['moisture'] ?? null, 'Moisture', 0, 100);
        $turned = filter_var($data['turned'] ?? false, FILTER_VALIDATE_BOOLEAN);
        if ($temperature === null && $moisture === null && !$turned) {
            $this->reject('Enter a temperature or moisture reading, or mark the pile as turned.');
        }

        $this->transaction(function () use ($id, $data, $date, $temperature, $moisture, $turned) {
            $compost = $this->openBatch($id);
            if ($date < $compost['start_date']) {
                throw new InvalidArgumentException('Log date cannot be before composting started.');
            }
            $this->logModel->create([
                'compost_batch_id' => (int) $compost['id'],
                'log_date' => $date,
                'temperature' => $temperature,
                'moisture' => $moisture,
                'turned' => $turned ? 1 : 0,
                'notes' => $this->optionalText($data['notes'] ?? null),
            ]);

            return (int) $compost['id'];
        }, 'Compost log saved successfully', 201);
    }

    /**
     * DELETE /api/compost-logs/{id}
     */
    public function deleteLog($id)
    {
        $this->requireStaff();
        $this->transaction(function () use ($id) {
            $log = $this->logModel->find((int) $id);
            if (!$log) {
                throw new InvalidArgumentException('Compost log not found.');
            }
            $compost = $this->openBatch($log['compost_batch_id']);
            $this->logModel->delete((int) $log['id']);

            return (int) $compost['id'];
        }, 'Compost log deleted successfully');
    }

    /**
     * POST /api/compost-batches/{id}/harvest
     *
     * Closes the pile and receives its compost into input stock.
     */
    public function harvest($id)
    {
        $this->requireStaff();
        $data = $this->getRequestData();
        $this->transaction(function () use ($id, $data) {
            $compost = $this->openBatch($id);
            $this->stockService->harvestCompost($compost, $data, $this->getAuthenticatedUserId());

            return (int) $compost['id'];
        }, 'Compost harvested and added to stock');
    }

    private function validatedDetails($data)
    {
        $code = trim((string) ($data['batch_code'] ?? ''));
        if ($code === '' || mb_strlen($code) > 100) {
            $this->reject('Enter a compost batch ID of 100 characters or fewer.');
        }

        $pile = [
            'start_date' => $this->pastDate($data['start_date'] ?? null, 'composting start'),
            'notes' => $this->optionalText($data['notes'] ?? null),
        ];
        foreach (['pile_length', 'pile_width', 'pile_height'] as $field) {
            $value = $data[$field] ?? null;
            if (!$this->isPositiveAmount($value) || round((float) $value, 2) <= 0 || (float) $value > 10000) {
                $this->reject('Pile length, width, and height must be greater than zero.');
            }
            $pile[$field] = round((float) $value, 2);
        }

        $feedstocks = [];
        $entries = is_array($data['feedstocks'] ?? null) ? $data['feedstocks'] : [];
        foreach ($entries as $entry) {
            $material = is_array($entry) ? ($entry['material'] ?? null) : null;
            $quantity = is_array($entry) ? ($entry['quantity_kg'] ?? null) : null;
            if (!in_array($material, self::MATERIALS, true) || isset($feedstocks[$material])) {
                $this->reject('Choose each feedstock from the list once.');
            }
            if (!$this->isPositiveAmount($quantity) || round((float) $quantity, 2) <= 0 || (float) $quantity > 99999999) {
                $this->reject("Enter the quantity of $material in kilograms.");
            }
            $feedstocks[$material] = round((float) $quantity, 2);
        }
        if (!$feedstocks) {
            $this->reject('Add at least one feedstock with its quantity.');
        }

        return ['code' => $code, 'pile' => $pile, 'feedstocks' => $feedstocks];
    }

    private function pastDate($value, $label)
    {
        // One day of allowance covers users ahead of the server's time zone.
        if (!$this->isValidDate($value) || $value > date('Y-m-d', strtotime('+1 day'))) {
            $this->reject("Enter a valid $label date that is not in the future.");
        }

        return $value;
    }

    private function reading($value, $label, $minimum, $maximum)
    {
        if ($value === null || $value === '') {
            return null;
        }
        if (!is_numeric($value) || (float) $value < $minimum || (float) $value > $maximum) {
            $this->reject("$label must be between $minimum and $maximum.");
        }

        return round((float) $value, 2);
    }

    /** Locks a pile that has not been harvested yet. */
    private function openBatch($id)
    {
        $compost = $this->compostModel->lock((int) $id);
        if (!$compost) {
            throw new InvalidArgumentException('Compost batch not found.');
        }
        if ($compost['harvested_at'] !== null) {
            throw new InvalidArgumentException('This compost batch is already harvested and cannot be changed.');
        }

        return $compost;
    }

    private function ensureCodeIsFree($farmInputId, $code, $exceptId = 0)
    {
        $existing = $this->batchModel->findByCode($farmInputId, $code);
        if ($existing && (int) $existing['id'] !== $exceptId) {
            throw new InvalidArgumentException("Batch ID $code is already used for this input.");
        }
    }

    /** Runs $work, which returns the compost batch to send back, or null. */
    private function transaction($work, $message, $status = 200)
    {
        $connection = Database::getInstance()->getConnection();
        $connection->begin_transaction();
        try {
            $id = $work();
            $connection->commit();
        } catch (InvalidArgumentException $error) {
            $connection->rollback();
            $this->reject($error->getMessage());
        } catch (Throwable $error) {
            $connection->rollback();
            throw $error;
        }

        $this->jsonResponse([
            'success' => true,
            'message' => $message,
            'data' => $id === null ? null : $this->compostModel->withDetails($id)[0],
        ], $status);
    }

    private function requireStaff()
    {
        $user = (new User())->findByUserId($this->getAuthenticatedUserId());
        if (!$user || !in_array($user['role'], ['admin', 'sales_manager'], true)) {
            $this->jsonResponse(['success' => false, 'message' => 'Unauthorized access.'], 403);
        }
    }

    private function reject($message)
    {
        $this->jsonResponse(['success' => false, 'message' => $message], 422);
    }
}
