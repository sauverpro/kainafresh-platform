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
        'delivery_vehicle_plate',
        'delivery_driver_name',
        'delivery_driver_id',
        'delivery_destination',
        'delivery_date',
        'delivery_time',
        'delivery_note',
        'delivery_note_name',
        'delivered_at',
    ];

    // Refunds are derived from recalls so they always follow the sale's price.
    // Replaced quantities were still paid for, so they are not refunded.
    private $selectSql = '
        SELECT `s`.*, COALESCE(`q`.`quantity`, 0) AS `recalled_quantity`,
               COALESCE(`q`.`replaced`, 0) AS `replaced_quantity`
        FROM `farm_revenues` `s`
        LEFT JOIN (
            SELECT `f`.`farm_revenue_id`, SUM(`r`.`recalled_quantity`) AS `quantity`,
                   SUM(`r`.`replaced_quantity`) AS `replaced`
            FROM `harvest_recalls` `r`
            INNER JOIN `harvest_feedback` `f` ON `f`.`id` = `r`.`harvest_feedback_id`
            GROUP BY `f`.`farm_revenue_id`
        ) `q` ON `q`.`farm_revenue_id` = `s`.`id`';

    public function all()
    {
        $rows = $this->fetchAll($this->db->query($this->selectSql));

        return array_map([$this, 'withRefund'], $rows);
    }

    public function find($id)
    {
        $statement = $this->db->prepare($this->selectSql . ' WHERE `s`.`id` = ?');
        $statement->bind_param('i', $id);
        $statement->execute();
        $row = $this->fetchOne($statement->get_result());

        return $row ? $this->withRefund($row) : null;
    }

    private function withRefund($row)
    {
        $total = (float) $row['total_amount'];
        $refund = min(
            $total,
            round(
                ((float) $row['recalled_quantity'] - (float) $row['replaced_quantity'])
                    * (float) $row['unit_price'],
                2
            )
        );
        $row['refund_amount'] = number_format($refund, 2, '.', '');
        $row['net_amount'] = number_format($total - $refund, 2, '.', '');

        return $row;
    }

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
