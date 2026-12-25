<?php

class AddHarvestCustomerAndInventoryLinks extends Migration
{
    public function up()
    {
        $this->addColumn('farm_customers', [
            'name' => 'address',
            'type' => 'TEXT',
            'nullable' => true,
        ]);
        $this->addColumn('farm_customers', [
            'name' => 'tin_number',
            'type' => 'VARCHAR',
            'length' => 40,
            'nullable' => true,
        ]);
        $this->addColumn('stocks', [
            'name' => 'harvest_id',
            'type' => 'INT',
            'nullable' => true,
        ]);
        $this->addColumn('stocks', [
            'name' => 'harvest_quantity_added',
            'type' => 'DECIMAL(12,3)',
            'default' => '0.000',
            'nullable' => false,
        ]);

        $this->db->query("
            ALTER TABLE `stocks`
            ADD UNIQUE KEY `uq_stocks_harvest_id` (`harvest_id`)
        ");
        $this->db->query("
            ALTER TABLE `stocks`
            ADD CONSTRAINT `fk_stocks_harvest`
            FOREIGN KEY (`harvest_id`) REFERENCES `havests`(`id`)
            ON DELETE RESTRICT ON UPDATE CASCADE
        ");
    }

    public function down()
    {
        $this->db->query("
            ALTER TABLE `stocks`
            DROP FOREIGN KEY `fk_stocks_harvest`
        ");
        $this->db->query("
            ALTER TABLE `stocks`
            DROP INDEX `uq_stocks_harvest_id`
        ");
        $this->dropColumn('stocks', 'harvest_quantity_added');
        $this->dropColumn('stocks', 'harvest_id');
        $this->dropColumn('farm_customers', 'tin_number');
        $this->dropColumn('farm_customers', 'address');
    }
}
