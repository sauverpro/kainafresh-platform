<?php

// Migration: Create farm_equipment_table table
// Created: 2026-12-05 13:26:46

class CreateFarmEquipmentTable extends Migration
{
    public function up()
    {
        $this->createTable('farm_equipments', [
            // Example columns:
            // ['name' => 'title', 'type' => 'VARCHAR', 'length' => 255],
            // ['name' => 'content', 'type' => 'TEXT'],
            // ['name' => 'status', 'type' => 'VARCHAR', 'length' => 20, 'default' => 'active'],
            // relationship to farms table
            ['name' => 'farm_id', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'farms', 'column' => 'id']],
            // equipment name
            ['name' => 'equipment_name', 'type' => 'VARCHAR', 'length' => 255],
            // equipment brand
            ['name' => 'equipment_brand', 'type' => 'VARCHAR', 'length' => 255],
            // equipment model
            ['name' => 'equipment_model', 'type' => 'VARCHAR', 'length' => 255],
            // equipment serial number
            ['name' => 'equipment_serial_number', 'type' => 'VARCHAR', 'length' => 255],
            // equipment purchase date
            ['name' => 'equipment_purchase_date', 'type' => 'DATE'],
            // unit cost
            ['name' => 'unit_cost', 'type' => 'DECIMAL', 'length' => 10, 'precision' => 2],
            // quantity
            ['name' => 'quantity', 'type' => 'INT', 'length' => 11],
            // total cost
            ['name' => 'total_cost', 'type' => 'DECIMAL', 'length' => 10, 'precision' => 2],
            // equipment condition
            ['name' => 'equipment_condition', 'type' => 'VARCHAR', 'length' => 20],
            // current value
            ['name' => 'current_value', 'type' => 'DECIMAL', 'length' => 10, 'precision' => 2],
            // equipment location
            ['name' => 'equipment_location', 'type' => 'VARCHAR', 'length' => 255],
            // equipment depreciation rate
            ['name' => 'depreciation_rate', 'type' => 'DECIMAL', 'length' => 5, 'precision' => 2],
        ]);
    }
    
    public function down()
    {
        $this->dropTable('farm_equipments');
    }
}
