<?php

class FarmExpenseController extends FarmFinanceController
{
    private $expenseModel;
    private $budgetModel;
    private $employeeModel;

    private $categories = [
        'Labor',
        'Inputs',
        'Seeds/Seedlings',
        'Organic Manure/Compost',
        'Fertilizer',
        'Pesticides',
        'Fungicides',
        'Insurance',
        'Training/Visits',
        'Irrigation',
        'Mulching',
        'Equipment',
        'Utilities',
        'Other',
    ];
    private $paymentMethods = ['Cash', 'Bank Transfer', 'Mobile Money', 'Card', 'Credit', 'Other'];

    public function __construct()
    {
        parent::__construct();
        $this->expenseModel = new FarmExpense();
        $this->budgetModel = new FarmBudget();
        $this->employeeModel = new EmployeeProfile();
    }

    public function index()
    {
        $this->jsonResponse(['success' => true, 'data' => $this->expenseModel->all()]);
    }

    public function show($id)
    {
        $id = (int) $id;
        $expense = $id > 0 ? $this->expenseModel->find($id) : null;
        if (!$expense) {
            $this->jsonResponse(['success' => false, 'message' => 'Expense not found'], 404);
        }

        $this->jsonResponse(['success' => true, 'data' => $expense]);
    }

    public function store()
    {
        $payload = $this->validatedPayload($this->getRequestData());
        $expense = $this->expenseModel->create($payload);
        if (!$expense) {
            $this->jsonResponse(['success' => false, 'message' => 'Expense could not be recorded'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Expense recorded successfully',
            'data' => $expense,
        ], 201);
    }

    public function update($id)
    {
        $id = (int) $id;
        $existing = $id > 0 ? $this->expenseModel->find($id) : null;
        if (!$existing) {
            $this->jsonResponse(['success' => false, 'message' => 'Expense not found'], 404);
        }

        $data = $this->getRequestData();
        $payload = array_intersect_key($data, array_flip([
            'farm_id', 'budget_id', 'expense_date', 'category', 'amount',
            'payment_method', 'supplier_name', 'receipt_number', 'description',
            'employee_id', 'labor_name', 'is_emergency', 'emergency_reason',
        ]));
        if (!$payload) {
            $this->jsonResponse(['success' => false, 'message' => 'No expense fields provided'], 422);
        }

        $payload = $this->validatedPayload(array_merge($existing, $payload), $id);
        if (!$this->expenseModel->update($id, $payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'Expense could not be updated'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Expense updated successfully',
            'data' => $this->expenseModel->find($id),
        ]);
    }

    public function delete($id)
    {
        $id = (int) $id;
        if ($id <= 0 || !$this->expenseModel->find($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Expense not found'], 404);
        }
        if (!$this->expenseModel->delete($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Expense could not be deleted'], 500);
        }

        $this->jsonResponse(['success' => true, 'message' => 'Expense deleted successfully']);
    }

    private function validatedPayload($data, $excludingExpenseId = null)
    {
        $farmId = $this->requireFarm($data['farm_id'] ?? 0);
        $date = $data['expense_date'] ?? '';
        $category = trim((string) ($data['category'] ?? ''));
        $paymentMethod = trim((string) ($data['payment_method'] ?? ''));
        $description = trim((string) ($data['description'] ?? ''));
        if (!$this->isValidDate($date)) {
            $this->jsonResponse(['success' => false, 'message' => 'Enter a valid expense date.'], 422);
        }
        if (!in_array($category, $this->categories, true)) {
            $this->jsonResponse(['success' => false, 'message' => 'Choose a valid expense category.'], 422);
        }
        if (!in_array($paymentMethod, $this->paymentMethods, true)) {
            $this->jsonResponse(['success' => false, 'message' => 'Choose a valid payment method.'], 422);
        }
        if (!$this->isPositiveAmount($data['amount'] ?? null)) {
            $this->jsonResponse(['success' => false, 'message' => 'Expense amount must be greater than zero.'], 422);
        }
        if ($description === '') {
            $this->jsonResponse(['success' => false, 'message' => 'Expense description is required.'], 422);
        }

        $isEmergency = filter_var(
            $data['is_emergency'] ?? false,
            FILTER_VALIDATE_BOOLEAN,
            FILTER_NULL_ON_FAILURE
        );
        if ($isEmergency === null) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid emergency expense selection.'], 422);
        }

        $amount = round((float) $data['amount'], 2);
        $budgetId = null;
        $emergencyReason = $this->optionalText($data['emergency_reason'] ?? null);
        if ($isEmergency) {
            if (!empty($data['budget_id'])) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Emergency expenses cannot be charged to an allocated budget.',
                ], 422);
            }
            if ($emergencyReason === null) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Provide a reason for this unbudgeted emergency expense.',
                ], 422);
            }
        } else {
            if (empty($data['budget_id'])) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Select an activity budget or mark this as an emergency expense.',
                ], 422);
            }
            $budgetId = (int) $data['budget_id'];
            $budget = $budgetId > 0 ? $this->budgetModel->find($budgetId) : null;
            if (!$budget || (int) $budget['farm_id'] !== $farmId) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Select a budget that belongs to the selected farm.',
                ], 422);
            }
            if ((int) $budget['budget_year'] !== (int) substr($date, 0, 4)) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Select a budget for the same financial year as the expense.',
                ], 422);
            }

            $allocationField = [
                'Labor' => 'allocated_labor',
                'Inputs' => 'allocated_inputs',
                'Seeds/Seedlings' => 'allocated_seeds',
                'Organic Manure/Compost' => 'allocated_organic_manure',
                'Fertilizer' => 'allocated_fertilizer',
                'Pesticides' => 'allocated_pesticides',
                'Fungicides' => 'allocated_fungicides',
                'Insurance' => 'allocated_insurance',
                'Training/Visits' => 'allocated_training_visits',
                'Irrigation' => 'allocated_irrigation',
                'Mulching' => 'allocated_mulching',
                'Equipment' => 'allocated_equipment',
                'Utilities' => 'allocated_other',
                'Other' => 'allocated_other',
            ][$category];
            $allocation = (float) $budget[$allocationField];
            $spent = $this->expenseModel->budgetCategorySpent(
                $budgetId,
                $category,
                $excludingExpenseId
            );
            $remaining = max(0, $allocation - $spent);
            if ($amount > $remaining + 0.001) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => sprintf(
                        'This budget has only RWF %s remaining for %s.',
                        number_format($remaining, 2),
                        strtolower($category)
                    ),
                ], 422);
            }
            if (in_array($category, [
                'Seeds/Seedlings',
                'Organic Manure/Compost',
                'Fertilizer',
                'Pesticides',
                'Fungicides',
            ], true)) {
                $inputsSpent = $this->expenseModel->budgetCategorySpent(
                    $budgetId,
                    'Inputs',
                    $excludingExpenseId
                );
                $inputsRemaining = max(
                    0,
                    (float) $budget['allocated_inputs'] - $inputsSpent
                );
                if ($amount > $inputsRemaining + 0.001) {
                    $this->jsonResponse([
                        'success' => false,
                        'message' => sprintf(
                            'This budget has only RWF %s remaining for all Inputs.',
                            number_format($inputsRemaining, 2)
                        ),
                    ], 422);
                }
            }
        }

        $employeeId = null;
        $laborName = null;
        $salaryReference = null;
        if ($category === 'Labor') {
            if (!empty($data['employee_id'])) {
                $employeeId = (int) $data['employee_id'];
                $employee = $employeeId > 0
                    ? $this->employeeModel->findEmployee($employeeId)
                    : null;
                if (!$employee) {
                    $this->jsonResponse([
                        'success' => false,
                        'message' => 'Select a valid employee for this labor expense.',
                    ], 422);
                }
                $laborName = trim((string) $employee['fullname']);
                $salary = $employee['salary_rwf'] ?? null;
                if (
                    !is_numeric($salary) ||
                    !is_finite((float) $salary) ||
                    (float) $salary < 0
                ) {
                    $this->jsonResponse([
                        'success' => false,
                        'message' => 'Update this employee with a valid salary before recording labor.',
                    ], 422);
                }
                $salaryReference = round((float) $salary, 2);
            } else {
                $laborName = trim((string) ($data['labor_name'] ?? ''));
                if ($laborName === '') {
                    $this->jsonResponse([
                        'success' => false,
                        'message' => 'Enter the name or description of the non-employee labor.',
                    ], 422);
                }
            }
        }

        return [
            'farm_id' => $farmId,
            'budget_id' => $budgetId,
            'expense_date' => $date,
            'category' => $category,
            'amount' => $amount,
            'payment_method' => $paymentMethod,
            'supplier_name' => $this->optionalText($data['supplier_name'] ?? null),
            'receipt_number' => $this->optionalText($data['receipt_number'] ?? null),
            'description' => $description,
            'employee_id' => $employeeId,
            'labor_name' => $laborName,
            'salary_reference' => $salaryReference,
            'is_emergency' => $isEmergency ? 1 : 0,
            'emergency_reason' => $isEmergency ? $emergencyReason : null,
        ];
    }
}
