<?php

// Migration: Create farm_inputs_table table
// Created: 2026-12-05 12:39:03

class CreateFarmInputsTable extends Migration
{
    public function up()
    {
        $this->createTable('farm_inputs', [
            // Example columns:
            // ['name' => 'title', 'type' => 'VARCHAR', 'length' => 255],
            // ['name' => 'content', 'type' => 'TEXT'],
            // ['name' => 'status', 'type' => 'VARCHAR', 'length' => 20, 'default' => 'active'],
            // relationship to farms table
            ['name' => 'farm_id', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'farms', 'column' => 'id']],
            // input name
            ['name' => 'input_name', 'type' => 'VARCHAR', 'length' => 255],
            // input type
            ['name' => 'input_type', 'type' => 'VARCHAR', 'length' => 255],
            // input quantity
            ['name' => 'input_quantity', 'type' => 'DECIMAL', 'length' => 10, 'precision' => 2],
            // input unit
            ['name' => 'input_unit', 'type' => 'VARCHAR', 'length' => 20],
            // supplier name
            ['name' => 'supplier_name', 'type' => 'VARCHAR', 'length' => 255],
            // supplier contact
            ['name' => 'supplier_contact', 'type' => 'VARCHAR', 'length' => 20],
            // input purchase date
            ['name' => 'purchase_date', 'type' => 'DATE'],
            // input expiry date
            ['name' => 'expiry_date', 'type' => 'DATE'],
            // initial stock
            ['name' => 'initial_stock', 'type' => 'DECIMAL', 'length' => 10, 'precision' => 2],
            // current stock
            ['name' => 'current_stock', 'type' => 'DECIMAL', 'length' => 10, 'precision' => 2],
            // input cost
            ['name' => 'input_cost', 'type' => 'DECIMAL', 'length' => 10, 'precision' => 2],
            // input cost currency  
            ['name' => 'input_cost_currency', 'type' => 'VARCHAR', 'length' => 10],
            // total cost
            ['name' => 'total_cost', 'type' => 'DECIMAL', 'length' => 10, 'precision' => 2],
            // storage location
            ['name' => 'storage_location', 'type' => 'VARCHAR', 'length' => 255],
        ]);
    }
    
    public function down()
    {
        $this->dropTable('farm_inputs');
    }
}
