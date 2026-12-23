<?php

class FarmInput extends Model
{
    use FarmRelations;

    protected $table = 'farm_inputs';

    protected $fillable = [
        'farm_id',
        'input_name',
        'input_type',
        'input_quantity',
        'input_unit',
        'supplier_name',
        'supplier_contact',
        'purchase_date',
        'expiry_date',
        'initial_stock',
        'current_stock',
        'minimum_stock',
        'input_cost',
        'input_cost_currency',
        'total_cost',
        'storage_location',
    ];

    public function farm($farmInputId)
    {
        return $this->belongsTo($farmInputId, 'farm_id', 'farms');
    }

    public function usageRecords($farmInputId)
    {
        return $this->hasMany($farmInputId, 'farm_input_usage', 'farm_input_id');
    }

    public function pestTreatments($farmInputId)
    {
        return $this->hasMany($farmInputId, 'farm_pest_treatments', 'treatment_used');
    }
}
