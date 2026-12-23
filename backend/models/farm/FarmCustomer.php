<?php

class FarmCustomer extends Model
{
    use FarmRelations;

    protected $table = 'farm_customers';

    protected $fillable = [
        'farm_id',
        'full_name',
        'phone',
        'email',
    ];

    public function farm($customerId)
    {
        return $this->belongsTo($customerId, 'farm_id', 'farms');
    }

    public function revenues($customerId)
    {
        return $this->hasMany($customerId, 'farm_revenues', 'farm_customer_id');
    }

    public function hasRevenues($customerId)
    {
        $statement = $this->db->prepare(
            'SELECT `id` FROM `farm_revenues` WHERE `farm_customer_id` = ? LIMIT 1'
        );
        $statement->bind_param('i', $customerId);
        $statement->execute();

        return (bool) $statement->get_result()->fetch_assoc();
    }
}
