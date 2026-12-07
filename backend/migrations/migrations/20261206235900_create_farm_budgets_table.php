<?php

class CreateFarmBudgetsTable extends Migration
{
    public function up()
    {
        $this->createTable('farm_budgets', [
            ['name' => 'farm_id', 'type' => 'INT', 'nullable' => false],
            ['name' => 'budget_year', 'type' => 'INT', 'nullable' => false],
            ['name' => 'budget_name', 'type' => 'VARCHAR', 'length' => 255, 'nullable' => false],
            ['name' => 'total_budget', 'type' => 'DECIMAL(15,2)', 'default' => '0.00', 'nullable' => false],
            ['name' => 'allocated_inputs', 'type' => 'DECIMAL(15,2)', 'default' => '0.00', 'nullable' => false],
            ['name' => 'allocated_labor', 'type' => 'DECIMAL(15,2)', 'default' => '0.00', 'nullable' => false],
            ['name' => 'allocated_equipment', 'type' => 'DECIMAL(15,2)', 'default' => '0.00', 'nullable' => false],
            ['name' => 'allocated_other', 'type' => 'DECIMAL(15,2)', 'default' => '0.00', 'nullable' => false],
        ]);

        $this->db->query("
            ALTER TABLE `farm_budgets`
            ADD CONSTRAINT `fk_farm_budgets_farm`
            FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
            ON DELETE RESTRICT ON UPDATE CASCADE
        ");
    }

    public function down()
    {
        $this->db->query("
            ALTER TABLE `farm_budgets`
            DROP FOREIGN KEY `fk_farm_budgets_farm`
        ");
        $this->dropTable('farm_budgets');
    }
}
