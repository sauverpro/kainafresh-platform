<?php

class CreateFarmInputMovementsTable extends Migration
{
    public function up()
    {
        $this->createTable('farm_input_movements', [
            ['name' => 'farm_input_id', 'type' => 'INT', 'length' => 11, 'nullable' => false],
            ['name' => 'batch_id', 'type' => 'INT', 'length' => 11, 'nullable' => true],
            ['name' => 'reference_id', 'type' => 'INT', 'length' => 11, 'nullable' => true],
            ['name' => 'movement_type', 'type' => 'VARCHAR', 'length' => 20, 'nullable' => false],
            ['name' => 'quantity_delta', 'type' => 'DECIMAL', 'length' => '10,2', 'nullable' => false],
            ['name' => 'balance_before', 'type' => 'DECIMAL', 'length' => '10,2', 'nullable' => false],
            ['name' => 'balance_after', 'type' => 'DECIMAL', 'length' => '10,2', 'nullable' => false],
            ['name' => 'unit_cost', 'type' => 'DECIMAL', 'length' => '10,2', 'nullable' => true],
            ['name' => 'total_cost', 'type' => 'DECIMAL', 'length' => '10,2', 'nullable' => true],
            ['name' => 'input_cost_currency', 'type' => 'VARCHAR', 'length' => 10, 'nullable' => true],
            ['name' => 'employee_id', 'type' => 'INT', 'length' => 11, 'nullable' => true],
            ['name' => 'created_by', 'type' => 'INT', 'length' => 11, 'nullable' => true],
            ['name' => 'notes', 'type' => 'TEXT', 'nullable' => true],
        ]);

        if (!$this->db->query(
            'CREATE INDEX `idx_farm_input_batches_stock_expiry`
             ON `farm_input_batches` (`farm_input_id`, `remaining_quantity`, `expiry_date`)'
        )) {
            throw new RuntimeException('Failed to index farm-input batches.');
        }
        if (!$this->db->query(
            'CREATE INDEX `idx_farm_input_movements_history`
             ON `farm_input_movements` (`farm_input_id`, `id`)'
        )) {
            throw new RuntimeException('Failed to index farm-input movements.');
        }

        if (!$this->db->query(
            "ALTER TABLE `farm_inputs`
                MODIFY `input_quantity` DECIMAL(10,2) NULL,
                MODIFY `initial_stock` DECIMAL(10,2) NULL,
                MODIFY `current_stock` DECIMAL(10,2) NULL,
                MODIFY `minimum_stock` DECIMAL(10,2) NOT NULL DEFAULT 0,
                MODIFY `input_cost` DECIMAL(10,2) NULL,
                MODIFY `total_cost` DECIMAL(10,2) NULL"
        )) {
            throw new RuntimeException('Failed to align farm-input quantities to two decimal places.');
        }

        if (!$this->db->query(
            "ALTER TABLE `farm_input_usage`
                MODIFY `quantity_used` DECIMAL(10,2) NULL"
        )) {
            throw new RuntimeException('Failed to align farm-input usage quantities to two decimal places.');
        }

        if (!$this->db->query(
            "UPDATE `farm_inputs`
             SET `current_stock` = COALESCE(`current_stock`, `input_quantity`, 0),
                 `initial_stock` = COALESCE(`initial_stock`, 0)"
        )) {
            throw new RuntimeException('Failed to initialize farm-input balances.');
        }

        if (!$this->db->query(
            "INSERT INTO `farm_input_batches`
                (`farm_input_id`, `received_quantity`, `remaining_quantity`, `unit_cost`,
                 `input_cost_currency`, `supplier_name`, `supplier_contact`, `purchase_date`,
                 `expiry_date`, `storage_location`, `notes`)
             SELECT `id`, `current_stock`, `current_stock`, `input_cost`,
                    `input_cost_currency`, `supplier_name`, `supplier_contact`, `purchase_date`,
                    `expiry_date`, `storage_location`, 'Opening balance before stock ledger'
             FROM `farm_inputs`
             WHERE `current_stock` > 0"
        )) {
            throw new RuntimeException('Failed to create opening farm-input batches.');
        }

        if (!$this->db->query(
            "INSERT INTO `farm_input_movements`
                (`farm_input_id`, `batch_id`, `movement_type`, `quantity_delta`,
                 `balance_before`, `balance_after`, `unit_cost`, `total_cost`,
                 `input_cost_currency`, `notes`)
             SELECT `farm_inputs`.`id`, `farm_input_batches`.`id`, 'opening',
                    `farm_inputs`.`current_stock`, 0, `farm_inputs`.`current_stock`,
                    `farm_inputs`.`input_cost`,
                    `farm_inputs`.`current_stock` * `farm_inputs`.`input_cost`,
                    `farm_inputs`.`input_cost_currency`,
                    'Opening balance before stock ledger'
             FROM `farm_inputs`
             LEFT JOIN `farm_input_batches`
               ON `farm_input_batches`.`farm_input_id` = `farm_inputs`.`id`
              AND `farm_input_batches`.`notes` = 'Opening balance before stock ledger'"
        )) {
            throw new RuntimeException('Failed to create opening farm-input movements.');
        }
    }

    public function down()
    {
        $this->dropTable('farm_input_movements');
    }
}
