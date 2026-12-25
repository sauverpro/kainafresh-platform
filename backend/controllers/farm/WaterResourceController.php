<?php

class WaterResourceController extends BaseController
{
    private $waterResourceModel;
    private $farmModel;

    public function __construct()
    {
        $this->waterResourceModel = new WaterResource();
        $this->farmModel = new Farm();
    }

    /**
     * GET /api/water-resources
     */
    public function index()
    {
        $this->jsonResponse([
            'success' => true,
            'data' => $this->waterResourceModel->all()
        ]);
    }

    /**
     * GET /api/water-resources/{id}
     */
    public function show($id)
    {
        $id = (int) $id;

        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid water resource ID'], 422);
        }

        $resource = $this->waterResourceModel->find($id);

        if (!$resource) {
            $this->jsonResponse(['success' => false, 'message' => 'Water resource not found'], 404);
        }

        $this->jsonResponse(['success' => true, 'data' => $resource]);
    }

    /**
     * POST /api/water-resources, with an optional `treatment` already applied
     */
    public function store()
    {
        $data = $this->getRequestData();
        $validation = $this->validateRequired($data, ['source_name', 'farm_id']);

        if ($validation) {
            $this->jsonResponse(['success' => false, 'message' => $validation], 422);
        }

        $farmId = (int) $data['farm_id'];

        if ($farmId <= 0 || !$this->farmModel->find($farmId)) {
            $this->jsonResponse(['success' => false, 'message' => 'Farm not found'], 422);
        }

        $payload = array_intersect_key($data, array_flip([
            'source_name', 'source_type', 'farm_id', 'capacity', 'location',
            'latitude', 'longitude', 'water_quality', 'status'
        ]));
        $payload['source_name'] = trim($payload['source_name']);
        if ($payload['source_name'] === '') {
            $this->jsonResponse(['success' => false, 'message' => 'Source name is required'], 422);
        }
        $payload['farm_id'] = $farmId;

        $treatment = null;
        if (!empty($data['treatment'])) {
            try {
                $treatment = WaterTreatmentDetails::validate((array) $data['treatment']);
            } catch (InvalidArgumentException $e) {
                $this->jsonResponse(['success' => false, 'message' => $e->getMessage()], 422);
            }
        }

        // The source and its first treatment are saved together or not at all.
        $connection = Database::getInstance()->getConnection();
        $connection->begin_transaction();
        $resource = $this->waterResourceModel->create($payload);
        $saved = $resource && ($treatment === null || (new WaterTreatment())->create(
            $treatment + ['water_resource_id' => (int) $resource['id']]
        ));

        if (!$saved || !$connection->commit()) {
            $connection->rollback();
            $this->jsonResponse(['success' => false, 'message' => 'Failed to create water resource'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Water resource created successfully',
            'data' => $resource
        ], 201);
    }

    /**
     * PUT /api/water-resources/{id}
     */
    public function update($id)
    {
        $id = (int) $id;

        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid water resource ID'], 422);
        }

        if (!$this->waterResourceModel->find($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Water resource not found'], 404);
        }

        $data = $this->getRequestData();
        $payload = array_intersect_key($data, array_flip([
            'source_name', 'source_type', 'farm_id', 'capacity', 'location',
            'latitude', 'longitude', 'water_quality', 'status'
        ]));

        if (array_key_exists('source_name', $payload)) {
            $payload['source_name'] = trim((string) $payload['source_name']);
            if ($payload['source_name'] === '') {
                $this->jsonResponse(['success' => false, 'message' => 'Source name cannot be empty'], 422);
            }
        }

        if (array_key_exists('farm_id', $payload)) {
            $farmId = (int) $payload['farm_id'];
            if ($farmId <= 0 || !$this->farmModel->find($farmId)) {
                $this->jsonResponse(['success' => false, 'message' => 'Farm not found'], 422);
            }
            $payload['farm_id'] = $farmId;
        }

        if (empty($payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'No data provided for update'], 422);
        }

        if (!$this->waterResourceModel->update($id, $payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to update water resource'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Water resource updated successfully',
            'data' => $this->waterResourceModel->find($id)
        ]);
    }

    /**
     * DELETE /api/water-resources/{id}
     */
    public function delete($id)
    {
        $id = (int) $id;

        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid water resource ID'], 422);
        }

        if (!$this->waterResourceModel->find($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Water resource not found'], 404);
        }

        if (!$this->waterResourceModel->delete($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to delete water resource'], 500);
        }

        $this->jsonResponse(['success' => true, 'message' => 'Water resource deleted successfully']);
    }
}
