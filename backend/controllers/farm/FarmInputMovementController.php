<?php

class FarmInputMovementController extends BaseController
{
    public function index($farmInputId)
    {
        $farmInputId = (int) $farmInputId;
        if ($farmInputId <= 0 || !(new FarmInput())->find($farmInputId)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Farm input not found'
            ], 404);
        }

        $db = Database::getInstance();
        $statement = $db->prepare(
            'SELECT `farm_input_movements`.*, `employee_profiles`.`fullname` AS `employee_name`,
                    `farm_input_batches`.`supplier_name`,
                    `farm_input_batches`.`expiry_date` AS `batch_expiry_date`,
                    `input_batches`.`batch_code`
             FROM `farm_input_movements`
             LEFT JOIN `employee_profiles`
               ON `employee_profiles`.`id` = `farm_input_movements`.`employee_id`
             LEFT JOIN `farm_input_batches`
               ON `farm_input_batches`.`id` = `farm_input_movements`.`batch_id`
             LEFT JOIN `input_batches`
               ON `input_batches`.`id` = `farm_input_batches`.`input_batch_id`
             WHERE `farm_input_movements`.`farm_input_id` = ?
             ORDER BY `farm_input_movements`.`id` DESC'
        );
        $statement->bind_param('i', $farmInputId);
        $statement->execute();

        $movements = [];
        $result = $statement->get_result();
        while ($row = $result->fetch_assoc()) {
            $movements[] = $row;
        }

        $this->jsonResponse(['success' => true, 'data' => $movements]);
    }
}
