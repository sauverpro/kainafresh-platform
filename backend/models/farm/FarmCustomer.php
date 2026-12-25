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
        'address',
        'tin_number',
        'buyer_market',
        'buyer_type',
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

    public function findByPhone($farmId, $phone)
    {
        $statement = $this->db->prepare(
            'SELECT * FROM `farm_customers`
             WHERE `farm_id` = ? AND `phone` = ?
             ORDER BY `id` ASC LIMIT 1'
        );
        $statement->bind_param('is', $farmId, $phone);
        $statement->execute();

        return $this->fetchOne($statement->get_result());
    }
}
