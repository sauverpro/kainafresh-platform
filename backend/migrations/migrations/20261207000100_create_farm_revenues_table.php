<?php

class CreateFarmRevenuesTable extends Migration
{
    public function up()
    {
        $this->createTable('farm_revenues', [
            ['name' => 'farm_id', 'type' => 'INT', 'nullable' => false],
            ['name' => 'harvest_id', 'type' => 'INT', 'nullable' => true],
            ['name' => 'customer_id', 'type' => 'INT', 'nullable' => true],
            ['name' => 'revenue_date', 'type' => 'DATE', 'nullable' => false],
            ['name' => 'sale_description', 'type' => 'VARCHAR', 'length' => 255, 'nullable' => false],
            ['name' => 'quantity_sold', 'type' => 'DECIMAL(15,3)', 'nullable' => false],
            ['name' => 'unit_price', 'type' => 'DECIMAL(15,2)', 'nullable' => false],
            ['name' => 'total_amount', 'type' => 'DECIMAL(15,2)', 'nullable' => false],
            ['name' => 'payment_method', 'type' => 'VARCHAR', 'length' => 60, 'nullable' => false],
            ['name' => 'invoice_number', 'type' => 'VARCHAR', 'length' => 100, 'nullable' => true],
        ]);

        $this->db->query("
            ALTER TABLE `farm_revenues`
            ADD CONSTRAINT `fk_farm_revenues_farm`
            FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
            ON DELETE RESTRICT ON UPDATE CASCADE
        ");
        $this->db->query("
            ALTER TABLE `farm_revenues`
            ADD CONSTRAINT `fk_farm_revenues_harvest`
            FOREIGN KEY (`harvest_id`) REFERENCES `havests`(`id`)
            ON DELETE SET NULL ON UPDATE CASCADE
        ");
        $this->db->query("
            ALTER TABLE `farm_revenues`
            ADD CONSTRAINT `fk_farm_revenues_customer`
            FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`)
            ON DELETE SET NULL ON UPDATE CASCADE
        ");
    }

    public function down()
    {
        $this->db->query("
            ALTER TABLE `farm_revenues`
            DROP FOREIGN KEY `fk_farm_revenues_customer`
        ");
        $this->db->query("
            ALTER TABLE `farm_revenues`
            DROP FOREIGN KEY `fk_farm_revenues_harvest`
        ");
        $this->db->query("
            ALTER TABLE `farm_revenues`
            DROP FOREIGN KEY `fk_farm_revenues_farm`
        ");
        $this->dropTable('farm_revenues');
    }
}
