<?php

class FarmRiskAssessmentController extends BaseController
{
    private $riskAssessmentModel;
    private $farmModel;
    private $statuses = ['Open', 'In Progress', 'Mitigated', 'Closed'];

    public function __construct()
    {
        $this->riskAssessmentModel = new FarmRiskAssessment();
        $this->farmModel = new Farm();
    }

    public function index()
    {
        $this->jsonResponse([
            'success' => true,
            'data' => $this->riskAssessmentModel->all(),
        ]);
    }

    public function show($id)
    {
        $id = (int) $id;
        $assessment = $id > 0 ? $this->riskAssessmentModel->find($id) : null;
        if (!$assessment) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Risk assessment not found.',
            ], 404);
        }

        $this->jsonResponse(['success' => true, 'data' => $assessment]);
    }

    public function store()
    {
        $payload = $this->validatedPayload($this->getRequestData());
        $assessment = $this->riskAssessmentModel->create($payload);
        if (!$assessment) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Risk assessment could not be created.',
            ], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Risk assessment created successfully.',
            'data' => $assessment,
        ], 201);
    }

    public function update($id)
    {
        $id = (int) $id;
        $existing = $id > 0 ? $this->riskAssessmentModel->find($id) : null;
        if (!$existing) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Risk assessment not found.',
            ], 404);
        }

        $data = $this->getRequestData();
        $fields = array_intersect_key($data, array_flip([
            'farm_id',
            'risk_area',
            'risk_type',
            'risk_description',
            'root_causes',
            'likelihood',
            'severity',
            'status',
            'mitigation_measures',
            'responsible_person',
            'review_date',
        ]));
        if (!$fields) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'No risk assessment fields provided.',
            ], 422);
        }

        $payload = $this->validatedPayload(array_merge($existing, $fields));
        if (!$this->riskAssessmentModel->update($id, $payload)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Risk assessment could not be updated.',
            ], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Risk assessment updated successfully.',
            'data' => $this->riskAssessmentModel->find($id),
        ]);
    }

    public function delete($id)
    {
        $id = (int) $id;
        if ($id <= 0 || !$this->riskAssessmentModel->find($id)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Risk assessment not found.',
            ], 404);
        }
        if (!$this->riskAssessmentModel->delete($id)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Risk assessment could not be deleted.',
            ], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Risk assessment deleted successfully.',
        ]);
    }

    private function validatedPayload($data)
    {
        $farmId = filter_var($data['farm_id'] ?? null, FILTER_VALIDATE_INT);
        if (!$farmId || $farmId <= 0 || !$this->farmModel->find($farmId)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Select a valid farm.',
            ], 422);
        }

        $riskArea = $this->requiredText($data['risk_area'] ?? null, 'Risk area');
        $riskType = $this->requiredText($data['risk_type'] ?? null, 'Risk type');
        $riskDescription = $this->requiredText(
            $data['risk_description'] ?? null,
            'Risk description'
        );
        $likelihood = filter_var($data['likelihood'] ?? null, FILTER_VALIDATE_INT);
        $severity = filter_var($data['severity'] ?? null, FILTER_VALIDATE_INT);
        if ($likelihood === false || $likelihood < 1 || $likelihood > 5) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Likelihood must be an integer from 1 to 5.',
            ], 422);
        }
        if ($severity === false || $severity < 1 || $severity > 5) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Severity must be an integer from 1 to 5.',
            ], 422);
        }

        $status = $data['status'] ?? '';
        if (!is_string($status) || !in_array($status, $this->statuses, true)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Choose a valid risk status.',
            ], 422);
        }

        $reviewDate = $this->optionalDate($data['review_date'] ?? null);
        $score = $likelihood * $severity;

        return [
            'farm_id' => $farmId,
            'risk_area' => $riskArea,
            'risk_type' => $riskType,
            'risk_description' => $riskDescription,
            'root_causes' => $this->optionalText($data['root_causes'] ?? null),
            'likelihood' => $likelihood,
            'severity' => $severity,
            'risk_score' => $score,
            'ranking' => $this->rankingForScore($score),
            'status' => $status,
            'mitigation_measures' => $this->optionalText(
                $data['mitigation_measures'] ?? null
            ),
            'responsible_person' => $this->optionalText(
                $data['responsible_person'] ?? null
            ),
            'review_date' => $reviewDate,
        ];
    }

    private function requiredText($value, $label)
    {
        if (!is_string($value) || trim($value) === '') {
            $this->jsonResponse([
                'success' => false,
                'message' => $label . ' is required.',
            ], 422);
        }

        return trim($value);
    }

    private function optionalText($value)
    {
        if ($value === null || $value === '') {
            return null;
        }
        if (!is_string($value)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Optional text fields must be strings.',
            ], 422);
        }

        $value = trim($value);
        return $value === '' ? null : $value;
    }

    private function optionalDate($value)
    {
        if ($value === null || $value === '') {
            return null;
        }
        if (!is_string($value)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Review date must be a valid date.',
            ], 422);
        }

        $date = DateTime::createFromFormat('!Y-m-d', $value);
        if (!$date || $date->format('Y-m-d') !== $value) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Review date must be a valid date.',
            ], 422);
        }

        return $value;
    }

    private function rankingForScore($score)
    {
        if ($score >= 16) {
            return 'Critical';
        }
        if ($score >= 10) {
            return 'High';
        }
        if ($score >= 5) {
            return 'Medium';
        }

        return 'Low';
    }
}
