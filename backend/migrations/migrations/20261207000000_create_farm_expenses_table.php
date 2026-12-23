<?php

class CreateFarmExpensesTable extends Migration
{
    public function up()
    {
        $this->createTable('farm_expenses', [
            ['name' => 'farm_id', 'type' => 'INT', 'nullable' => false],
            ['name' => 'budget_id', 'type' => 'INT', 'nullable' => true],
            ['name' => 'expense_date', 'type' => 'DATE', 'nullable' => false],
            ['name' => 'category', 'type' => 'VARCHAR', 'length' => 80, 'nullable' => false],
            ['name' => 'amount', 'type' => 'DECIMAL(15,2)', 'nullable' => false],
            ['name' => 'payment_method', 'type' => 'VARCHAR', 'length' => 60, 'nullable' => false],
            ['name' => 'supplier_name', 'type' => 'VARCHAR', 'length' => 255, 'nullable' => true],
            ['name' => 'receipt_number', 'type' => 'VARCHAR', 'length' => 100, 'nullable' => true],
            ['name' => 'description', 'type' => 'TEXT', 'nullable' => false],
        ]);

        $this->db->query("
            ALTER TABLE `farm_expenses`
            ADD CONSTRAINT `fk_farm_expenses_farm`
            FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
            ON DELETE RESTRICT ON UPDATE CASCADE
        ");
        $this->db->query("
            ALTER TABLE `farm_expenses`
            ADD CONSTRAINT `fk_farm_expenses_budget`
            FOREIGN KEY (`budget_id`) REFERENCES `farm_budgets`(`id`)
            ON DELETE RESTRICT ON UPDATE CASCADE
        ");
    }

    public function down()
    {
        $this->db->query("
            ALTER TABLE `farm_expenses`
            DROP FOREIGN KEY `fk_farm_expenses_budget`
        ");
        $this->db->query("
            ALTER TABLE `farm_expenses`
            DROP FOREIGN KEY `fk_farm_expenses_farm`
        ");
        $this->dropTable('farm_expenses');
    }
}
