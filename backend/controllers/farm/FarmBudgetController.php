<?php

class FarmBudgetController extends FarmFinanceController
{
    private $budgetModel;
    private $expenseModel;

    public function __construct()
    {
        parent::__construct();
        $this->budgetModel = new FarmBudget();
        $this->expenseModel = new FarmExpense();
    }

    public function index()
    {
        $this->jsonResponse(['success' => true, 'data' => $this->budgetModel->all()]);
    }

    public function show($id)
    {
        $id = (int) $id;
        $budget = $id > 0 ? $this->budgetModel->find($id) : null;
        if (!$budget) {
            $this->jsonResponse(['success' => false, 'message' => 'Budget not found'], 404);
        }

        $this->jsonResponse(['success' => true, 'data' => $budget]);
    }

    public function store()
    {
        $data = $this->getRequestData();
        $payload = $this->validatedPayload($data);
        $budget = $this->budgetModel->create($payload);
        if (!$budget) {
            $this->jsonResponse(['success' => false, 'message' => 'Budget could not be created'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Budget created successfully',
            'data' => $budget,
        ], 201);
    }

    public function update($id)
    {
        $id = (int) $id;
        $existing = $id > 0 ? $this->budgetModel->find($id) : null;
        if (!$existing) {
            $this->jsonResponse(['success' => false, 'message' => 'Budget not found'], 404);
        }

        $data = $this->getRequestData();
        $payload = array_intersect_key($data, array_flip([
            'farm_id', 'budget_year', 'budget_name', 'total_budget',
            'allocated_inputs', 'allocated_labor', 'allocated_equipment', 'allocated_other',
            'allocated_seeds', 'allocated_organic_manure', 'allocated_fertilizer',
            'allocated_pesticides', 'allocated_fungicides', 'allocated_insurance',
            'allocated_training_visits', 'allocated_irrigation', 'allocated_mulching',
        ]));
        if (!$payload) {
            $this->jsonResponse(['success' => false, 'message' => 'No budget fields provided'], 422);
        }

        $payload = $this->validatedPayload(array_merge($existing, $payload));
        if (!$this->budgetModel->update($id, $payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'Budget could not be updated'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Budget updated successfully',
            'data' => $this->budgetModel->find($id),
        ]);
    }

    public function delete($id)
    {
        $id = (int) $id;
        if ($id <= 0 || !$this->budgetModel->find($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Budget not found'], 404);
        }
        if ($this->expenseModel->hasExpensesForBudget($id)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Budgets linked to expense records cannot be deleted.',
            ], 409);
        }
        if (!$this->budgetModel->delete($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Budget could not be deleted'], 500);
        }

        $this->jsonResponse(['success' => true, 'message' => 'Budget deleted successfully']);
    }

    private function validatedPayload($data)
    {
        $farmId = $this->requireFarm($data['farm_id'] ?? 0);
        $year = filter_var($data['budget_year'] ?? null, FILTER_VALIDATE_INT);
        $name = trim((string) ($data['budget_name'] ?? ''));
        if (!$year || $year < 2000 || $year > 9999) {
            $this->jsonResponse(['success' => false, 'message' => 'Enter a valid budget year.'], 422);
        }
        if ($name === '') {
            $this->jsonResponse(['success' => false, 'message' => 'Budget name is required.'], 422);
        }

        $amountFields = [
            'total_budget',
            'allocated_inputs',
            'allocated_labor',
            'allocated_equipment',
            'allocated_other',
            'allocated_seeds',
            'allocated_organic_manure',
            'allocated_fertilizer',
            'allocated_pesticides',
            'allocated_fungicides',
            'allocated_insurance',
            'allocated_training_visits',
            'allocated_irrigation',
            'allocated_mulching',
        ];
        $amounts = [];
        foreach ($amountFields as $field) {
            $value = $data[$field] ?? 0;
            if (!$this->isNonNegativeAmount($value)) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Budget amounts must be valid non-negative numbers.',
                ], 422);
            }
            $amounts[$field] = round((float) $value, 2);
        }

        $inputBreakdown = $amounts['allocated_seeds']
            + $amounts['allocated_organic_manure']
            + $amounts['allocated_fertilizer']
            + $amounts['allocated_pesticides']
            + $amounts['allocated_fungicides'];
        if ($inputBreakdown > $amounts['allocated_inputs'] + 0.001) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Input item allocations cannot exceed the Inputs allocation.',
            ], 422);
        }

        $allocations = $amounts['allocated_inputs']
            + $amounts['allocated_labor']
            + $amounts['allocated_equipment']
            + $amounts['allocated_other']
            + $amounts['allocated_insurance']
            + $amounts['allocated_training_visits']
            + $amounts['allocated_irrigation']
            + $amounts['allocated_mulching'];
        if ($allocations > $amounts['total_budget'] + 0.001) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Allocated funds cannot exceed the total budget.',
            ], 422);
        }

        return array_merge([
            'farm_id' => $farmId,
            'budget_year' => $year,
            'budget_name' => $name,
        ], $amounts);
    }
}
