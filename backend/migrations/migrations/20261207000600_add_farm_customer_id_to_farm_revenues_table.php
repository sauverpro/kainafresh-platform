<?php

class AddFarmCustomerIdToFarmRevenuesTable extends Migration
{
    public function up()
    {
        $this->addColumn('farm_revenues', [
            'name' => 'farm_customer_id',
            'type' => 'INT',
            'nullable' => true,
        ]);

        $this->db->query("
            ALTER TABLE `farm_revenues`
            ADD CONSTRAINT `fk_farm_revenues_farm_customer`
            FOREIGN KEY (`farm_customer_id`) REFERENCES `farm_customers`(`id`)
            ON DELETE RESTRICT ON UPDATE CASCADE
        ");
    }

    public function down()
    {
        $this->db->query("
            ALTER TABLE `farm_revenues`
            DROP FOREIGN KEY `fk_farm_revenues_farm_customer`
        ");
        $this->dropColumn('farm_revenues', 'farm_customer_id');
    }
}
