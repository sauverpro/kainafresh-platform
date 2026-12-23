<?php

// Migration: Create water_resources_table table
// Created: 2026-12-05 10:29:31

class CreateWaterResourcesTable extends Migration
{
    public function up()
    {
        $this->createTable('water_resources', [
            // Example columns:
            // source name
            ['name' => 'source_name', 'type' => 'VARCHAR', 'length' => 255],
            // farm_id with relationship to farms_table
            ['name' => 'farm_id', 'type' => 'INT', 'length' => 11],
            // water resource type (e.g., well, river, pond)
            ['name' => 'source_type', 'type' => 'VARCHAR', 'length' => 255],
            // water resource capacity in liters
            ['name' => 'capacity', 'type' => 'DECIMAL', 'length' => '10,2'],
            // water resource coordinates   
            ['name' => 'latitude', 'type' => 'DECIMAL', 'length' => '10,8','nullable'=>true],
            ['name' => 'longitude', 'type' => 'DECIMAL', 'length' => '11,8','nullable'=>true],
            // water quality (e.g., pH level, turbidity)
            ['name' => 'water_quality', 'type' => 'VARCHAR', 'length' => 255,'nullable'=>true],
            // water source location  
            ['name' => 'location', 'type' => 'TEXT','nullable'=>true],
            ['name' => 'status', 'type' => 'VARCHAR', 'length' => 20, 'default' => 'active'],
            // ['name' => 'title', 'type' => 'VARCHAR', 'length' => 255],
            // ['name' => 'content', 'type' => 'TEXT'],
            // ['name' => 'status', 'type' => 'VARCHAR', 'length' => 20, 'default' => 'active'],
        ]);
    }
    
    public function down()
    {
        $this->dropTable('water_resources');
    }
}
