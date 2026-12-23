<?php

class FarmEquipmentController extends BaseController
{
    private $equipmentModel;
    private $farmModel;

    public function __construct()
    {
        $this->equipmentModel = new FarmEquipment();
        $this->farmModel = new Farm();
    }

    /**
     * GET /api/farm-equipment
     */
    public function index()
    {
        $this->jsonResponse(['success' => true, 'data' => $this->equipmentModel->all()]);
    }

    /**
     * GET /api/farm-equipment/{id}
     */
    public function show($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid equipment ID'], 422);
        }
        $equipment = $this->equipmentModel->find($id);
        if (!$equipment) {
            $this->jsonResponse(['success' => false, 'message' => 'Farm equipment not found'], 404);
        }
        $this->jsonResponse(['success' => true, 'data' => $equipment]);
    }

    /**
     * POST /api/farm-equipment
     */
    public function store()
    {
        $data = $this->getRequestData();
        $validation = $this->validateRequired(
            $data,
            ['farm_id', 'equipment_name', 'equipment_type']
        );
        if ($validation) {
            $this->jsonResponse(['success' => false, 'message' => $validation], 422);
        }

        $farmId = (int) $data['farm_id'];
        if ($farmId <= 0 || !$this->farmModel->find($farmId)) {
            $this->jsonResponse(['success' => false, 'message' => 'Farm not found'], 422);
        }
        $payload = array_intersect_key($data, array_flip([
            'farm_id', 'equipment_name', 'equipment_type', 'equipment_brand', 'equipment_model',
            'equipment_serial_number', 'equipment_purchase_date', 'unit_cost',
            'quantity', 'total_cost', 'equipment_condition', 'current_value',
            'equipment_location', 'depreciation_rate'
        ]));
        $payload['farm_id'] = $farmId;
        $payload['equipment_name'] = trim($payload['equipment_name']);
        if ($payload['equipment_name'] === '') {
            $this->jsonResponse(['success' => false, 'message' => 'Equipment name is required'], 422);
        }
        $payload['equipment_type'] = trim((string) $payload['equipment_type']);
        if ($payload['equipment_type'] === '') {
            $this->jsonResponse(['success' => false, 'message' => 'Equipment type is required'], 422);
        }
        $equipment = $this->equipmentModel->create($payload);
        if (!$equipment) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to create farm equipment'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Farm equipment created successfully',
            'data' => $equipment
        ], 201);
    }

    /**
     * PUT /api/farm-equipment/{id}
     */
    public function update($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid equipment ID'], 422);
        }
        $existingEquipment = $this->equipmentModel->find($id);
        if (!$existingEquipment) {
            $this->jsonResponse(['success' => false, 'message' => 'Farm equipment not found'], 404);
        }

        $data = $this->getRequestData();
        $payload = array_intersect_key($data, array_flip([
            'farm_id', 'equipment_name', 'equipment_type', 'equipment_brand', 'equipment_model',
            'equipment_serial_number', 'equipment_purchase_date', 'unit_cost',
            'quantity', 'total_cost', 'equipment_condition', 'current_value',
            'equipment_location', 'depreciation_rate'
        ]));
        if (array_key_exists('farm_id', $payload)) {
            $farmId = (int) $payload['farm_id'];
            if ($farmId <= 0 || !$this->farmModel->find($farmId)) {
                $this->jsonResponse(['success' => false, 'message' => 'Farm not found'], 422);
            }
            $payload['farm_id'] = $farmId;
            if ($farmId !== (int) $existingEquipment['farm_id']) {
                $db = Database::getInstance();
                $statement = $db->prepare(
                    'SELECT `id` FROM `farm_equipment_maintenances`
                     WHERE `farm_equipment_id` = ? LIMIT 1'
                );
                $statement->bind_param('i', $id);
                $statement->execute();
                if ($statement->get_result()->fetch_assoc()) {
                    $this->jsonResponse([
                        'success' => false,
                        'message' => 'Equipment with maintenance history cannot be moved to another farm.'
                    ], 409);
                }
            }
        }
        if (array_key_exists('equipment_name', $payload)) {
            $payload['equipment_name'] = trim((string) $payload['equipment_name']);
            if ($payload['equipment_name'] === '') {
                $this->jsonResponse(['success' => false, 'message' => 'Equipment name cannot be empty'], 422);
            }
            if (array_key_exists('equipment_type', $payload)) {
                $payload['equipment_type'] = trim((string) $payload['equipment_type']);
                if ($payload['equipment_type'] === '') {
                    $this->jsonResponse(['success' => false, 'message' => 'Equipment type cannot be empty'], 422);
                }
            }
        }
        if (empty($payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'No data provided for update'], 422);
        }
        if (!$this->equipmentModel->update($id, $payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to update farm equipment'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Farm equipment updated successfully',
            'data' => $this->equipmentModel->find($id)
        ]);
    }

    /**
     * DELETE /api/farm-equipment/{id}
     */
    public function delete($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid equipment ID'], 422);
        }
        if (!$this->equipmentModel->find($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Farm equipment not found'], 404);
        }
        $db = Database::getInstance();
        $statement = $db->prepare(
            'SELECT `id` FROM `farm_equipment_maintenances`
             WHERE `farm_equipment_id` = ? LIMIT 1'
        );
        $statement->bind_param('i', $id);
        $statement->execute();
        if ($statement->get_result()->fetch_assoc()) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Equipment with maintenance history cannot be deleted.'
            ], 409);
        }
        if (!$this->equipmentModel->delete($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to delete farm equipment'], 500);
        }

        $this->jsonResponse(['success' => true, 'message' => 'Farm equipment deleted successfully']);
    }
}
