<?php

class FarmRiskAssessment extends Model
{
    use FarmRelations;

    protected $table = 'farm_risk_assessments';

    protected $fillable = [
        'farm_id',
        'risk_area',
        'risk_type',
        'risk_description',
        'root_causes',
        'likelihood',
        'severity',
        'risk_score',
        'ranking',
        'status',
        'mitigation_measures',
        'responsible_person',
        'review_date',
    ];

    public function farm($riskAssessmentId)
    {
        return $this->belongsTo($riskAssessmentId, 'farm_id', 'farms');
    }
}
