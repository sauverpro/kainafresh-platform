<?php

class FarmExpenseController extends FarmFinanceController
{
    private $expenseModel;
    private $budgetModel;
    private $employeeModel;

    private $categories = ['Labor', 'Inputs', 'Equipment', 'Utilities', 'Other'];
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
            'employee_id', 'labor_name',
        ]));
        if (!$payload) {
            $this->jsonResponse(['success' => false, 'message' => 'No expense fields provided'], 422);
        }

        $payload = $this->validatedPayload(array_merge($existing, $payload));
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

    private function validatedPayload($data)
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

        $budgetId = null;
        if (!empty($data['budget_id'])) {
            $budgetId = (int) $data['budget_id'];
            $budget = $budgetId > 0 ? $this->budgetModel->find($budgetId) : null;
            if (!$budget || (int) $budget['farm_id'] !== $farmId) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Select a budget that belongs to the selected farm.',
                ], 422);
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
            'amount' => round((float) $data['amount'], 2),
            'payment_method' => $paymentMethod,
            'supplier_name' => $this->optionalText($data['supplier_name'] ?? null),
            'receipt_number' => $this->optionalText($data['receipt_number'] ?? null),
            'description' => $description,
            'employee_id' => $employeeId,
            'labor_name' => $laborName,
            'salary_reference' => $salaryReference,
        ];
    }
}
