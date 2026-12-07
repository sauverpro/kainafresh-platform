<?php

class FarmPestTreatment extends Model
{
    use FarmRelations;

    protected $table = 'farm_pest_treatments';

    protected $fillable = [
        'farm_pest_id',
        'farm_input_usage_id',
        'treated_by',
        'treatment_used',
        'farm_id',
        'application_method',
        'treatment_date',
        'treatment_notes',
        'dosage_used',
        'dosage_unit',
        'treatment_effectiveness',
        'treatment_cost',
        'weather_conditions',
        'next_treatment_date',
        'status',
    ];

    public function pest($treatmentId)
    {
        return $this->belongsTo($treatmentId, 'farm_pest_id', 'farm_pests');
    }

    public function inputUsage($treatmentId)
    {
        return $this->belongsTo($treatmentId, 'farm_input_usage_id', 'farm_input_usage');
    }

    public function treatedBy($treatmentId)
    {
        return $this->belongsTo($treatmentId, 'treated_by', 'employee_profiles');
    }

    public function input($treatmentId)
    {
        return $this->belongsTo($treatmentId, 'treatment_used', 'farm_inputs');
    }

    public function farm($treatmentId)
    {
        return $this->belongsTo($treatmentId, 'farm_id', 'farms');
    }
}
