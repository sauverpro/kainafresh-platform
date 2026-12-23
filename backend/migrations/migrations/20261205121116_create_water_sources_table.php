<?php

// Migration: Create water_sources_table table
// Created: 2026-12-05 12:11:16

class CreateWaterSourcesTable extends Migration
{
    public function up()
    {
        $this->createTable('water_resources', [
            // Example columns:
            ['name' => 'source_name', 'type' => 'VARCHAR', 'length' => 255],
            ['name' => 'source_type', 'type' => 'TEXT'],
            // relationship to farms table
            ['name' => 'farm_id', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'farms', 'column' => 'id']],
            // water source capacity
            ['name' => 'capacity', 'type' => 'DECIMAL', 'length' => 10, 'precision' => 2],
            // water source location
            ['name' => 'location', 'type' => 'VARCHAR', 'length' => 255],
            // water source coordinates with latitude and longitude
            ['name'=>'latitude', 'type'=>'DECIMAL', 'length'=>10, 'precision'=>7],
            ['name'=>'longitude', 'type'=>'DECIMAL', 'length'=>10, 'precision'=>7],
            // water source quality
            ['name' => 'quality', 'type' => 'TEXT'],

            ['name' => 'status', 'type' => 'VARCHAR', 'length' => 20, 'default' => 'active'],
        ]);
    }
    
    public function down()
    {
        $this->dropTable('water_resources');
    }
}
