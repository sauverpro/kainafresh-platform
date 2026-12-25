<?php

class CompostBatch extends Model
{
    protected $table = 'compost_batches';

    protected $fillable = [
        'input_batch_id', 'start_date', 'end_date', 'pile_length', 'pile_width',
        'pile_height', 'notes', 'harvested_at', 'harvest_quantity',
        'harvest_quality', 'harvest_notes',
    ];

    /**
     * Compost batches with feedstocks, logs, and the dates they were applied.
     * Application dates come from input usage, so they are never typed twice.
     */
    public function withDetails($id = null)
    {
        $sql = 'SELECT `c`.*, `b`.`batch_code`, `b`.`farm_input_id`,
                       `i`.`input_name`, `i`.`input_unit`, `i`.`farm_id`, `f`.`farm_name`,
                       (SELECT COALESCE(SUM(`r`.`remaining_quantity`), 0)
                        FROM `farm_input_batches` `r`
                        WHERE `r`.`input_batch_id` = `b`.`id`) AS `remaining_quantity`
                FROM `compost_batches` `c`
                INNER JOIN `input_batches` `b` ON `b`.`id` = `c`.`input_batch_id`
                INNER JOIN `farm_inputs` `i` ON `i`.`id` = `b`.`farm_input_id`
                LEFT JOIN `farms` `f` ON `f`.`id` = `i`.`farm_id`';
        $sql .= $id === null
            ? ' ORDER BY `c`.`start_date` DESC, `c`.`id` DESC'
            : ' WHERE `c`.`id` = ' . (int) $id;
        $batches = $this->fetchAll($this->db->query($sql));

        $feedstocks = $this->grouped(
            'SELECT * FROM `compost_feedstocks` ORDER BY `id`',
            'compost_batch_id'
        );
        $logs = $this->grouped(
            'SELECT * FROM `compost_logs` ORDER BY `log_date` DESC, `id` DESC',
            'compost_batch_id'
        );
        $applications = $this->grouped(
            "SELECT `r`.`input_batch_id`, `u`.`id`, `u`.`usage_date`, `u`.`application_method`,
                    `p`.`crop_name`, `z`.`zone_name`, -SUM(`m`.`quantity_delta`) AS `quantity`
             FROM `farm_input_movements` `m`
             INNER JOIN `farm_input_batches` `r` ON `r`.`id` = `m`.`batch_id`
             INNER JOIN `farm_input_usage` `u` ON `u`.`id` = `m`.`reference_id`
             LEFT JOIN `crop_plans` `p` ON `p`.`id` = `u`.`crop_plan_id`
             LEFT JOIN `crop_zones` `z` ON `z`.`id` = `p`.`crop_zone_id`
             WHERE `r`.`input_batch_id` IS NOT NULL
               AND `m`.`movement_type` IN ('stock_out', 'usage', 'usage_reversal')
             GROUP BY `r`.`input_batch_id`, `u`.`id`, `u`.`usage_date`,
                      `u`.`application_method`, `p`.`crop_name`, `z`.`zone_name`
             HAVING -SUM(`m`.`quantity_delta`) > 0
             ORDER BY `u`.`usage_date` DESC, `u`.`id` DESC",
            'input_batch_id'
        );

        return array_map(function ($batch) use ($feedstocks, $logs, $applications) {
            $batch['feedstocks'] = $feedstocks[$batch['id']] ?? [];
            $batch['logs'] = $logs[$batch['id']] ?? [];
            $batch['applications'] = $applications[$batch['input_batch_id']] ?? [];

            return $batch;
        }, $batches);
    }

    public function lock($id)
    {
        $statement = $this->db->prepare('SELECT * FROM `compost_batches` WHERE `id` = ? FOR UPDATE');
        $statement->bind_param('i', $id);
        $statement->execute();

        return $this->fetchOne($statement->get_result());
    }

    public function replaceFeedstocks($id, $feedstocks)
    {
        $delete = $this->db->prepare('DELETE FROM `compost_feedstocks` WHERE `compost_batch_id` = ?');
        $delete->bind_param('i', $id);
        $delete->execute();
        $insert = $this->db->prepare(
            'INSERT INTO `compost_feedstocks` (`compost_batch_id`, `material`, `quantity_kg`) VALUES (?, ?, ?)'
        );
        foreach ($feedstocks as $material => $quantity) {
            $insert->bind_param('isd', $id, $material, $quantity);
            $insert->execute();
        }
    }

    /** First and last log dates and how many of each reading exist. */
    public function logSummary($id)
    {
        $statement = $this->db->prepare(
            'SELECT MIN(`log_date`) AS `first_date`, MAX(`log_date`) AS `last_date`,
                    COUNT(`temperature`) AS `temperatures`, COUNT(`moisture`) AS `moistures`,
                    COALESCE(SUM(`turned`), 0) AS `turnings`
             FROM `compost_logs` WHERE `compost_batch_id` = ?'
        );
        $statement->bind_param('i', $id);
        $statement->execute();

        return $statement->get_result()->fetch_assoc();
    }

    private function grouped($sql, $key)
    {
        $groups = [];
        foreach ($this->fetchAll($this->db->query($sql)) as $row) {
            $groups[$row[$key]][] = $row;
        }

        return $groups;
    }
}
