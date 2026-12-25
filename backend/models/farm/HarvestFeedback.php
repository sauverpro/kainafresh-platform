<?php

class HarvestFeedback extends Model
{
    protected $table = 'harvest_feedback';

    protected $fillable = [
        'harvest_id',
        'farm_revenue_id',
        'feedback_date',
        'feedback',
    ];

    private $detailSql = '
        SELECT `f`.*,
               `h`.`harvest_date`, `h`.`harvest_unit`, `h`.`yield_unit`,
               `p`.`crop_name`, `p`.`crop_variety`,
               `z`.`zone_name`, `z`.`farm_id`, `fm`.`farm_name`,
               `fc`.`full_name` AS `farm_customer_name`,
               `c`.`first_name`, `c`.`last_name`,
               `r`.`id` AS `recall_id`, `r`.`variety`, `r`.`delivery_date`,
               `r`.`delivery_time`, `r`.`reason`, `r`.`recalled_quantity`,
               `r`.`action_taken`,
               `r`.`replaced_quantity`,
               ROUND((`r`.`recalled_quantity` - `r`.`replaced_quantity`) * `s`.`unit_price`, 2)
                   AS `refund_amount`,
               (SELECT COALESCE(SUM(`w`.`quantity`), 0) FROM `stock_write_offs` `w`
                WHERE `w`.`harvest_recall_id` = `r`.`id`) AS `written_off_quantity`
        FROM `harvest_feedback` `f`
        INNER JOIN `havests` `h` ON `h`.`id` = `f`.`harvest_id`
        LEFT JOIN `crop_plans` `p` ON `p`.`id` = `h`.`crop_plan_id`
        LEFT JOIN `crop_zones` `z` ON `z`.`id` = `p`.`crop_zone_id`
        LEFT JOIN `farms` `fm` ON `fm`.`id` = `z`.`farm_id`
        LEFT JOIN `farm_revenues` `s` ON `s`.`id` = `f`.`farm_revenue_id`
        LEFT JOIN `farm_customers` `fc` ON `fc`.`id` = `s`.`farm_customer_id`
        LEFT JOIN `customers` `c` ON `c`.`id` = `s`.`customer_id`
        LEFT JOIN `harvest_recalls` `r` ON `r`.`harvest_feedback_id` = `f`.`id`';

    public function allWithDetails()
    {
        $result = $this->db->query(
            $this->detailSql . ' ORDER BY `f`.`feedback_date` DESC, `f`.`id` DESC'
        );

        return array_map([$this, 'formatDetails'], $this->fetchAll($result));
    }

    public function findWithDetails($id)
    {
        $statement = $this->db->prepare($this->detailSql . ' WHERE `f`.`id` = ?');
        $statement->bind_param('i', $id);
        $statement->execute();
        $row = $this->fetchOne($statement->get_result());

        return $row ? $this->formatDetails($row) : null;
    }

    public function existsForHarvest($harvestId)
    {
        return $this->existsFor('harvest_id', $harvestId);
    }

    public function existsForSale($revenueId)
    {
        return $this->existsFor('farm_revenue_id', $revenueId);
    }

    private function existsFor($column, $id)
    {
        $statement = $this->db->prepare(
            "SELECT `id` FROM `harvest_feedback` WHERE `$column` = ? LIMIT 1"
        );
        $statement->bind_param('i', $id);
        $statement->execute();

        return (bool) $statement->get_result()->fetch_assoc();
    }

    private function formatDetails($row)
    {
        $registeredName = trim(($row['first_name'] ?? '') . ' ' . ($row['last_name'] ?? ''));
        $row['customer_name'] = $row['farm_customer_name']
            ?: ($registeredName === '' ? null : $registeredName);

        $recall = $row['recall_id'] === null ? null : ['id' => $row['recall_id']];
        foreach ([
            'variety', 'delivery_date', 'delivery_time', 'reason',
            'recalled_quantity', 'action_taken', 'refund_amount',
            'replaced_quantity', 'written_off_quantity',
        ] as $field) {
            if ($recall !== null) {
                $recall[$field] = $row[$field];
            }
            unset($row[$field]);
        }
        unset($row['recall_id'], $row['farm_customer_name'], $row['first_name'], $row['last_name']);
        $row['recall'] = $recall;

        return $row;
    }
}
