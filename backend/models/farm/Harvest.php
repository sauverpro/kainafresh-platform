<?php

class Harvest extends Model
{
    use FarmRelations;

    protected $table = 'havests';

    protected $fillable = [
        'crop_plan_id',
        'harvest_date',
        'harvest_quantity',
        'yield_unit',
        'harvested_yield',
        'harvest_unit',
        'weather_conditions',
        'quality',
        'harvested_by',
        'notes',
        'status',
        'harvest_quality',
    ];

    public function cropPlan($harvestId)
    {
        return $this->belongsTo($harvestId, 'crop_plan_id', 'crop_plans');
    }

    public function harvestedBy($harvestId)
    {
        return $this->belongsTo($harvestId, 'harvested_by', 'employee_profiles');
    }
}
