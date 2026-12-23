<?php

class Farm extends Model
{
    use FarmRelations;

    protected $table = 'farms';
    protected $primaryKey = 'id';

    protected $fillable = [
        'farm_name',
        'farm_size',
        'farm_location',
        'latitude',
        'longitude',
        'farm_manager_id',
        'field_boundaries',
        'status',
    ];

    // create a new farm
    public function createFarm($data)
    {
        return $this->create($data);
    }

    public function manager($farmId)
    {
        return $this->belongsTo($farmId, 'farm_manager_id', 'employee_profiles');
    }

    public function cropZones($farmId)
    {
        return $this->hasMany($farmId, 'crop_zones', 'farm_id');
    }

    public function waterResources($farmId)
    {
        return $this->hasMany($farmId, 'water_resources', 'farm_id');
    }

    public function inputs($farmId)
    {
        return $this->hasMany($farmId, 'farm_inputs', 'farm_id');
    }

    public function inputUsage($farmId)
    {
        return $this->hasMany($farmId, 'farm_input_usage', 'farm_id');
    }

    public function pests($farmId)
    {
        return $this->hasMany($farmId, 'farm_pests', 'farm_id');
    }

    public function pestTreatments($farmId)
    {
        return $this->hasMany($farmId, 'farm_pest_treatments', 'farm_id');
    }

    public function pestEvaluations($farmId)
    {
        return $this->hasMany($farmId, 'farm_pest_evaluation', 'farm_id');
    }

    public function equipment($farmId)
    {
        return $this->hasMany($farmId, 'farm_equipments', 'farm_id');
    }

    public function equipmentMaintenances($farmId)
    {
        return $this->hasMany($farmId, 'farm_equipment_maintenances', 'farm_id');
    }

    public function budgets($farmId)
    {
        return $this->hasMany($farmId, 'farm_budgets', 'farm_id');
    }

    public function expenses($farmId)
    {
        return $this->hasMany($farmId, 'farm_expenses', 'farm_id');
    }

    public function revenues($farmId)
    {
        return $this->hasMany($farmId, 'farm_revenues', 'farm_id');
    }

    public function customers($farmId)
    {
        return $this->hasMany($farmId, 'farm_customers', 'farm_id');
    }

    public function riskAssessments($farmId)
    {
        return $this->hasMany($farmId, 'farm_risk_assessments', 'farm_id');
    }
}