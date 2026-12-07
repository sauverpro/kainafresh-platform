<?php

class CropPlan extends Model
{
    use FarmRelations;

    protected $table = 'crop_plans';

    protected $fillable = [
        'crop_zone_id',
        'crop_name',
        'crop_variety',
        'planting_date',
        'harvest_date',
        'expected_yield',
        'yield_unit',
        'season',
        'year',
        'status',
    ];

    public function cropZone($cropPlanId)
    {
        return $this->belongsTo($cropPlanId, 'crop_zone_id', 'crop_zones');
    }

    public function harvests($cropPlanId)
    {
        return $this->hasMany($cropPlanId, 'havests', 'crop_plan_id');
    }

    public function inputUsages($cropPlanId)
    {
        return $this->hasMany($cropPlanId, 'farm_input_usage', 'crop_plan_id');
    }

    public function pests($cropPlanId)
    {
        return $this->hasMany($cropPlanId, 'farm_pests', 'crop_plan_id');
    }
}
