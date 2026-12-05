<?php

class FarmInputController extends BaseController
{
    private $farmInputModel;
    private $farmModel;

    public function __construct()
    {
        $this->farmInputModel = new FarmInput();
        $this->farmModel = new Farm();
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

        $payload = array_intersect_key($data, array_flip([
            'farm_id', 'input_name', 'input_type', 'input_quantity', 'input_unit',
            'supplier_name', 'supplier_contact', 'purchase_date', 'expiry_date',
            'initial_stock', 'current_stock', 'input_cost', 'input_cost_currency',
            'total_cost', 'storage_location'
        ]));
        $payload['farm_id'] = $farmId;
        $payload['input_name'] = trim($payload['input_name']);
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
        $payload = array_intersect_key($data, array_flip([
            'farm_id', 'input_name', 'input_type', 'input_quantity', 'input_unit',
            'supplier_name', 'supplier_contact', 'purchase_date', 'expiry_date',
            'initial_stock', 'current_stock', 'input_cost', 'input_cost_currency',
            'total_cost', 'storage_location'
        ]));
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
        if (!$this->farmInputModel->delete($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to delete farm input'], 500);
        }

        $this->jsonResponse(['success' => true, 'message' => 'Farm input deleted successfully']);
    }
}
