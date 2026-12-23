<?php

class CropZoneController extends BaseController
{
    private $cropZoneModel;
    private $farmModel;

    public function __construct()
    {
        $this->cropZoneModel = new CropZone();
        $this->farmModel = new Farm();
    }

    /**
     * GET /api/crop-zones
     */
    public function index()
    {
        $this->jsonResponse([
            'success' => true,
            'data' => $this->cropZoneModel->all()
        ]);
    }

    /**
     * GET /api/crop-zones/{id}
     */
    public function show($id)
    {
        $id = (int) $id;

        if ($id <= 0) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Invalid crop zone ID'
            ], 422);
        }

        $cropZone = $this->cropZoneModel->find($id);

        if (!$cropZone) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Crop zone not found'
            ], 404);
        }

        $this->jsonResponse([
            'success' => true,
            'data' => $cropZone
        ]);
    }

    /**
     * POST /api/crop-zones
     */
    public function store()
    {
        $data = $this->getRequestData();
        $zoneName = trim((string) ($data['zone_name'] ?? ''));

        if ($zoneName === '') {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Crop zone name is required'
            ], 422);
        }

        $farmId = (int) ($data['farm_id'] ?? 0);

        if ($farmId <= 0 || !$this->farmModel->find($farmId)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'A valid farm ID is required'
            ], 422);
        }

        $payload = array_intersect_key($data, array_flip([
            'zone_name',
            'zone_size',
            'farm_id',
            'soil_type',
            'current_crop',
            'status'
        ]));
        $payload['zone_name'] = $zoneName;
        $payload['farm_id'] = $farmId;

        $cropZone = $this->cropZoneModel->create($payload);

        if (!$cropZone) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Failed to create crop zone'
            ], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Crop zone created successfully',
            'data' => $cropZone
        ], 201);
    }

    /**
     * PUT /api/crop-zones/{id}
     */
    public function update($id)
    {
        $id = (int) $id;

        if ($id <= 0) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Invalid crop zone ID'
            ], 422);
        }

        if (!$this->cropZoneModel->find($id)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Crop zone not found'
            ], 404);
        }

        $data = $this->getRequestData();
        $payload = array_intersect_key($data, array_flip([
            'zone_name',
            'zone_size',
            'farm_id',
            'soil_type',
            'current_crop',
            'status'
        ]));

        if (array_key_exists('zone_name', $payload)) {
            $payload['zone_name'] = trim((string) $payload['zone_name']);

            if ($payload['zone_name'] === '') {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Crop zone name cannot be empty'
                ], 422);
            }
        }

        if (array_key_exists('farm_id', $payload)) {
            $farmId = (int) $payload['farm_id'];

            if ($farmId <= 0 || !$this->farmModel->find($farmId)) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'A valid farm ID is required'
                ], 422);
            }

            $payload['farm_id'] = $farmId;
        }

        if (empty($payload)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'No valid data provided for update'
            ], 422);
        }

        if (!$this->cropZoneModel->update($id, $payload)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Failed to update crop zone'
            ], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Crop zone updated successfully',
            'data' => $this->cropZoneModel->find($id)
        ]);
    }

    /**
     * DELETE /api/crop-zones/{id}
     */
    public function delete($id)
    {
        $id = (int) $id;

        if ($id <= 0) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Invalid crop zone ID'
            ], 422);
        }

        if (!$this->cropZoneModel->find($id)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Crop zone not found'
            ], 404);
        }

        if (!$this->cropZoneModel->delete($id)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Failed to delete crop zone'
            ], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Crop zone deleted successfully'
        ]);
    }
}
