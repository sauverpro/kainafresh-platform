<?php

// Migration: Create crop_zones_table table
// Created: 2026-12-05 10:29:01

class CreateCropZonesTable extends Migration
{
    public function up()
    {
        $this->createTable('crop_zones', [
            // Example columns:
            ['name' => 'zone_name', 'type' => 'VARCHAR', 'length' => 255],
            // farm_id with relationship to farms_table
            ['name' => 'farm_id', 'type' => 'INT', 'length' => 11],
            ['name'=>'zone_size', 'type'=>'DECIMAL', 'length'=>'10,2'],
            // ['name' => 'zone_location', 'type' => 'VARCHAR', 'length' => 255],
            // crop zone coordinates  
            ['name' => 'latitude', 'type' => 'DECIMAL', 'length' => '10,8','nullable'=>true],
            ['name' => 'longitude', 'type' => 'DECIMAL', 'length' => '11,8','nullable'=>true],
            // soil type  
            ['name' => 'soil_type', 'type' => 'VARCHAR', 'length' => 255,'nullable'=>true],
            // current crop 
            ['name' => 'current_crop', 'type' => 'VARCHAR', 'length' => 255,'nullable'=>true],
            ['name' => 'status', 'type' => 'VARCHAR', 'length' => 20, 'default' => 'active'],
        ]);
    }
    
    public function down()
    {
        $this->dropTable('crop_zones');
    }
}
