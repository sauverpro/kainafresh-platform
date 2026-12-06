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
        $validation = $this->validateRequired($data, ['farm_id', 'pest_name', 'date_reported']);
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

        $payload = array_intersect_key($data, array_flip([
            'farm_id', 'crop_zone_id', 'crop_plan_id', 'pest_name', 'pest_type',
            'pest_severity', 'reported_by', 'affected_area', 'date_reported',
            'location', 'pest_control_notes', 'status'
        ]));
        $payload['pest_name'] = trim($payload['pest_name']);
        if ($payload['pest_name'] === '') {
            $this->jsonResponse(['success' => false, 'message' => 'Pest name is required'], 422);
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
        if (!$this->farmPestModel->find($id)) {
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
                $referenceId = (int) $payload[$field];
                if ($referenceId <= 0 || !$model->find($referenceId)) {
                    $this->jsonResponse(['success' => false, 'message' => $label . ' not found'], 422);
                }
                $payload[$field] = $referenceId;
            }
        }
        if (array_key_exists('pest_name', $payload)) {
            $payload['pest_name'] = trim((string) $payload['pest_name']);
            if ($payload['pest_name'] === '') {
                $this->jsonResponse(['success' => false, 'message' => 'Pest name cannot be empty'], 422);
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
        if (!$this->farmPestModel->delete($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to delete pest record'], 500);
        }

        $this->jsonResponse(['success' => true, 'message' => 'Pest record deleted successfully']);
    }
}
