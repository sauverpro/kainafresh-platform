<?php

/** Treatments applied to a water source, such as chlorination or filtration. */
class WaterTreatmentController extends BaseController
{
    private const TEXT_LIMITS = [
        'treatment_method' => 100,
        'product_used' => 150,
        'dosage' => 100,
        'treated_by' => 150,
        'notes' => 2000,
    ];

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
        $data = $this->getRequestData();
        $clean = [];
        foreach (self::TEXT_LIMITS as $field => $limit) {
            $value = is_string($data[$field] ?? null) ? trim($data[$field]) : '';
            if (mb_strlen($value) > $limit) {
                $this->reject(ucfirst(str_replace('_', ' ', $field)) . " cannot exceed $limit characters.");
            }
            $clean[$field] = $value === '' ? null : $value;
        }
        if ($clean['treatment_method'] === null) {
            $this->reject('Choose the treatment method.');
        }

        $clean['treatment_date'] = $this->date($data['treatment_date'] ?? null);
        // One day of allowance covers users ahead of the server's time zone.
        if ($clean['treatment_date'] === null || $clean['treatment_date'] > date('Y-m-d', strtotime('+1 day'))) {
            $this->reject('Enter a valid treatment date that is not in the future.');
        }
        $clean['next_treatment_date'] = null;
        if (!empty($data['next_treatment_date'])) {
            $clean['next_treatment_date'] = $this->date($data['next_treatment_date']);
            if ($clean['next_treatment_date'] === null || $clean['next_treatment_date'] <= $clean['treatment_date']) {
                $this->reject('The next treatment must be after this treatment.');
            }
        }

        return $clean;
    }

    private function date($value)
    {
        $date = is_string($value) ? DateTime::createFromFormat('!Y-m-d', $value) : false;

        return $date && $date->format('Y-m-d') === $value ? $value : null;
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
