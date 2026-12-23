<?php

class FarmPestEvaluation extends Model
{
    use FarmRelations;

    protected $table = 'farm_pest_evaluation';

    protected $fillable = [
        'farm_pest_id',
        'evaluated_by',
        'farm_id',
        'evaluation_date',
        'treatment_effectiveness',
        'current_pest_severity',
        'followup_required',
        'followup_date',
        'evaluation_notes',
        'status',
    ];

    public function pest($evaluationId)
    {
        return $this->belongsTo($evaluationId, 'farm_pest_id', 'farm_pests');
    }

    public function evaluator($evaluationId)
    {
        return $this->belongsTo($evaluationId, 'evaluated_by', 'employee_profiles');
    }

    public function farm($evaluationId)
    {
        return $this->belongsTo($evaluationId, 'farm_id', 'farms');
    }
}
