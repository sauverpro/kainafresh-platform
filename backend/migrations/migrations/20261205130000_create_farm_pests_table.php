<?php

// Migration: Create farm_pests_table table
// Created: 2026-12-05 13:00:00

class CreateFarmPestsTable extends Migration
{
    public function up()
    {
        $this->createTable('farm_pests', [
            // Example columns:
        //    relations to farm table
            ['name' => 'farm_id', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'farms', 'column' => 'id']],
            // relations to crop_zones table
            ['name' => 'crop_zone_id', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'crop_zones', 'column' => 'id']],
            // relations to crop_plans table
            ['name' => 'crop_plan_id', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'crop_plans', 'column' => 'id']],
            // pest name
            ['name' => 'pest_name', 'type' => 'VARCHAR', 'length' => 255],
            // pest type
            ['name' => 'pest_type', 'type' => 'VARCHAR', 'length' => 255],
            // pest severity
            ['name' => 'pest_severity', 'type' => 'VARCHAR', 'length' => 255],
            // relations to employees table for pest reporter
            ['name' => 'reported_by', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'employee_profiles', 'column' => 'id']],
            // affected area
            ['name' => 'affected_area', 'type' => 'DECIMAL', 'length' => 10, 'precision' => 2],
            // date reported
            ['name' => 'date_reported', 'type' => 'DATE'],
            // location of the pest
            ['name' => 'location', 'type' => 'VARCHAR', 'length' => 255],
            // pest control notes
            ['name' => 'pest_control_notes', 'type' => 'TEXT','nullable' => false],
            ['name' => 'status', 'type' => 'VARCHAR', 'length' => 20, 'default' => 'active'],
        ]);
    }
    
    public function down()
    {
        $this->dropTable('farm_pests');
    }
}
