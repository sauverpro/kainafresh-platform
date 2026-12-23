<?php

class FarmRevenue extends Model
{
    use FarmRelations;

    protected $table = 'farm_revenues';

    protected $fillable = [
        'farm_id',
        'harvest_id',
        'customer_id',
        'farm_customer_id',
        'revenue_date',
        'sale_description',
        'quantity_sold',
        'unit_price',
        'total_amount',
        'payment_method',
        'invoice_number',
    ];

    public function farm($revenueId)
    {
        return $this->belongsTo($revenueId, 'farm_id', 'farms');
    }

    public function harvest($revenueId)
    {
        return $this->belongsTo($revenueId, 'harvest_id', 'havests');
    }

    public function customer($revenueId)
    {
        return $this->belongsTo($revenueId, 'customer_id', 'customers');
    }

    public function farmCustomer($revenueId)
    {
        return $this->belongsTo($revenueId, 'farm_customer_id', 'farm_customers');
    }
}
