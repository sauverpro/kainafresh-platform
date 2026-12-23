<?php

class WaterResource extends Model
{
    use FarmRelations;

    protected $table = 'water_resources';

    protected $fillable = [
        'source_name',
        'source_type',
        'farm_id',
        'capacity',
        'location',
        'latitude',
        'longitude',
        'quality',
        'status',
    ];

    public function farm($waterResourceId)
    {
        return $this->belongsTo($waterResourceId, 'farm_id', 'farms');
    }
}
