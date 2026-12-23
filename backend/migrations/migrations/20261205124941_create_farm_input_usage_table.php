<?php

// Migration: Create farm_input_usage_table table
// Created: 2026-12-05 12:49:41

class CreateFarmInputUsageTable extends Migration
{
    public function up()
    {
        $this->createTable('farm_input_usage', [
            // Example columns:
            // ['name' => 'title', 'type' => 'VARCHAR', 'length' => 255],
            // ['name' => 'content', 'type' => 'TEXT'],
            // ['name' => 'status', 'type' => 'VARCHAR', 'length' => 20, 'default' => 'active'],
            // relationship to farm_inputs table
            ['name' => 'farm_input_id', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'farm_inputs', 'column' => 'id']],
            // relationship to employee_profiles table
            ['name' => 'employee_id', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'employee_profiles', 'column' => 'id']],
            //relationship to farms table
            ['name' => 'farm_id', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'farms', 'column' => 'id']],
            // quantity used
            ['name' => 'quantity_used', 'type' => 'DECIMAL', 'length' => 10, 'precision' => 2],
            // date of usage
            ['name' => 'usage_date', 'type' => 'DATE'],
            // application method
            ['name' => 'application_method', 'type' => 'VARCHAR', 'length' => 255],
            // usage notes
            ['name' => 'usage_notes', 'type' => 'TEXT','nullable' => true],
            ['name' => 'status', 'type' => 'VARCHAR', 'length' => 20, 'default' => 'used'],
        ]);
    }
    
    public function down()
    {
        $this->dropTable('farm_input_usage');
    }
}
