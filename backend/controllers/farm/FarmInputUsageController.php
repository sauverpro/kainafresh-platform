<?php

class FarmInputUsageController extends BaseController
{
    private $usageModel;
    private $farmInputModel;
    private $employeeModel;
    private $farmModel;

    public function __construct()
    {
        $this->usageModel = new FarmInputUsage();
        $this->farmInputModel = new FarmInput();
        $this->employeeModel = new EmployeeProfile();
        $this->farmModel = new Farm();
    }

    /**
     * GET /api/farm-input-usage
     */
    public function index()
    {
        $this->jsonResponse(['success' => true, 'data' => $this->usageModel->all()]);
    }

    /**
     * GET /api/farm-input-usage/{id}
     */
    public function show($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid usage ID'], 422);
        }
        $usage = $this->usageModel->find($id);
        if (!$usage) {
            $this->jsonResponse(['success' => false, 'message' => 'Input usage not found'], 404);
        }
        $this->jsonResponse(['success' => true, 'data' => $usage]);
    }

    /**
     * POST /api/farm-input-usage
     */
    public function store()
    {
        $data = $this->getRequestData();
        $validation = $this->validateRequired($data, [
            'farm_input_id', 'employee_id', 'farm_id', 'quantity_used', 'usage_date'
        ]);
        if ($validation) {
            $this->jsonResponse(['success' => false, 'message' => $validation], 422);
        }

        $references = [
            'farm_input_id' => [$this->farmInputModel, 'Farm input'],
            'employee_id' => [$this->employeeModel, 'Employee'],
            'farm_id' => [$this->farmModel, 'Farm'],
        ];
        foreach ($references as $field => [$model, $label]) {
            $referenceId = (int) $data[$field];
            if ($referenceId <= 0 || !$model->find($referenceId)) {
                $this->jsonResponse(['success' => false, 'message' => $label . ' not found'], 422);
            }
            $data[$field] = $referenceId;
        }

        $payload = array_intersect_key($data, array_flip([
            'farm_input_id', 'employee_id', 'farm_id', 'quantity_used',
            'usage_date', 'application_method', 'usage_notes', 'status'
        ]));
        $usage = $this->usageModel->create($payload);
        if (!$usage) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to create input usage'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Input usage created successfully',
            'data' => $usage
        ], 201);
    }

    /**
     * PUT /api/farm-input-usage/{id}
     */
    public function update($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid usage ID'], 422);
        }
        if (!$this->usageModel->find($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Input usage not found'], 404);
        }

        $data = $this->getRequestData();
        $payload = array_intersect_key($data, array_flip([
            'farm_input_id', 'employee_id', 'farm_id', 'quantity_used',
            'usage_date', 'application_method', 'usage_notes', 'status'
        ]));
        $references = [
            'farm_input_id' => [$this->farmInputModel, 'Farm input'],
            'employee_id' => [$this->employeeModel, 'Employee'],
            'farm_id' => [$this->farmModel, 'Farm'],
        ];
        foreach ($references as $field => [$model, $label]) {
            if (array_key_exists($field, $payload)) {
                $referenceId = (int) $payload[$field];
                if ($referenceId <= 0 || !$model->find($referenceId)) {
                    $this->jsonResponse(['success' => false, 'message' => $label . ' not found'], 422);
                }
                $payload[$field] = $referenceId;
            }
        }
        if (empty($payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'No data provided for update'], 422);
        }
        if (!$this->usageModel->update($id, $payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to update input usage'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Input usage updated successfully',
            'data' => $this->usageModel->find($id)
        ]);
    }

    /**
     * DELETE /api/farm-input-usage/{id}
     */
    public function delete($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid usage ID'], 422);
        }
        if (!$this->usageModel->find($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Input usage not found'], 404);
        }
        if (!$this->usageModel->delete($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to delete input usage'], 500);
        }

        $this->jsonResponse(['success' => true, 'message' => 'Input usage deleted successfully']);
    }
}
