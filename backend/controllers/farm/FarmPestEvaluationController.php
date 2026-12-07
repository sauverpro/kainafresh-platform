<?php

class FarmPestEvaluationController extends BaseController
{
    private $evaluationModel;
    private $pestModel;
    private $employeeModel;
    private $farmModel;

    public function __construct()
    {
        $this->evaluationModel = new FarmPestEvaluation();
        $this->pestModel = new FarmPest();
        $this->employeeModel = new EmployeeProfile();
        $this->farmModel = new Farm();
    }

    /**
     * GET /api/farm-pest-evaluations
     */
    public function index()
    {
        $this->jsonResponse(['success' => true, 'data' => $this->evaluationModel->all()]);
    }

    /**
     * GET /api/farm-pest-evaluations/{id}
     */
    public function show($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid evaluation ID'], 422);
        }
        $evaluation = $this->evaluationModel->find($id);
        if (!$evaluation) {
            $this->jsonResponse(['success' => false, 'message' => 'Pest evaluation not found'], 404);
        }
        $this->jsonResponse(['success' => true, 'data' => $evaluation]);
    }

    /**
     * POST /api/farm-pest-evaluations
     */
    public function store()
    {
        $data = $this->getRequestData();
        if (
            !empty($data['followup_required']) &&
            empty($data['followup_date'])
        ) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Follow-up date is required when follow-up monitoring is selected'
            ], 422);
        }
        $validation = $this->validateRequired($data, [
            'farm_pest_id', 'evaluated_by', 'farm_id', 'evaluation_date'
        ]);
        if ($validation) {
            $this->jsonResponse(['success' => false, 'message' => $validation], 422);
        }

        $references = [
            'farm_pest_id' => [$this->pestModel, 'Pest record'],
            'evaluated_by' => [$this->employeeModel, 'Employee'],
            'farm_id' => [$this->farmModel, 'Farm'],
        ];
        foreach ($references as $field => [$model, $label]) {
            $referenceId = (int) $data[$field];
            if ($referenceId <= 0 || !$model->find($referenceId)) {
                $this->jsonResponse(['success' => false, 'message' => $label . ' not found'], 422);
            }
            $data[$field] = $referenceId;
        }
        $pest = $this->pestModel->find($data['farm_pest_id']);
        if ((int) $pest['farm_id'] !== (int) $data['farm_id']) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Pest record does not belong to the selected farm'
            ], 422);
        }

        $payload = array_intersect_key($data, array_flip([
            'farm_pest_id', 'evaluated_by', 'farm_id', 'evaluation_date',
            'treatment_effectiveness', 'current_pest_severity',
            'followup_required', 'followup_date', 'evaluation_notes', 'status'
        ]));
        $evaluation = $this->evaluationModel->create($payload);
        if (!$evaluation) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to create pest evaluation'], 500);
        }
        $this->jsonResponse([
            'success' => true,
            'message' => 'Pest evaluation created successfully',
            'data' => $evaluation
        ], 201);
    }

    /**
     * PUT /api/farm-pest-evaluations/{id}
     */
    public function update($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid evaluation ID'], 422);
        }
        $existingEvaluation = $this->evaluationModel->find($id);
        if (!$existingEvaluation) {
            $this->jsonResponse(['success' => false, 'message' => 'Pest evaluation not found'], 404);
        }

        $data = $this->getRequestData();
        $followupRequired = array_key_exists('followup_required', $data)
            ? !empty($data['followup_required'])
            : !empty($existingEvaluation['followup_required']);
        $followupDate = $data['followup_date']
            ?? $existingEvaluation['followup_date']
            ?? null;
        if ($followupRequired && empty($followupDate)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Follow-up date is required when follow-up monitoring is selected'
            ], 422);
        }
        $payload = array_intersect_key($data, array_flip([
            'farm_pest_id', 'evaluated_by', 'farm_id', 'evaluation_date',
            'treatment_effectiveness', 'current_pest_severity',
            'followup_required', 'followup_date', 'evaluation_notes', 'status'
        ]));
        $references = [
            'farm_pest_id' => [$this->pestModel, 'Pest record'],
            'evaluated_by' => [$this->employeeModel, 'Employee'],
            'farm_id' => [$this->farmModel, 'Farm'],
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
        $farmId = (int) ($payload['farm_id'] ?? $existingEvaluation['farm_id']);
        $pestId = (int) ($payload['farm_pest_id'] ?? $existingEvaluation['farm_pest_id']);
        $pest = $this->pestModel->find($pestId);
        if (!$pest || (int) $pest['farm_id'] !== $farmId) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Pest record does not belong to the selected farm'
            ], 422);
        }
        if (empty($payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'No data provided for update'], 422);
        }
        if (!$this->evaluationModel->update($id, $payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to update pest evaluation'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Pest evaluation updated successfully',
            'data' => $this->evaluationModel->find($id)
        ]);
    }

    /**
     * DELETE /api/farm-pest-evaluations/{id}
     */
    public function delete($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid evaluation ID'], 422);
        }
        if (!$this->evaluationModel->find($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Pest evaluation not found'], 404);
        }
        if (!$this->evaluationModel->delete($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Failed to delete pest evaluation'], 500);
        }

        $this->jsonResponse(['success' => true, 'message' => 'Pest evaluation deleted successfully']);
    }
}
