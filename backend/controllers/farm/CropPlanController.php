<?php

class CropPlanController extends BaseController
{
    private $cropPlanModel;
    private $cropZoneModel;

    public function __construct()
    {
        $this->cropPlanModel = new CropPlan();
        $this->cropZoneModel = new CropZone();
    }

    /**
     * GET /api/crop-plans
     */
    public function index()
    {
        $this->jsonResponse(['success' => true, 'data' => $this->cropPlanModel->all()]);
    }

    /**
     * GET /api/crop-plans/{id}
     */
    public function show($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid crop plan ID'], 422);
        }

        $cropPlan = $this->cropPlanModel->find($id);
        if (!$cropPlan) {
            $this->jsonResponse(['success' => false, 'message' => 'Crop plan not found'], 404);
        }

        $this->jsonResponse(['success' => true, 'data' => $cropPlan]);
    }

    /**
     * POST /api/crop-plans
     */
    public function store()
    {
        $data = $this->getRequestData();
        $validation = $this->validateRequired(
            $data,
            ['crop_zone_id', 'crop_name', 'season', 'yield_unit']
        );
        if ($validation) {
            $this->jsonResponse(['success' => false, 'message' => $validation], 422);
        }

        $cropZoneId = (int) $data['crop_zone_id'];
        if ($cropZoneId <= 0 || !$this->cropZoneModel->find($cropZoneId)) {
            $this->jsonResponse(['success' => false, 'message' => 'Crop zone not found'], 422);
        }

        $payload = array_intersect_key($data, array_flip([
            'crop_zone_id', 'crop_name', 'crop_variety', 'planting_date',
            'harvest_date', 'expected_yield', 'yield_unit', 'season', 'year', 'status'
        ]));
        $payload['crop_zone_id'] = $cropZoneId;
        $payload['crop_name'] = trim($payload['crop_name']);
        $payload['season'] = trim((string) $payload['season']);
        $payload['yield_unit'] = trim((string) $payload['yield_unit']);
        if ($payload['crop_name'] === '' || $payload['season'] === '' || $payload['yield_unit'] === '') {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Crop name, season, and yield unit are required'
            ], 422);
        }
        $cropPlan = $this->cropPlanModel->create($payload);

        if (!$cropPlan) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to create crop plan'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Crop plan created successfully',
            'data' => $cropPlan
        ], 201);
    }

    /**
     * PUT /api/crop-plans/{id}
     */
    public function update($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid crop plan ID'], 422);
        }
        $existingPlan = $this->cropPlanModel->find($id);
        if (!$existingPlan) {
            $this->jsonResponse(['success' => false, 'message' => 'Crop plan not found'], 404);
        }

        $data = $this->getRequestData();
        $payload = array_intersect_key($data, array_flip([
            'crop_zone_id', 'crop_name', 'crop_variety', 'planting_date',
            'harvest_date', 'expected_yield', 'yield_unit', 'season', 'year', 'status'
        ]));

        if (array_key_exists('crop_zone_id', $payload)) {
            $cropZoneId = (int) $payload['crop_zone_id'];
            $newZone = $cropZoneId > 0
                ? $this->cropZoneModel->find($cropZoneId)
                : null;
            if (!$newZone) {
                $this->jsonResponse(['success' => false, 'message' => 'Crop zone not found'], 422);
            }
            $currentZone = $this->cropZoneModel->find(
                (int) $existingPlan['crop_zone_id']
            );
            if (
                $currentZone &&
                (int) $currentZone['farm_id'] !== (int) $newZone['farm_id']
            ) {
                $db = Database::getInstance();
                $usageStatement = $db->prepare(
                    'SELECT `id` FROM `farm_input_usage`
                     WHERE `crop_plan_id` = ? LIMIT 1'
                );
                $usageStatement->bind_param('i', $id);
                $usageStatement->execute();
                if ($usageStatement->get_result()->fetch_assoc()) {
                    $this->jsonResponse([
                        'success' => false,
                        'message' => 'A crop plan with input usage cannot be moved to another farm.'
                    ], 409);
                }
                $pestStatement = $db->prepare(
                    'SELECT `id` FROM `farm_pests`
                     WHERE `crop_plan_id` = ? LIMIT 1'
                );
                $pestStatement->bind_param('i', $id);
                $pestStatement->execute();
                if ($pestStatement->get_result()->fetch_assoc()) {
                    $this->jsonResponse([
                        'success' => false,
                        'message' => 'A crop plan with pest records cannot be moved to another farm.'
                    ], 409);
                }
            }
            $payload['crop_zone_id'] = $cropZoneId;
        }
        if (array_key_exists('crop_name', $payload)) {
            $payload['crop_name'] = trim((string) $payload['crop_name']);
            if ($payload['crop_name'] === '') {
                $this->jsonResponse(['success' => false, 'message' => 'Crop name cannot be empty'], 422);
            }
        }
        foreach (['season', 'yield_unit'] as $requiredField) {
            if (array_key_exists($requiredField, $payload)) {
                $payload[$requiredField] = trim((string) $payload[$requiredField]);
                if ($payload[$requiredField] === '') {
                    $this->jsonResponse([
                        'success' => false,
                        'message' => ucfirst(str_replace('_', ' ', $requiredField)) . ' cannot be empty'
                    ], 422);
                }
            }
        }
        if (empty($payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'No data provided for update'], 422);
        }
        if (!$this->cropPlanModel->update($id, $payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to update crop plan'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Crop plan updated successfully',
            'data' => $this->cropPlanModel->find($id)
        ]);
    }

    /**
     * DELETE /api/crop-plans/{id}
     */
    public function delete($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid crop plan ID'], 422);
        }
        if (!$this->cropPlanModel->find($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Crop plan not found'], 404);
        }
        $db = Database::getInstance();
        foreach ([
            ['table' => 'havests', 'message' => 'Crop plans with harvest records cannot be deleted.'],
            ['table' => 'farm_input_usage', 'message' => 'Crop plans with input usage cannot be deleted.'],
            ['table' => 'farm_pests', 'message' => 'Crop plans with pest records cannot be deleted.'],
        ] as $linkedTable) {
            $statement = $db->prepare(
                'SELECT `id` FROM `' . $linkedTable['table'] . '` WHERE `crop_plan_id` = ? LIMIT 1'
            );
            $statement->bind_param('i', $id);
            $statement->execute();
            if ($statement->get_result()->fetch_assoc()) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => $linkedTable['message']
                ], 409);
            }
        }
        if (!$this->cropPlanModel->delete($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to delete crop plan'], 500);
        }

        $this->jsonResponse(['success' => true, 'message' => 'Crop plan deleted successfully']);
    }
}
