<?php

class FarmPestController extends BaseController
{
    private $farmPestModel;
    private $farmModel;
    private $cropZoneModel;
    private $cropPlanModel;
    private $employeeModel;

    public function __construct()
    {
        $this->farmPestModel = new FarmPest();
        $this->farmModel = new Farm();
        $this->cropZoneModel = new CropZone();
        $this->cropPlanModel = new CropPlan();
        $this->employeeModel = new EmployeeProfile();
    }

    /**
     * GET /api/farm-pests
     */
    public function index()
    {
        $this->jsonResponse(['success' => true, 'data' => $this->farmPestModel->all()]);
    }

    /**
     * GET /api/farm-pests/{id}
     */
    public function show($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid pest ID'], 422);
        }
        $pest = $this->farmPestModel->find($id);
        if (!$pest) {
            $this->jsonResponse(['success' => false, 'message' => 'Pest record not found'], 404);
        }
        $this->jsonResponse(['success' => true, 'data' => $pest]);
    }

    /**
     * POST /api/farm-pests
     */
    public function store()
    {
        $data = $this->getRequestData();
        $validation = $this->validateRequired(
            $data,
            [
                'farm_id',
                'crop_zone_id',
                'crop_plan_id',
                'pest_name',
                'date_reported',
                'pest_control_notes',
            ]
        );
        if ($validation) {
            $this->jsonResponse(['success' => false, 'message' => $validation], 422);
        }

        $references = [
            'farm_id' => [$this->farmModel, 'Farm'],
            'crop_zone_id' => [$this->cropZoneModel, 'Crop zone'],
            'crop_plan_id' => [$this->cropPlanModel, 'Crop plan'],
            'reported_by' => [$this->employeeModel, 'Reporting employee'],
        ];
        foreach ($references as $field => [$model, $label]) {
            if (!empty($data[$field])) {
                $referenceId = (int) $data[$field];
                if ($referenceId <= 0 || !$model->find($referenceId)) {
                    $this->jsonResponse(['success' => false, 'message' => $label . ' not found'], 422);
                }
                $data[$field] = $referenceId;
            } elseif ($field === 'farm_id') {
                $this->jsonResponse(['success' => false, 'message' => 'Farm is required'], 422);
            }
        }
        $this->validateLocationRelations(
            $data['farm_id'],
            $data['crop_zone_id'],
            $data['crop_plan_id']
        );

        $payload = array_intersect_key($data, array_flip([
            'farm_id', 'crop_zone_id', 'crop_plan_id', 'pest_name', 'pest_type',
            'pest_severity', 'reported_by', 'affected_area', 'date_reported',
            'location', 'pest_control_notes', 'status'
        ]));
        $payload['pest_name'] = trim($payload['pest_name']);
        if ($payload['pest_name'] === '') {
            $this->jsonResponse(['success' => false, 'message' => 'Pest name is required'], 422);
        }
        $payload['pest_control_notes'] = trim((string) $payload['pest_control_notes']);
        if ($payload['pest_control_notes'] === '') {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Observation or control notes are required'
            ], 422);
        }

        $pest = $this->farmPestModel->create($payload);
        if (!$pest) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to create pest record'], 500);
        }
        $this->jsonResponse([
            'success' => true,
            'message' => 'Pest record created successfully',
            'data' => $pest
        ], 201);
    }

    /**
     * PUT /api/farm-pests/{id}
     */
    public function update($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid pest ID'], 422);
        }
        $existingPest = $this->farmPestModel->find($id);
        if (!$existingPest) {
            $this->jsonResponse(['success' => false, 'message' => 'Pest record not found'], 404);
        }

        $data = $this->getRequestData();
        $payload = array_intersect_key($data, array_flip([
            'farm_id', 'crop_zone_id', 'crop_plan_id', 'pest_name', 'pest_type',
            'pest_severity', 'reported_by', 'affected_area', 'date_reported',
            'location', 'pest_control_notes', 'status'
        ]));
        $references = [
            'farm_id' => [$this->farmModel, 'Farm'],
            'crop_zone_id' => [$this->cropZoneModel, 'Crop zone'],
            'crop_plan_id' => [$this->cropPlanModel, 'Crop plan'],
            'reported_by' => [$this->employeeModel, 'Reporting employee'],
        ];
        foreach ($references as $field => [$model, $label]) {
            if (array_key_exists($field, $payload)) {
                if (
                    $field === 'reported_by' &&
                    ($payload[$field] === null || $payload[$field] === '')
                ) {
                    $payload[$field] = null;
                    continue;
                }
                $referenceId = (int) $payload[$field];
                if ($referenceId <= 0 || !$model->find($referenceId)) {
                    $this->jsonResponse(['success' => false, 'message' => $label . ' not found'], 422);
                }
                $payload[$field] = $referenceId;
            }
        }
        $farmId = $payload['farm_id'] ?? $existingPest['farm_id'];
        $cropZoneId = $payload['crop_zone_id'] ?? $existingPest['crop_zone_id'];
        $cropPlanId = $payload['crop_plan_id'] ?? $existingPest['crop_plan_id'];
        $this->validateLocationRelations($farmId, $cropZoneId, $cropPlanId);
        $locationChanged =
            (int) $farmId !== (int) $existingPest['farm_id'] ||
            (int) $cropZoneId !== (int) $existingPest['crop_zone_id'] ||
            (int) $cropPlanId !== (int) $existingPest['crop_plan_id'];
        if ($locationChanged) {
            $db = Database::getInstance();
            foreach (['farm_pest_treatments', 'farm_pest_evaluation'] as $table) {
                $statement = $db->prepare(
                    'SELECT `id` FROM `' . $table . '`
                     WHERE `farm_pest_id` = ? LIMIT 1'
                );
                $statement->bind_param('i', $id);
                $statement->execute();
                if ($statement->get_result()->fetch_assoc()) {
                    $this->jsonResponse([
                        'success' => false,
                        'message' => 'Pest records with treatment or evaluation history cannot be moved to another farm, crop zone, or crop plan.'
                    ], 409);
                }
            }
        }
        if (array_key_exists('pest_name', $payload)) {
            $payload['pest_name'] = trim((string) $payload['pest_name']);
            if ($payload['pest_name'] === '') {
                $this->jsonResponse(['success' => false, 'message' => 'Pest name cannot be empty'], 422);
            }
        }
        if (array_key_exists('pest_control_notes', $payload)) {
            $payload['pest_control_notes'] = trim((string) $payload['pest_control_notes']);
            if ($payload['pest_control_notes'] === '') {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Observation or control notes cannot be empty'
                ], 422);
            }
        }
        if (empty($payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'No data provided for update'], 422);
        }
        if (!$this->farmPestModel->update($id, $payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to update pest record'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Pest record updated successfully',
            'data' => $this->farmPestModel->find($id)
        ]);
    }

    /**
     * DELETE /api/farm-pests/{id}
     */
    public function delete($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid pest ID'], 422);
        }
        if (!$this->farmPestModel->find($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Pest record not found'], 404);
        }
        $db = Database::getInstance();
        foreach ([
            'farm_pest_treatments' => 'treatment',
            'farm_pest_evaluation' => 'evaluation',
        ] as $table => $historyType) {
            $statement = $db->prepare(
                'SELECT `id` FROM `' . $table . '`
                 WHERE `farm_pest_id` = ? LIMIT 1'
            );
            $statement->bind_param('i', $id);
            $statement->execute();
            if ($statement->get_result()->fetch_assoc()) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Pest records with ' . $historyType . ' history cannot be deleted.'
                ], 409);
            }
        }
        if (!$this->farmPestModel->delete($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to delete pest record'], 500);
        }

        $this->jsonResponse(['success' => true, 'message' => 'Pest record deleted successfully']);
    }

    private function validateLocationRelations($farmId, $cropZoneId, $cropPlanId)
    {
        $farmId = (int) $farmId;
        $cropZoneId = (int) $cropZoneId;
        $cropPlanId = (int) $cropPlanId;
        $cropZone = $cropZoneId > 0
            ? $this->cropZoneModel->find($cropZoneId)
            : null;
        $cropPlan = $cropPlanId > 0
            ? $this->cropPlanModel->find($cropPlanId)
            : null;

        if ($farmId <= 0 || !$cropZone || !$cropPlan) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Farm, crop zone, and crop plan are required.'
            ], 422);
        }
        if ((int) $cropZone['farm_id'] !== $farmId) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Crop zone does not belong to the selected farm.'
            ], 422);
        }
        if ((int) $cropPlan['crop_zone_id'] !== $cropZoneId) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Crop plan does not belong to the selected crop zone.'
            ], 422);
        }
    }
}
