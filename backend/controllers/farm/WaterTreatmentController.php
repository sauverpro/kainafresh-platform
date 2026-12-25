<?php

/** Treatments applied to a water source, such as chlorination or filtration. */
class WaterTreatmentController extends BaseController
{
    private $treatmentModel;
    private $waterResourceModel;

    public function __construct()
    {
        $this->treatmentModel = new WaterTreatment();
        $this->waterResourceModel = new WaterResource();
    }

    /** GET /api/water-treatments */
    public function index()
    {
        $this->jsonResponse(['success' => true, 'data' => $this->treatmentModel->newestFirst()]);
    }

    /** POST /api/water-treatments */
    public function store()
    {
        $data = $this->validated();
        $data['water_resource_id'] = (int) ($this->getRequestData()['water_resource_id'] ?? 0);
        if (!$this->waterResourceModel->find($data['water_resource_id'])) {
            $this->reject('Water source not found.');
        }
        $this->jsonResponse([
            'success' => true,
            'message' => 'Water treatment recorded.',
            'data' => $this->treatmentModel->create($data),
        ], 201);
    }

    /** PUT /api/water-treatments/{id} */
    public function update($id)
    {
        $this->findOrReject($id);
        $this->jsonResponse([
            'success' => true,
            'message' => 'Water treatment updated.',
            'data' => $this->treatmentModel->update((int) $id, $this->validated()),
        ]);
    }

    /** DELETE /api/water-treatments/{id} */
    public function delete($id)
    {
        $this->findOrReject($id);
        $this->treatmentModel->delete((int) $id);
        $this->jsonResponse(['success' => true, 'message' => 'Water treatment deleted.']);
    }

    private function validated()
    {
        try {
            return WaterTreatmentDetails::validate($this->getRequestData());
        } catch (InvalidArgumentException $e) {
            $this->reject($e->getMessage());
        }
    }

    private function findOrReject($id)
    {
        if (!$this->treatmentModel->find((int) $id)) {
            $this->reject('Water treatment not found.', 404);
        }
    }

    private function reject($message, $status = 422)
    {
        $this->jsonResponse(['success' => false, 'message' => $message], $status);
    }
}
