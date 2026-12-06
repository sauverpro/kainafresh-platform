<?php

class FarmEquipmentMaintenance extends Model
{
    use FarmRelations;

    protected $table = 'farm_equipment_maintenances';

    protected $fillable = [
        'farm_id',
        'farm_equipment_id',
        'maintenance_type',
        'maintenance_date',
        'maintenance_cost',
        'maintenance_notes',
        'status',
        'completion_date',
        'completion_notes',
        'completed_by',
    ];

    public function farm($maintenanceId)
    {
        return $this->belongsTo($maintenanceId, 'farm_id', 'farms');
    }

    public function equipment($maintenanceId)
    {
        return $this->belongsTo($maintenanceId, 'farm_equipment_id', 'farm_equipments');
    }
}
