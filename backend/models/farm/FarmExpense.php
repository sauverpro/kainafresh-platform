<?php

class FarmExpense extends Model
{
    use FarmRelations;

    protected $table = 'farm_expenses';

    protected $fillable = [
        'farm_id',
        'budget_id',
        'expense_date',
        'category',
        'amount',
        'payment_method',
        'supplier_name',
        'receipt_number',
        'description',
        'employee_id',
        'labor_name',
        'salary_reference',
        'is_emergency',
        'emergency_reason',
    ];

    public function farm($expenseId)
    {
        return $this->belongsTo($expenseId, 'farm_id', 'farms');
    }

    public function budget($expenseId)
    {
        return $this->belongsTo($expenseId, 'budget_id', 'farm_budgets');
    }

    public function employee($expenseId)
    {
        return $this->belongsTo($expenseId, 'employee_id', 'employee_profiles');
    }

    public function hasExpensesForBudget($budgetId)
    {
        $statement = $this->db->prepare(
            'SELECT `id` FROM `farm_expenses` WHERE `budget_id` = ? LIMIT 1'
        );
        $statement->bind_param('i', $budgetId);
        $statement->execute();

        return (bool) $statement->get_result()->fetch_assoc();
    }

    public function budgetCategorySpent($budgetId, $category, $excludingExpenseId = null)
    {
        $sharedOtherAllocation = in_array($category, ['Utilities', 'Other'], true);
        $inputAllocation = $category === 'Inputs';
        $sql = 'SELECT COALESCE(SUM(`amount`), 0) AS `total`
                FROM `farm_expenses`
                WHERE `budget_id` = ? AND `is_emergency` = 0';
        if ($sharedOtherAllocation) {
            $sql .= " AND `category` IN ('Utilities', 'Other')";
        } elseif ($inputAllocation) {
            $sql .= " AND `category` IN (
                'Inputs',
                'Seeds/Seedlings',
                'Organic Manure/Compost',
                'Fertilizer',
                'Pesticides',
                'Fungicides'
            )";
        } else {
            $sql .= ' AND `category` = ?';
        }
        if ($excludingExpenseId !== null) {
            $sql .= ' AND `id` != ?';
        }

        $statement = $this->db->prepare($sql);
        if (($sharedOtherAllocation || $inputAllocation) && $excludingExpenseId !== null) {
            $statement->bind_param('ii', $budgetId, $excludingExpenseId);
        } elseif ($sharedOtherAllocation || $inputAllocation) {
            $statement->bind_param('i', $budgetId);
        } elseif ($excludingExpenseId !== null) {
            $statement->bind_param('isi', $budgetId, $category, $excludingExpenseId);
        } else {
            $statement->bind_param('is', $budgetId, $category);
        }
        $statement->execute();
        $row = $statement->get_result()->fetch_assoc();

        return (float) ($row['total'] ?? 0);
    }
}
