<?php

// Migration: Create farms_table table
// Created: 2026-12-04 18:23:06

class CreateFarmsTable extends Migration
{
    public function up()
    {
        $this->createTable('farms', [
            // Example columns:
            ['name' => 'farm_name', 'type' => 'VARCHAR', 'length' => 255],
            ['name' => 'farm_size', 'type' => 'TEXT'],
            ['name' => 'farm_location', 'type' => 'VARCHAR', 'length' => 255],
            // farm coordinates
            ['name' => 'latitude', 'type' => 'DECIMAL', 'length' => '10,8'],
            ['name' => 'longitude', 'type' => 'DECIMAL', 'length' => '11,8'],
            // farm manager with relationship to employees table
            ['name' => 'farm_manager_id', 'type' => 'INT', 'length' => 11],
            // field boundaries as a JSON object
            ['name' => 'field_boundaries', 'type' => 'TEXT'],
            ['name' => 'status', 'type' => 'VARCHAR', 'length' => 20, 'default' => 'active'],
        ]);
    }
    
    public function down()
    {
        $this->dropTable('farms');
    }
}
