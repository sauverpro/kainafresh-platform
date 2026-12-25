<?php

class InputBatch extends Model
{
    protected $table = 'input_batches';

    protected $fillable = ['farm_input_id', 'batch_code', 'expiry_date', 'created_by'];

    /**
     * Every batch with its stock totals and the details of its latest purchase,
     * which are used to fill in the next one.
     */
    public function allWithDetails()
    {
        $result = $this->db->query(
            'SELECT `b`.*, `i`.`input_name`, `i`.`input_unit`, `i`.`farm_id`,
                    COALESCE(`t`.`receipt_count`, 0) AS `receipt_count`,
                    COALESCE(`t`.`received_quantity`, 0) AS `received_quantity`,
                    COALESCE(`t`.`remaining_quantity`, 0) AS `remaining_quantity`,
                    `r`.`supplier_name`, `r`.`supplier_contact`, `r`.`unit_cost`,
                    `r`.`input_cost_currency`, `r`.`storage_location`,
                    `r`.`purchase_date` AS `last_received_on`,
                    `c`.`id` AS `compost_batch_id`
             FROM `input_batches` `b`
             INNER JOIN `farm_inputs` `i` ON `i`.`id` = `b`.`farm_input_id`
             LEFT JOIN (
                 SELECT `input_batch_id`, COUNT(*) AS `receipt_count`,
                        SUM(`received_quantity`) AS `received_quantity`,
                        SUM(`remaining_quantity`) AS `remaining_quantity`,
                        MAX(`id`) AS `latest_id`
                 FROM `farm_input_batches`
                 WHERE `input_batch_id` IS NOT NULL
                 GROUP BY `input_batch_id`
             ) `t` ON `t`.`input_batch_id` = `b`.`id`
             LEFT JOIN `farm_input_batches` `r` ON `r`.`id` = `t`.`latest_id`
             LEFT JOIN `compost_batches` `c` ON `c`.`input_batch_id` = `b`.`id`
             ORDER BY `b`.`farm_input_id`, `b`.`id` DESC'
        );

        return $this->fetchAll($result);
    }

    public function findByCode($farmInputId, $code)
    {
        $statement = $this->db->prepare(
            'SELECT * FROM `input_batches` WHERE `farm_input_id` = ? AND `batch_code` = ?'
        );
        $statement->bind_param('is', $farmInputId, $code);
        $statement->execute();

        return $this->fetchOne($statement->get_result());
    }

    public function existsForInput($farmInputId)
    {
        $statement = $this->db->prepare(
            'SELECT `id` FROM `input_batches` WHERE `farm_input_id` = ? LIMIT 1'
        );
        $statement->bind_param('i', $farmInputId);
        $statement->execute();

        return (bool) $statement->get_result()->fetch_assoc();
    }
}
