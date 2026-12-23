<?php

class FarmBudget extends Model
{
    use FarmRelations;

    protected $table = 'farm_budgets';

    protected $fillable = [
        'farm_id',
        'budget_year',
        'budget_name',
        'total_budget',
        'allocated_inputs',
        'allocated_labor',
        'allocated_equipment',
        'allocated_other',
    ];

    public function farm($budgetId)
    {
        return $this->belongsTo($budgetId, 'farm_id', 'farms');
    }

    public function expenses($budgetId)
    {
        return $this->hasMany($budgetId, 'farm_expenses', 'budget_id');
    }
}
