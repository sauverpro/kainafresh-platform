<?php

class FarmPestTreatmentController extends BaseController
{
    private $treatmentModel;
    private $pestModel;
    private $employeeModel;
    private $farmInputModel;
    private $farmModel;
    private $cropPlanModel;
    private $cropZoneModel;
    private $stockService;

    public function __construct()
    {
        $this->treatmentModel = new FarmPestTreatment();
        $this->pestModel = new FarmPest();
        $this->employeeModel = new EmployeeProfile();
        $this->farmInputModel = new FarmInput();
        $this->farmModel = new Farm();
        $this->cropPlanModel = new CropPlan();
        $this->cropZoneModel = new CropZone();
        $this->stockService = new FarmInputStockService();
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
            'application_method', 'treatment_date', 'dosage_used', 'dosage_unit'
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
        $pest = $this->pestModel->find($data['farm_pest_id']);
        $input = $this->farmInputModel->find($data['treatment_used']);
        if ((int) $pest['farm_id'] !== (int) $data['farm_id']) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Pest record does not belong to the selected farm'
            ], 422);
        }
        if ((int) $input['farm_id'] !== (int) $data['farm_id']) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Treatment input does not belong to the selected farm'
            ], 422);
        }
        $inputUnit = trim((string) ($input['input_unit'] ?? ''));
        $dosageUnit = trim((string) $data['dosage_unit']);
        if ($inputUnit === '' || strcasecmp($inputUnit, $dosageUnit) !== 0) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Treatment dosage unit must match the farm input unit'
            ], 422);
        }

        $payload = array_intersect_key($data, array_flip([
            'farm_pest_id', 'treated_by', 'treatment_used', 'farm_id',
            'application_method', 'treatment_date', 'treatment_notes',
            'dosage_used', 'dosage_unit', 'treatment_effectiveness',
            'treatment_cost', 'weather_conditions', 'next_treatment_date', 'status'
        ]));
        if (empty($pest['crop_plan_id'])) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'The pest record must be linked to a crop plan before treatment.'
            ], 422);
        }
        $cropPlan = $this->cropPlanModel->find((int) $pest['crop_plan_id']);
        $cropZone = $cropPlan
            ? $this->cropZoneModel->find((int) $cropPlan['crop_zone_id'])
            : null;
        if (
            !$cropPlan ||
            !$cropZone ||
            (int) $cropPlan['crop_zone_id'] !== (int) $pest['crop_zone_id'] ||
            (int) $cropZone['farm_id'] !== (int) $data['farm_id']
        ) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Pest record must be linked to a crop plan and crop zone on the selected farm.'
            ], 422);
        }
        try {
            $treatment = $this->stockService->recordPestTreatment(
                $payload,
                (int) $pest['crop_plan_id'],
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
        $existingTreatment = $this->treatmentModel->find($id);
        if (!$existingTreatment) {
            $this->jsonResponse(['success' => false, 'message' => 'Pest treatment not found'], 404);
        }
        if (!empty($existingTreatment['farm_input_usage_id'])) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Treatments linked to stock usage cannot be edited; record a correction instead.'
            ], 409);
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
        $farmId = (int) ($payload['farm_id'] ?? $existingTreatment['farm_id']);
        $pestId = (int) ($payload['farm_pest_id'] ?? $existingTreatment['farm_pest_id']);
        $inputId = (int) ($payload['treatment_used'] ?? $existingTreatment['treatment_used']);
        $pest = $this->pestModel->find($pestId);
        $input = $this->farmInputModel->find($inputId);
        if (!$pest || (int) $pest['farm_id'] !== $farmId) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Pest record does not belong to the selected farm'
            ], 422);
        }
        if (!$input || (int) $input['farm_id'] !== $farmId) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Treatment input does not belong to the selected farm'
            ], 422);
        }
        $dosageUnit = trim((string) (
            $payload['dosage_unit'] ?? $existingTreatment['dosage_unit'] ?? ''
        ));
        $inputUnit = trim((string) ($input['input_unit'] ?? ''));
        if (
            $dosageUnit !== '' &&
            $inputUnit !== '' &&
            strcasecmp($inputUnit, $dosageUnit) !== 0
        ) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Treatment dosage unit must match the farm input unit'
            ], 422);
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
        $treatment = $this->treatmentModel->find($id);
        if (!$treatment) {
            $this->jsonResponse(['success' => false, 'message' => 'Pest treatment not found'], 404);
        }
        if (!empty($treatment['farm_input_usage_id'])) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Treatments linked to stock usage cannot be deleted.'
            ], 409);
        }
        if (!$this->treatmentModel->delete($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to delete pest treatment'], 500);
        }

        $this->jsonResponse(['success' => true, 'message' => 'Pest treatment deleted successfully']);
    }
}
