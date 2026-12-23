<?php

class CreateFarmCustomersTable extends Migration
{
    public function up()
    {
        $this->createTable('farm_customers', [
            ['name' => 'farm_id', 'type' => 'INT', 'nullable' => false],
            ['name' => 'full_name', 'type' => 'VARCHAR', 'length' => 255, 'nullable' => false],
            ['name' => 'phone', 'type' => 'VARCHAR', 'length' => 30, 'nullable' => false],
            ['name' => 'email', 'type' => 'VARCHAR', 'length' => 255, 'nullable' => true],
        ]);

        $this->db->query("
            ALTER TABLE `farm_customers`
            ADD CONSTRAINT `fk_farm_customers_farm`
            FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
            ON DELETE RESTRICT ON UPDATE CASCADE
        ");
    }

    public function down()
    {
        $this->db->query("
            ALTER TABLE `farm_customers`
            DROP FOREIGN KEY `fk_farm_customers_farm`
        ");
        $this->dropTable('farm_customers');
    }
}
