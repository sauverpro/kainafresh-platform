<?php

// Migration: Create crop_plans_table table
// Created: 2026-12-05 12:25:55

class CreateCropPlansTable extends Migration
{
    public function up()
    {
        $this->createTable('crop_plans', [
            // Example columns:
            // ['name' => 'title', 'type' => 'VARCHAR', 'length' => 255],
            // ['name' => 'content', 'type' => 'TEXT'],
            // ['name' => 'status', 'type' => 'VARCHAR', 'length' => 20, 'default' => 'active'],
            // crop zone relationship
            ['name' => 'crop_zone_id', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'crop_zones', 'column' => 'id']],
            // crop name
            ['name' => 'crop_name', 'type' => 'VARCHAR', 'length' => 255],
            // crop variety
            ['name' => 'crop_variety', 'type' => 'VARCHAR', 'length' => 255],
            // crop planting date
            ['name' => 'planting_date', 'type' => 'DATE'],
            // crop harvest date
            ['name' => 'harvest_date', 'type' => 'DATE'],
            // crop expected yield
            ['name' => 'expected_yield', 'type' => 'DECIMAL', 'length' => 10, 'precision' => 2],
            // yield unit
            ['name' => 'yield_unit', 'type' => 'VARCHAR', 'length' => 20],
            // season
            ['name' => 'season', 'type' => 'VARCHAR', 'length' => 20],
            // year
            ['name' => 'year', 'type' => 'INT', 'length' => 4],
            ['name' => 'status', 'type' => 'VARCHAR', 'length' => 20, 'default' => 'active'],
        ]);
    }
    
    public function down()
    {
        $this->dropTable('crop_plans');
    }
}
