<?php

class FarmController extends BaseController
{
    private $farmModel;
    private $employeeModel;

    public function __construct()
    {
        $this->farmModel = new Farm();
        $this->employeeModel = new EmployeeProfile();
    }

    /**
     * GET /api/farms
     */
    public function index()
    {
        $this->jsonResponse([
            'success' => true,
            'data' => $this->farmModel->all()
        ]);
    }

    /**
     * GET /api/farms/{id}
     */
    public function show($id)
    {
        $id = (int) $id;

        if ($id <= 0) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Invalid farm ID'
            ], 422);
        }

        $farm = $this->farmModel->find($id);

        if (!$farm) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Farm not found'
            ], 404);
        }

        $this->jsonResponse([
            'success' => true,
            'data' => $farm
        ]);
    }

    /**
     * POST /api/farms
     */
    public function store()
    {
        $data = $this->getRequestData();
        $farmName = trim((string) ($data['farm_name'] ?? ''));

        if ($farmName === '') {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Farm name is required'
            ], 422);
        }

        $managerId = null;
        if (!empty($data['farm_manager_id'])) {
            $managerId = (int) $data['farm_manager_id'];
            if ($managerId <= 0 || !$this->employeeModel->find($managerId)) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Farm manager employee not found'
                ], 422);
            }
        }

        $payload = array_intersect_key($data, array_flip([
            'farm_name',
            'farm_size',
            'farm_location',
            'latitude',
            'longitude',
            'farm_manager_id',
            'field_boundaries',
            'status'
        ]));
        $payload['farm_name'] = $farmName;
        $payload['farm_manager_id'] = $managerId;

        $farm = $this->farmModel->createFarm($payload);

        if (!$farm) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Failed to create farm'
            ], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Farm created successfully',
            'data' => $farm
        ], 201);
    }

    /**
     * PUT /api/farms/{id}
     */
    public function update($id)
    {
        $id = (int) $id;

        if ($id <= 0) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Invalid farm ID'
            ], 422);
        }

        if (!$this->farmModel->find($id)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Farm not found'
            ], 404);
        }

        $data = $this->getRequestData();
        $payload = array_intersect_key($data, array_flip([
            'farm_name',
            'farm_size',
            'farm_location',
            'latitude',
            'longitude',
            'farm_manager_id',
            'field_boundaries',
            'status'
        ]));

        if (array_key_exists('farm_name', $payload)) {
            $payload['farm_name'] = trim((string) $payload['farm_name']);

            if ($payload['farm_name'] === '') {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Farm name cannot be empty'
                ], 422);
            }
        }

        if (array_key_exists('farm_manager_id', $payload)) {
            if (empty($payload['farm_manager_id'])) {
                $payload['farm_manager_id'] = null;
            } else {
                $managerId = (int) $payload['farm_manager_id'];
                if ($managerId <= 0 || !$this->employeeModel->find($managerId)) {
                    $this->jsonResponse([
                        'success' => false,
                        'message' => 'Farm manager employee not found'
                    ], 422);
                }
                $payload['farm_manager_id'] = $managerId;
            }
        }

        if (empty($payload)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'No valid data provided for update'
            ], 422);
        }

        if (!$this->farmModel->update($id, $payload)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Failed to update farm'
            ], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Farm updated successfully',
            'data' => $this->farmModel->find($id)
        ]);
    }

    /**
     * DELETE /api/farms/{id}
     */
    public function delete($id)
    {
        $id = (int) $id;

        if ($id <= 0) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Invalid farm ID'
            ], 422);
        }

        if (!$this->farmModel->find($id)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Farm not found'
            ], 404);
        }

        if (!$this->farmModel->delete($id)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Failed to delete farm'
            ], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Farm deleted successfully'
        ]);
    }
}
