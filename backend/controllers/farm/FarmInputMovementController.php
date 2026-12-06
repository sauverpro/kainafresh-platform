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
            'SELECT `farm_input_movements`.*, `employee_profiles`.`fullname` AS `employee_name`
             FROM `farm_input_movements`
             LEFT JOIN `employee_profiles`
               ON `employee_profiles`.`id` = `farm_input_movements`.`employee_id`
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
