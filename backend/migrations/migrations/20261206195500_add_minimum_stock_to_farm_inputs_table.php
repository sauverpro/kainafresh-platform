<?php

class AddMinimumStockToFarmInputsTable extends Migration
{
    public function up()
    {
        $this->addColumn('farm_inputs', [
            'name' => 'minimum_stock',
            'type' => 'DECIMAL',
            'length' => '10,2',
            'nullable' => false,
            'default' => '0',
        ]);
    }

    public function down()
    {
        $this->dropColumn('farm_inputs', 'minimum_stock');
    }
}
