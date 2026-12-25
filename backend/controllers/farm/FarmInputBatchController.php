<?php

class FarmInputBatchController extends BaseController
{
    public function index()
    {
        $db = Database::getInstance();
        $result = $db->query(
            'SELECT `farm_input_batches`.*, `farm_inputs`.`input_name`, `farm_inputs`.`farm_id`,
                    `input_batches`.`batch_code`
             FROM `farm_input_batches`
             INNER JOIN `farm_inputs`
               ON `farm_inputs`.`id` = `farm_input_batches`.`farm_input_id`
             LEFT JOIN `input_batches`
               ON `input_batches`.`id` = `farm_input_batches`.`input_batch_id`
             ORDER BY `farm_input_batches`.`farm_input_id`,
                      CASE WHEN `farm_input_batches`.`expiry_date` IS NULL THEN 1 ELSE 0 END,
                      `farm_input_batches`.`expiry_date`,
                      `farm_input_batches`.`id`'
        );

        $batches = [];
        while ($row = $result->fetch_assoc()) {
            $batches[] = $row;
        }

        $this->jsonResponse(['success' => true, 'data' => $batches]);
    }
}
