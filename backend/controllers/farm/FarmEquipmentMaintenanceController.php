<?php

class FarmEquipmentMaintenanceController extends BaseController
{
    private $maintenanceModel;
    private $farmModel;
    private $equipmentModel;

    public function __construct()
    {
        $this->maintenanceModel = new FarmEquipmentMaintenance();
        $this->farmModel = new Farm();
        $this->equipmentModel = new FarmEquipment();
    }

    /**
     * GET /api/farm-equipment-maintenances
     */
    public function index()
    {
        $this->jsonResponse(['success' => true, 'data' => $this->maintenanceModel->all()]);
    }

    /**
     * GET /api/farm-equipment-maintenances/{id}
     */
    public function show($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid maintenance ID'], 422);
        }
        $maintenance = $this->maintenanceModel->find($id);
        if (!$maintenance) {
            $this->jsonResponse(['success' => false, 'message' => 'Equipment maintenance not found'], 404);
        }
        $this->jsonResponse(['success' => true, 'data' => $maintenance]);
    }

    /**
     * POST /api/farm-equipment-maintenances
     */
    public function store()
    {
        $data = $this->getRequestData();
        $validation = $this->validateRequired($data, [
            'farm_id', 'farm_equipment_id', 'maintenance_type', 'maintenance_date'
        ]);
        if ($validation) {
            $this->jsonResponse(['success' => false, 'message' => $validation], 422);
        }

        $farmId = (int) $data['farm_id'];
        $equipmentId = (int) $data['farm_equipment_id'];
        if ($farmId <= 0 || !$this->farmModel->find($farmId)) {
            $this->jsonResponse(['success' => false, 'message' => 'Farm not found'], 422);
        }
        $equipment = $equipmentId > 0 ? $this->equipmentModel->find($equipmentId) : null;
        if (!$equipment || (int) $equipment['farm_id'] !== $farmId) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Equipment must exist and belong to the selected farm'
            ], 422);
        }

        $payload = array_intersect_key($data, array_flip([
            'farm_id', 'farm_equipment_id', 'maintenance_type', 'maintenance_date',
            'maintenance_cost', 'maintenance_notes', 'status', 'completion_date',
            'completion_notes', 'completed_by'
        ]));
        $payload['farm_id'] = $farmId;
        $payload['farm_equipment_id'] = $equipmentId;
        $maintenance = $this->maintenanceModel->create($payload);
        if (!$maintenance) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to create equipment maintenance'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Equipment maintenance created successfully',
            'data' => $maintenance
        ], 201);
    }

    /**
     * PUT /api/farm-equipment-maintenances/{id}
     */
    public function update($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid maintenance ID'], 422);
        }
        if (!$this->maintenanceModel->find($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Equipment maintenance not found'], 404);
        }

        $data = $this->getRequestData();
        $payload = array_intersect_key($data, array_flip([
            'farm_id', 'farm_equipment_id', 'maintenance_type', 'maintenance_date',
            'maintenance_cost', 'maintenance_notes', 'status', 'completion_date',
            'completion_notes', 'completed_by'
        ]));
        $farmId = array_key_exists('farm_id', $payload) ? (int) $payload['farm_id'] : null;
        if ($farmId !== null) {
            if ($farmId <= 0 || !$this->farmModel->find($farmId)) {
                $this->jsonResponse(['success' => false, 'message' => 'Farm not found'], 422);
            }
            $payload['farm_id'] = $farmId;
        }

        $equipmentId = array_key_exists('farm_equipment_id', $payload)
            ? (int) $payload['farm_equipment_id']
            : null;
        if ($farmId === null || $equipmentId === null) {
            $existing = $this->maintenanceModel->find($id);
            $farmId = $farmId ?? (int) $existing['farm_id'];
            $equipmentId = $equipmentId ?? (int) $existing['farm_equipment_id'];
        }

        $equipment = $equipmentId > 0 ? $this->equipmentModel->find($equipmentId) : null;
        if (!$equipment) {
            $this->jsonResponse(['success' => false, 'message' => 'Farm equipment not found'], 422);
        }
        if (array_key_exists('farm_equipment_id', $payload)) {
            $payload['farm_equipment_id'] = $equipmentId;
        }

        if (
            (int) $equipment['farm_id'] !== $farmId
        ) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Equipment must belong to the selected farm'
            ], 422);
        }
        if (empty($payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'No data provided for update'], 422);
        }
        if (!$this->maintenanceModel->update($id, $payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to update equipment maintenance'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Equipment maintenance updated successfully',
            'data' => $this->maintenanceModel->find($id)
        ]);
    }

    /**
     * DELETE /api/farm-equipment-maintenances/{id}
     */
    public function delete($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid maintenance ID'], 422);
        }
        if (!$this->maintenanceModel->find($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Equipment maintenance not found'], 404);
        }
        if (!$this->maintenanceModel->delete($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to delete equipment maintenance'], 500);
        }

        $this->jsonResponse(['success' => true, 'message' => 'Equipment maintenance deleted successfully']);
    }
}
