<?php

class InputBatch extends Model
{
    protected $table = 'input_batches';

    protected $fillable = ['input_type', 'batch_code', 'created_by'];

    /**
     * Every batch number with the details of its latest receipt, which are used
     * to fill in the next one.
     */
    public function allWithDetails()
    {
        $result = $this->db->query(
            'SELECT `b`.`id`, `b`.`input_type`, `b`.`batch_code`,
                    COALESCE(`t`.`receipt_count`, 0) AS `receipt_count`,
                    `i`.`input_name`, `i`.`input_unit`,
                    `r`.`supplier_name`, `r`.`supplier_contact`, `r`.`unit_cost`,
                    `r`.`input_cost_currency`, `r`.`storage_location`, `r`.`expiry_date`,
                    `c`.`id` AS `compost_batch_id`, `c`.`harvested_at` AS `compost_harvested_at`
             FROM `input_batches` `b`
             LEFT JOIN (
                 SELECT `input_batch_id`, COUNT(*) AS `receipt_count`, MAX(`id`) AS `latest_id`
                 FROM `farm_input_batches`
                 WHERE `input_batch_id` IS NOT NULL
                 GROUP BY `input_batch_id`
             ) `t` ON `t`.`input_batch_id` = `b`.`id`
             LEFT JOIN `farm_input_batches` `r` ON `r`.`id` = `t`.`latest_id`
             LEFT JOIN `farm_inputs` `i` ON `i`.`id` = `r`.`farm_input_id`
             LEFT JOIN `compost_batches` `c` ON `c`.`input_batch_id` = `b`.`id`
             ORDER BY `b`.`input_type`, `b`.`id` DESC'
        );

        return $this->fetchAll($result);
    }

    public function findByCode($inputType, $code)
    {
        $statement = $this->db->prepare(
            'SELECT * FROM `input_batches` WHERE `input_type` = ? AND `batch_code` = ?'
        );
        $statement->bind_param('ss', $inputType, $code);
        $statement->execute();

        return $this->fetchOne($statement->get_result());
    }

    /** Registers a new, unique batch number for an input type. */
    public function register($inputType, $code, $createdBy, $exceptId = null)
    {
        $code = trim((string) $code);
        if ($code === '' || mb_strlen($code) > 100) {
            throw new InvalidArgumentException('Enter a batch number of 100 characters or fewer.');
        }
        $existing = $this->findByCode($inputType, $code);
        if ($existing && (int) $existing['id'] !== $exceptId) {
            throw new InvalidArgumentException(
                "Batch number $code already exists for $inputType. Select it instead."
            );
        }

        return $exceptId === null
            ? $this->create(['input_type' => $inputType, 'batch_code' => $code, 'created_by' => $createdBy])
            : $this->update($exceptId, ['batch_code' => $code]);
    }
}
