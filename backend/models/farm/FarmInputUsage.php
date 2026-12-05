<?php

class FarmInputUsage extends Model
{
    use FarmRelations;

    protected $table = 'farm_input_usage';

    protected $fillable = [
        'farm_input_id',
        'employee_id',
        'farm_id',
        'quantity_used',
        'usage_date',
        'application_method',
        'usage_notes',
        'status',
    ];

    public function farmInput($usageId)
    {
        return $this->belongsTo($usageId, 'farm_input_id', 'farm_inputs');
    }

    public function employee($usageId)
    {
        return $this->belongsTo($usageId, 'employee_id', 'employee_profiles');
    }

    public function farm($usageId)
    {
        return $this->belongsTo($usageId, 'farm_id', 'farms');
    }
}
