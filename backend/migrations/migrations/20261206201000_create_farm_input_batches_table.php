<?php

class CreateFarmInputBatchesTable extends Migration
{
    public function up()
    {
        $this->createTable('farm_input_batches', [
            ['name' => 'farm_input_id', 'type' => 'INT', 'length' => 11, 'nullable' => false],
            ['name' => 'received_quantity', 'type' => 'DECIMAL', 'length' => '10,2', 'nullable' => false],
            ['name' => 'remaining_quantity', 'type' => 'DECIMAL', 'length' => '10,2', 'nullable' => false],
            ['name' => 'unit_cost', 'type' => 'DECIMAL', 'length' => '10,2', 'nullable' => true],
            ['name' => 'input_cost_currency', 'type' => 'VARCHAR', 'length' => 10, 'nullable' => true],
            ['name' => 'supplier_name', 'type' => 'VARCHAR', 'length' => 255, 'nullable' => true],
            ['name' => 'supplier_contact', 'type' => 'VARCHAR', 'length' => 20, 'nullable' => true],
            ['name' => 'purchase_date', 'type' => 'DATE', 'nullable' => true],
            ['name' => 'expiry_date', 'type' => 'DATE', 'nullable' => true],
            ['name' => 'storage_location', 'type' => 'VARCHAR', 'length' => 255, 'nullable' => true],
            ['name' => 'created_by', 'type' => 'INT', 'length' => 11, 'nullable' => true],
            ['name' => 'notes', 'type' => 'TEXT', 'nullable' => true],
        ]);
    }

    public function down()
    {
        $this->dropTable('farm_input_batches');
    }
}
