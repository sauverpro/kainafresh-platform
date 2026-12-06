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
}
