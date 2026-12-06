<?php

class FarmEquipment extends Model
{
    use FarmRelations;

    protected $table = 'farm_equipments';

    protected $fillable = [
        'farm_id',
        'equipment_name',
        'equipment_type',
        'equipment_brand',
        'equipment_model',
        'equipment_serial_number',
        'equipment_purchase_date',
        'unit_cost',
        'quantity',
        'total_cost',
        'equipment_condition',
        'current_value',
        'equipment_location',
        'depreciation_rate',
    ];

    public function farm($equipmentId)
    {
        return $this->belongsTo($equipmentId, 'farm_id', 'farms');
    }

    public function maintenances($equipmentId)
    {
        return $this->hasMany($equipmentId, 'farm_equipment_maintenances', 'farm_equipment_id');
    }
}
