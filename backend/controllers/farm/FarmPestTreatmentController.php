<?php

class FarmPestTreatmentController extends BaseController
{
    private $treatmentModel;
    private $pestModel;
    private $employeeModel;
    private $farmInputModel;
    private $farmModel;

    public function __construct()
    {
        $this->treatmentModel = new FarmPestTreatment();
        $this->pestModel = new FarmPest();
        $this->employeeModel = new EmployeeProfile();
        $this->farmInputModel = new FarmInput();
        $this->farmModel = new Farm();
    }

    /**
     * GET /api/farm-pest-treatments
     */
    public function index()
    {
        $this->jsonResponse(['success' => true, 'data' => $this->treatmentModel->all()]);
    }

    /**
     * GET /api/farm-pest-treatments/{id}
     */
    public function show($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid treatment ID'], 422);
        }
        $treatment = $this->treatmentModel->find($id);
        if (!$treatment) {
            $this->jsonResponse(['success' => false, 'message' => 'Pest treatment not found'], 404);
        }
        $this->jsonResponse(['success' => true, 'data' => $treatment]);
    }

    /**
     * POST /api/farm-pest-treatments
     */
    public function store()
    {
        $data = $this->getRequestData();
        $validation = $this->validateRequired($data, [
            'farm_pest_id', 'treated_by', 'treatment_used', 'farm_id',
            'application_method', 'treatment_date'
        ]);
        if ($validation) {
            $this->jsonResponse(['success' => false, 'message' => $validation], 422);
        }

        $references = [
            'farm_pest_id' => [$this->pestModel, 'Pest record'],
            'treated_by' => [$this->employeeModel, 'Employee'],
            'treatment_used' => [$this->farmInputModel, 'Farm input'],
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
            'farm_pest_id', 'treated_by', 'treatment_used', 'farm_id',
            'application_method', 'treatment_date', 'treatment_notes',
            'dosage_used', 'dosage_unit', 'treatment_effectiveness',
            'treatment_cost', 'weather_conditions', 'next_treatment_date', 'status'
        ]));
        $treatment = $this->treatmentModel->create($payload);
        if (!$treatment) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to create pest treatment'], 500);
        }
        $this->jsonResponse([
            'success' => true,
            'message' => 'Pest treatment created successfully',
            'data' => $treatment
        ], 201);
    }

    /**
     * PUT /api/farm-pest-treatments/{id}
     */
    public function update($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid treatment ID'], 422);
        }
        if (!$this->treatmentModel->find($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Pest treatment not found'], 404);
        }

        $data = $this->getRequestData();
        $payload = array_intersect_key($data, array_flip([
            'farm_pest_id', 'treated_by', 'treatment_used', 'farm_id',
            'application_method', 'treatment_date', 'treatment_notes',
            'dosage_used', 'dosage_unit', 'treatment_effectiveness',
            'treatment_cost', 'weather_conditions', 'next_treatment_date', 'status'
        ]));
        $references = [
            'farm_pest_id' => [$this->pestModel, 'Pest record'],
            'treated_by' => [$this->employeeModel, 'Employee'],
            'treatment_used' => [$this->farmInputModel, 'Farm input'],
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
        if (!$this->treatmentModel->update($id, $payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to update pest treatment'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Pest treatment updated successfully',
            'data' => $this->treatmentModel->find($id)
        ]);
    }

    /**
     * DELETE /api/farm-pest-treatments/{id}
     */
    public function delete($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid treatment ID'], 422);
        }
        if (!$this->treatmentModel->find($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Pest treatment not found'], 404);
        }
        if (!$this->treatmentModel->delete($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to delete pest treatment'], 500);
        }

        $this->jsonResponse(['success' => true, 'message' => 'Pest treatment deleted successfully']);
    }
}
