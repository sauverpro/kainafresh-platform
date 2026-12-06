<?php

// Migration: Create crop_zones_table table
// Created: 2026-12-05 12:06:00

class CreateCropZonesTable extends Migration
{
    public function up()
    {
        $this->createTable('crop_zones', [
            // Example columns:
            ['name' => 'zone_name', 'type' => 'VARCHAR', 'length' => 255],
            ['name' => 'zone_size', 'type' => 'TEXT'],
            // relationship to farms table
            ['name' => 'farm_id', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'farms', 'column' => 'id']],
            // soil type  
            ['name' => 'soil_type', 'type' => 'VARCHAR', 'length' => 255],
            // current crop  
            ['name' => 'current_crop', 'type' => 'VARCHAR', 'length' => 255],
            

            ['name' => 'status', 'type' => 'VARCHAR', 'length' => 20, 'default' => 'active'],
        ]);
    }
    
    public function down()
    {
        $this->dropTable('crop_zones');
    }
}
