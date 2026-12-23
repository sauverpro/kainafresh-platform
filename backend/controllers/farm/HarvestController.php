<?php

class HarvestController extends BaseController
{
    private $harvestModel;
    private $cropPlanModel;
    private $employeeModel;

    public function __construct()
    {
        $this->harvestModel = new Harvest();
        $this->cropPlanModel = new CropPlan();
        $this->employeeModel = new EmployeeProfile();
    }

    /**
     * GET /api/harvests
     */
    public function index()
    {
        $this->jsonResponse(['success' => true, 'data' => $this->harvestModel->all()]);
    }

    /**
     * GET /api/harvests/{id}
     */
    public function show($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid harvest ID'], 422);
        }

        $harvest = $this->harvestModel->find($id);
        if (!$harvest) {
            $this->jsonResponse(['success' => false, 'message' => 'Harvest not found'], 404);
        }

        $this->jsonResponse(['success' => true, 'data' => $harvest]);
    }

    /**
     * POST /api/harvests
     */
    public function store()
    {
        $data = $this->getRequestData();
        $validation = $this->validateRequired($data, ['crop_plan_id', 'harvest_date']);
        if ($validation) {
            $this->jsonResponse(['success' => false, 'message' => $validation], 422);
        }

        $cropPlanId = (int) $data['crop_plan_id'];
        if ($cropPlanId <= 0 || !$this->cropPlanModel->find($cropPlanId)) {
            $this->jsonResponse(['success' => false, 'message' => 'Crop plan not found'], 422);
        }
        if (!empty($data['harvested_by'])) {
            $employeeId = (int) $data['harvested_by'];
            if ($employeeId <= 0 || !$this->employeeModel->find($employeeId)) {
                $this->jsonResponse(['success' => false, 'message' => 'Employee not found'], 422);
            }
            $data['harvested_by'] = $employeeId;
        }

        $payload = array_intersect_key($data, array_flip([
            'crop_plan_id', 'harvest_date', 'harvest_quantity', 'yield_unit',
            'harvested_yield', 'harvest_unit', 'weather_conditions', 'quality',
            'harvested_by', 'notes', 'status', 'harvest_quality'
        ]));
        $payload['crop_plan_id'] = $cropPlanId;
        $harvest = $this->harvestModel->create($payload);

        if (!$harvest) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to create harvest'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Harvest created successfully',
            'data' => $harvest
        ], 201);
    }

    /**
     * PUT /api/harvests/{id}
     */
    public function update($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid harvest ID'], 422);
        }
        if (!$this->harvestModel->find($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Harvest not found'], 404);
        }

        $data = $this->getRequestData();
        $payload = array_intersect_key($data, array_flip([
            'crop_plan_id', 'harvest_date', 'harvest_quantity', 'yield_unit',
            'harvested_yield', 'harvest_unit', 'weather_conditions', 'quality',
            'harvested_by', 'notes', 'status', 'harvest_quality'
        ]));
        if (array_key_exists('crop_plan_id', $payload)) {
            $cropPlanId = (int) $payload['crop_plan_id'];
            if ($cropPlanId <= 0 || !$this->cropPlanModel->find($cropPlanId)) {
                $this->jsonResponse(['success' => false, 'message' => 'Crop plan not found'], 422);
            }
            $payload['crop_plan_id'] = $cropPlanId;
        }
        if (!empty($payload['harvested_by'])) {
            $employeeId = (int) $payload['harvested_by'];
            if ($employeeId <= 0 || !$this->employeeModel->find($employeeId)) {
                $this->jsonResponse(['success' => false, 'message' => 'Employee not found'], 422);
            }
            $payload['harvested_by'] = $employeeId;
        }
        if (empty($payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'No data provided for update'], 422);
        }
        if (!$this->harvestModel->update($id, $payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to update harvest'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Harvest updated successfully',
            'data' => $this->harvestModel->find($id)
        ]);
    }

    /**
     * DELETE /api/harvests/{id}
     */
    public function delete($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid harvest ID'], 422);
        }
        if (!$this->harvestModel->find($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Harvest not found'], 404);
        }
        if (!$this->harvestModel->delete($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to delete harvest'], 500);
        }

        $this->jsonResponse(['success' => true, 'message' => 'Harvest deleted successfully']);
    }
}
