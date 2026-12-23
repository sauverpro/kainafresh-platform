<?php

class AddLaborDetailsToFarmExpensesTable extends Migration
{
    public function up()
    {
        $this->addColumn('farm_expenses', [
            'name' => 'employee_id',
            'type' => 'INT',
            'nullable' => true,
        ]);
        $this->addColumn('farm_expenses', [
            'name' => 'labor_name',
            'type' => 'VARCHAR',
            'length' => 255,
            'nullable' => true,
        ]);
        $this->addColumn('farm_expenses', [
            'name' => 'salary_reference',
            'type' => 'DECIMAL(15,2)',
            'nullable' => true,
        ]);

        $this->db->query("
            ALTER TABLE `farm_expenses`
            ADD CONSTRAINT `fk_farm_expenses_employee`
            FOREIGN KEY (`employee_id`) REFERENCES `employee_profiles`(`id`)
            ON DELETE SET NULL ON UPDATE CASCADE
        ");
    }

    public function down()
    {
        $this->db->query("
            ALTER TABLE `farm_expenses`
            DROP FOREIGN KEY `fk_farm_expenses_employee`
        ");
        $this->dropColumn('farm_expenses', 'salary_reference');
        $this->dropColumn('farm_expenses', 'labor_name');
        $this->dropColumn('farm_expenses', 'employee_id');
    }
}
