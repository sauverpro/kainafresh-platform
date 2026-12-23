<?php

class FarmInputUsageController extends BaseController
{
    private $usageModel;
    private $farmInputModel;
    private $employeeModel;
    private $farmModel;
    private $cropPlanModel;
    private $cropZoneModel;
    private $stockService;

    public function __construct()
    {
        $this->usageModel = new FarmInputUsage();
        $this->farmInputModel = new FarmInput();
        $this->employeeModel = new EmployeeProfile();
        $this->farmModel = new Farm();
        $this->cropPlanModel = new CropPlan();
        $this->cropZoneModel = new CropZone();
        $this->stockService = new FarmInputStockService();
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
        if (!empty($data['crop_plan_id'])) {
            $data['crop_plan_id'] = (int) $data['crop_plan_id'];
            $this->validateCropPlanFarm($data['crop_plan_id'], $data['farm_id']);
        }

        $payload = array_intersect_key($data, array_flip([
            'crop_plan_id', 'farm_input_id', 'employee_id', 'farm_id',
            'quantity_used', 'usage_date', 'application_method',
            'usage_notes', 'status'
        ]));
        try {
            $usage = $this->stockService->recordUsage(
                $payload,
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
        $existingUsage = $this->usageModel->find($id);
        if (!$existingUsage) {
            $this->jsonResponse(['success' => false, 'message' => 'Input usage not found'], 404);
        }
        $db = Database::getInstance();
        $treatmentStatement = $db->prepare(
            'SELECT `id` FROM `farm_pest_treatments`
             WHERE `farm_input_usage_id` = ? LIMIT 1'
        );
        $treatmentStatement->bind_param('i', $id);
        $treatmentStatement->execute();
        if ($treatmentStatement->get_result()->fetch_assoc()) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Usage linked to a pest treatment must be corrected through pest treatment management.'
            ], 409);
        }

        $data = $this->getRequestData();
        $payload = array_intersect_key($data, array_flip([
            'crop_plan_id', 'farm_input_id', 'employee_id', 'farm_id',
            'quantity_used', 'usage_date', 'application_method',
            'usage_notes', 'status'
        ]));
        $references = [
            'farm_input_id' => [$this->farmInputModel, 'Farm input'],
            'employee_id' => [$this->employeeModel, 'Employee'],
            'farm_id' => [$this->farmModel, 'Farm'],
        ];
        foreach ($references as $field => [$model, $label]) {
            if (!array_key_exists($field, $payload)) {
                continue;
            }
            $referenceId = (int) $payload[$field];
            if ($referenceId <= 0 || !$model->find($referenceId)) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => $label . ' not found'
                ], 422);
            }
            $payload[$field] = $referenceId;
        }
        $targetCropPlanId = array_key_exists('crop_plan_id', $payload)
            ? $payload['crop_plan_id']
            : ($existingUsage['crop_plan_id'] ?? null);
        if ($targetCropPlanId === null || $targetCropPlanId === '') {
            if (array_key_exists('crop_plan_id', $payload)) {
                $payload['crop_plan_id'] = null;
            }
        } else {
            $targetCropPlanId = (int) $targetCropPlanId;
            if (array_key_exists('crop_plan_id', $payload)) {
                $payload['crop_plan_id'] = $targetCropPlanId;
            }
            $targetFarmId = (int) ($payload['farm_id'] ?? $existingUsage['farm_id']);
            $this->validateCropPlanFarm($targetCropPlanId, $targetFarmId);
        }
        if (empty($payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'No data provided for update'], 422);
        }
        try {
            $usage = $this->stockService->updateUsage(
                $id,
                $payload,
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
            'message' => 'Input usage updated successfully',
            'data' => $usage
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
        $this->jsonResponse([
            'success' => false,
            'message' => 'Usage stock movements cannot be deleted; record a correction as a stock adjustment.'
        ], 409);
    }

    private function validateCropPlanFarm($cropPlanId, $farmId)
    {
        $cropPlan = $this->cropPlanModel->find($cropPlanId);
        $cropZone = $cropPlan
            ? $this->cropZoneModel->find((int) $cropPlan['crop_zone_id'])
            : null;
        if (!$cropPlan || !$cropZone) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Crop plan not found'
            ], 422);
        }
        if ((int) $cropZone['farm_id'] !== (int) $farmId) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Crop plan does not belong to the selected farm'
            ], 422);
        }
    }
}
