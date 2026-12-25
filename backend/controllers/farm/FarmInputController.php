<?php

class FarmInputController extends BaseController
{
    private $farmInputModel;
    private $farmModel;
    private $stockService;

    public function __construct()
    {
        $this->farmInputModel = new FarmInput();
        $this->farmModel = new Farm();
        $this->stockService = new FarmInputStockService();
    }

    /**
     * GET /api/farm-inputs
     */
    public function index()
    {
        $this->jsonResponse(['success' => true, 'data' => $this->farmInputModel->all()]);
    }

    /**
     * GET /api/farm-inputs/{id}
     */
    public function show($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid farm input ID'], 422);
        }
        $farmInput = $this->farmInputModel->find($id);
        if (!$farmInput) {
            $this->jsonResponse(['success' => false, 'message' => 'Farm input not found'], 404);
        }
        $this->jsonResponse(['success' => true, 'data' => $farmInput]);
    }

    /**
     * POST /api/farm-inputs
     */
    public function store()
    {
        $data = $this->getRequestData();
        $validation = $this->validateRequired($data, ['farm_id', 'input_name']);
        if ($validation) {
            $this->jsonResponse(['success' => false, 'message' => $validation], 422);
        }

        $farmId = (int) $data['farm_id'];
        if ($farmId <= 0 || !$this->farmModel->find($farmId)) {
            $this->jsonResponse(['success' => false, 'message' => 'Farm not found'], 422);
        }

        foreach (['input_quantity', 'initial_stock', 'current_stock', 'total_cost'] as $stockField) {
            if (
                isset($data[$stockField]) &&
                is_numeric($data[$stockField]) &&
                (float) $data[$stockField] != 0
            ) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Use the stock receipt endpoint to add inventory.'
                ], 422);
            }
        }

        $payload = array_intersect_key($data, array_flip([
            'farm_id', 'input_name', 'input_type', 'input_unit',
            'supplier_name', 'supplier_contact', 'purchase_date', 'expiry_date',
            'minimum_stock', 'input_cost', 'input_cost_currency', 'storage_location'
        ]));
        $this->validateMinimumStock($payload);
        $payload['farm_id'] = $farmId;
        $payload['input_name'] = trim($payload['input_name']);
        $payload['input_quantity'] = 0;
        $payload['initial_stock'] = 0;
        $payload['current_stock'] = 0;
        $payload['total_cost'] = 0;
        if ($payload['input_name'] === '') {
            $this->jsonResponse(['success' => false, 'message' => 'Input name is required'], 422);
        }
        $farmInput = $this->farmInputModel->create($payload);
        if (!$farmInput) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to create farm input'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Farm input created successfully',
            'data' => $farmInput
        ], 201);
    }

    /**
     * POST /api/farm-inputs/receipts
     */
    public function receive()
    {
        $data = $this->getRequestData();
        try {
            $receipt = $this->stockService->receive(
                $data,
                $this->getAuthenticatedUserId()
            );
        } catch (InvalidArgumentException $error) {
            $this->jsonResponse([
                'success' => false,
                'message' => $error->getMessage()
            ], 422);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Stock receipt recorded successfully',
            'data' => [
                'input' => $receipt['input'],
                'batch' => $receipt['batch']
            ]
        ], 201);
    }

    /**
     * POST /api/farm-inputs/{id}/adjustments
     */
    public function adjust($id)
    {
        $data = $this->getRequestData();
        try {
            $input = $this->stockService->adjust(
                $id,
                $data['adjustment_type'] ?? null,
                $data['quantity'] ?? null,
                $data['batch_id'] ?? null,
                $data['minimum_stock'] ?? null,
                $data['notes'] ?? null,
                $this->getAuthenticatedUserId()
            );
        } catch (InvalidArgumentException $error) {
            $this->jsonResponse([
                'success' => false,
                'message' => $error->getMessage()
            ], 422);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Stock adjustment recorded successfully',
            'data' => $input
        ]);
    }

    /**
     * PUT /api/farm-inputs/{id}
     */
    public function update($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid farm input ID'], 422);
        }
        if (!$this->farmInputModel->find($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Farm input not found'], 404);
        }

        $data = $this->getRequestData();
        foreach (['input_quantity', 'initial_stock', 'current_stock', 'total_cost'] as $stockField) {
            if (array_key_exists($stockField, $data)) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Use a stock receipt or adjustment endpoint to change inventory.'
                ], 422);
            }
        }
        $payload = array_intersect_key($data, array_flip([
            'farm_id', 'input_name', 'input_type', 'input_unit',
            'supplier_name', 'supplier_contact', 'purchase_date', 'expiry_date',
            'minimum_stock', 'input_cost', 'input_cost_currency', 'storage_location'
        ]));
        $this->validateMinimumStock($payload);
        if (array_key_exists('farm_id', $payload)) {
            $farmId = (int) $payload['farm_id'];
            if ($farmId <= 0 || !$this->farmModel->find($farmId)) {
                $this->jsonResponse(['success' => false, 'message' => 'Farm not found'], 422);
            }
            $payload['farm_id'] = $farmId;
        }
        if (array_key_exists('input_name', $payload)) {
            $payload['input_name'] = trim((string) $payload['input_name']);
            if ($payload['input_name'] === '') {
                $this->jsonResponse(['success' => false, 'message' => 'Input name cannot be empty'], 422);
            }
        }
        if (empty($payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'No data provided for update'], 422);
        }
        if (!$this->farmInputModel->update($id, $payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to update farm input'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Farm input updated successfully',
            'data' => $this->farmInputModel->find($id)
        ]);
    }

    /**
     * DELETE /api/farm-inputs/{id}
     */
    public function delete($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid farm input ID'], 422);
        }
        if (!$this->farmInputModel->find($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Farm input not found'], 404);
        }
        $db = Database::getInstance();
        $historyStatement = $db->prepare(
            'SELECT `id` FROM `farm_input_movements` WHERE `farm_input_id` = ? LIMIT 1'
        );
        $historyStatement->bind_param('i', $id);
        $historyStatement->execute();
        if ($historyStatement->get_result()->fetch_assoc()) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Farm inputs with stock history cannot be deleted.'
            ], 409);
        }
        $usageStatement = $db->prepare(
            'SELECT `id` FROM `farm_input_usage` WHERE `farm_input_id` = ? LIMIT 1'
        );
        $usageStatement->bind_param('i', $id);
        $usageStatement->execute();
        if ($usageStatement->get_result()->fetch_assoc()) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Farm inputs with usage records cannot be deleted.'
            ], 409);
        }
        if ((new InputBatch())->existsForInput($id)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Farm inputs with batches cannot be deleted.'
            ], 409);
        }
        if (!$this->farmInputModel->delete($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to delete farm input'], 500);
        }

        $this->jsonResponse(['success' => true, 'message' => 'Farm input deleted successfully']);
    }

    private function validateMinimumStock($payload)
    {
        if (
            array_key_exists('minimum_stock', $payload) &&
            (!is_numeric($payload['minimum_stock']) || (float) $payload['minimum_stock'] < 0)
        ) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Minimum stock must be a non-negative number'
            ], 422);
        }
    }
}
