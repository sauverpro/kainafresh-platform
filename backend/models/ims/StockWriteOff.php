<?php

class StockWriteOff extends Model
{
    protected $table = 'stock_write_offs';

    protected $fillable = [
        'harvest_recall_id',
        'quantity',
        'write_off_date',
        'disposal_method',
        'reason',
        'recorded_by',
        'recorded_by_name',
    ];

    /**
     * Every write-off with the crop, harvest and customer it was lost on.
     * `loss_value` is the quantity at the price the customer was charged.
     */
    public function allWithDetails()
    {
        $result = $this->db->query("
            SELECT `w`.*,
                   ROUND(`w`.`quantity` * `s`.`unit_price`, 2) AS `loss_value`,
                   `f`.`harvest_id`, `h`.`harvest_date`,
                   COALESCE(NULLIF(`h`.`harvest_unit`, ''), `h`.`yield_unit`) AS `unit`,
                   `p`.`crop_name`, `r`.`variety`,
                   `s`.`farm_customer_id`, `s`.`customer_id`,
                   `fc`.`full_name` AS `farm_customer_name`,
                   `c`.`first_name`, `c`.`last_name`
            FROM `stock_write_offs` `w`
            INNER JOIN `harvest_recalls` `r` ON `r`.`id` = `w`.`harvest_recall_id`
            INNER JOIN `harvest_feedback` `f` ON `f`.`id` = `r`.`harvest_feedback_id`
            INNER JOIN `havests` `h` ON `h`.`id` = `f`.`harvest_id`
            LEFT JOIN `crop_plans` `p` ON `p`.`id` = `h`.`crop_plan_id`
            LEFT JOIN `farm_revenues` `s` ON `s`.`id` = `f`.`farm_revenue_id`
            LEFT JOIN `farm_customers` `fc` ON `fc`.`id` = `s`.`farm_customer_id`
            LEFT JOIN `customers` `c` ON `c`.`id` = `s`.`customer_id`
            ORDER BY `w`.`write_off_date` DESC, `w`.`id` DESC
        ");

        return array_map(function ($row) {
            $registeredName = trim(($row['first_name'] ?? '') . ' ' . ($row['last_name'] ?? ''));
            $row['customer_name'] = $row['farm_customer_name']
                ?: ($registeredName === '' ? null : $registeredName);
            unset($row['farm_customer_name'], $row['first_name'], $row['last_name']);

            return $row;
        }, $this->fetchAll($result));
    }

    public function writtenOffQuantity($recallId)
    {
        $statement = $this->db->prepare(
            'SELECT COALESCE(SUM(`quantity`), 0) AS `quantity`
             FROM `stock_write_offs` WHERE `harvest_recall_id` = ?'
        );
        $statement->bind_param('i', $recallId);
        $statement->execute();

        return (float) $statement->get_result()->fetch_assoc()['quantity'];
    }
}
