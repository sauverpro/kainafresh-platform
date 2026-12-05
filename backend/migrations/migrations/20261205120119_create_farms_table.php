<?php

// Migration: Create farms_table table
// Created: 2026-12-05 12:01:19

class CreateFarmsTable extends Migration
{
    public function up()
    {
        $this->createTable('farms', [
            // Example columns:
            ['name' => 'farm_name', 'type' => 'VARCHAR', 'length' => 255],
            ['name' => 'farm_size', 'type' => 'TEXT'],
            // farm location
            ['name' => 'farm_location', 'type' => 'VARCHAR', 'length' => 255],
            // farm coordinates with latitude and longitude
            ['name'=>'latitude', 'type'=>'DECIMAL', 'length'=>10, 'precision'=>7],
            ['name'=>'longitude', 'type'=>'DECIMAL', 'length'=>10, 'precision'=>7],
            // farm manager with relationship to employees table
            ['name' => 'farm_manager_id', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'employee_profiles', 'column' => 'id']],
            // field boundaried
            ['name' => 'field_boundaries', 'type' => 'TEXT'],

            ['name' => 'status', 'type' => 'VARCHAR', 'length' => 20, 'default' => 'active'],
        ]);
    }
    
    public function down()
    {
        $this->dropTable('farms');
    }
}
