<?php

class FarmInputMovement extends Model
{
    use FarmRelations;

    protected $table = 'farm_input_movements';

    protected $fillable = [
        'farm_input_id',
        'batch_id',
        'reference_id',
        'movement_type',
        'quantity_delta',
        'balance_before',
        'balance_after',
        'unit_cost',
        'total_cost',
        'input_cost_currency',
        'employee_id',
        'created_by',
        'notes',
    ];

    public function farmInput($movementId)
    {
        return $this->belongsTo($movementId, 'farm_input_id', 'farm_inputs');
    }

    public function batch($movementId)
    {
        return $this->belongsTo($movementId, 'batch_id', 'farm_input_batches');
    }
}
