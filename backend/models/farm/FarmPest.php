<?php

class FarmPest extends Model
{
    use FarmRelations;

    protected $table = 'farm_pests';

    protected $fillable = [
        'farm_id',
        'crop_zone_id',
        'crop_plan_id',
        'pest_name',
        'pest_type',
        'pest_severity',
        'reported_by',
        'affected_area',
        'date_reported',
        'location',
        'pest_control_notes',
        'status',
    ];

    public function farm($pestId)
    {
        return $this->belongsTo($pestId, 'farm_id', 'farms');
    }

    public function cropZone($pestId)
    {
        return $this->belongsTo($pestId, 'crop_zone_id', 'crop_zones');
    }

    public function cropPlan($pestId)
    {
        return $this->belongsTo($pestId, 'crop_plan_id', 'crop_plans');
    }

    public function reporter($pestId)
    {
        return $this->belongsTo($pestId, 'reported_by', 'employee_profiles');
    }

    public function treatments($pestId)
    {
        return $this->hasMany($pestId, 'farm_pest_treatments', 'farm_pest_id');
    }

    public function evaluations($pestId)
    {
        return $this->hasMany($pestId, 'farm_pest_evaluation', 'farm_pest_id');
    }
}
