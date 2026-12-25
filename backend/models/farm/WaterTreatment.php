<?php

class WaterTreatment extends Model
{
    protected $table = 'water_treatments';

    protected $fillable = [
        'water_resource_id',
        'treatment_date',
        'treatment_method',
        'product_used',
        'dosage',
        'treated_by',
        'next_treatment_date',
        'notes',
    ];

    public function newestFirst()
    {
        return $this->fetchAll($this->db->query(
            "SELECT * FROM `{$this->table}` ORDER BY `treatment_date` DESC, `id` DESC"
        ));
    }
}
