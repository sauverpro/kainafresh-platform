<?php

class CropZone extends Model
{
    use FarmRelations;

    protected $table = 'crop_zones';

    protected $fillable = [
        'zone_name',
        'zone_size',
        'farm_id',
        'soil_type',
        'current_crop',
        'status',
    ];

    public function farm($cropZoneId)
    {
        return $this->belongsTo($cropZoneId, 'farm_id', 'farms');
    }

    public function cropPlans($cropZoneId)
    {
        return $this->hasMany($cropZoneId, 'crop_plans', 'crop_zone_id');
    }

    public function pests($cropZoneId)
    {
        return $this->hasMany($cropZoneId, 'farm_pests', 'crop_zone_id');
    }
}
