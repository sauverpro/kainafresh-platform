<?php

class FarmInputBatch extends Model
{
    use FarmRelations;

    protected $table = 'farm_input_batches';

    protected $fillable = [
        'farm_input_id',
        'received_quantity',
        'remaining_quantity',
        'unit_cost',
        'input_cost_currency',
        'supplier_name',
        'supplier_contact',
        'purchase_date',
        'expiry_date',
        'storage_location',
        'created_by',
        'notes',
    ];

    public function farmInput($batchId)
    {
        return $this->belongsTo($batchId, 'farm_input_id', 'farm_inputs');
    }
}
