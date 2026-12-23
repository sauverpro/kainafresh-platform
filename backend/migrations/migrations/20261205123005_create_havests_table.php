<?php

// Migration: Create havests_table table
// Created: 2026-12-05 12:30:05

class CreateHavestsTable extends Migration
{
    public function up()
    {
        $this->createTable('havests', [
            // Example columns:
            // ['name' => 'title', 'type' => 'VARCHAR', 'length' => 255],
            // ['name' => 'content', 'type' => 'TEXT'],
            // ['name' => 'status', 'type' => 'VARCHAR', 'length' => 20, 'default' => 'active'],
            // we get crop name from crop_plans table
            ['name' => 'crop_plan_id', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'crop_plans', 'column' => 'id']],
            // harvest date
            ['name' => 'harvest_date', 'type' => 'DATE'],
            // harvest quantity
            ['name' => 'harvest_quantity', 'type' => 'DECIMAL', 'length' => 10, 'precision' => 2],
            //    yield  unit
            ['name' => 'yield_unit', 'type' => 'VARCHAR', 'length' => 20],
            // havested yield
            ['name' => 'harvested_yield', 'type' => 'DECIMAL', 'length' => 10, 'precision' => 2],
            // havest unit
            ['name' => 'harvest_unit', 'type' => 'VARCHAR', 'length' => 20],
            // weather conditions during harvest
            ['name' => 'weather_conditions', 'type' => 'TEXT'],
            // quality of the harvest
            ['name' => 'quality', 'type' => 'TEXT'],
            // harvested by relationship to employee_profiles table
            ['name' => 'harvested_by', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'employee_profiles', 'column' => 'id']],
            // notes
            ['name' => 'notes', 'type' => 'TEXT','nullable' => true],
            ['name' => 'status', 'type' => 'VARCHAR', 'length' => 20, 'default' => 'harvested'],
            // harvest quality
            ['name' => 'harvest_quality', 'type' => 'TEXT'],
        ]);
    }
    
    public function down()
    {
        $this->dropTable('havests');
    }
}
