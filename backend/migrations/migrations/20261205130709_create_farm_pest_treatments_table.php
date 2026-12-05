<?php

// Migration: Create farm_pest_treatments_table table
// Created: 2026-12-05 13:07:09

class CreateFarmPestTreatmentsTable extends Migration
{
    public function up()
    {
        $this->createTable('farm_pest_treatments', [
            // Example columns:
            // relations to farm_pests table
            ['name' => 'farm_pest_id', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'farm_pests', 'column' => 'id']],
            // relations to employees table for treatment reporter
            ['name' => 'treated_by', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'employee_profiles', 'column' => 'id']],
            // relationship to farm_inputs table for treatment used
            ['name' => 'treatment_used', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'farm_inputs', 'column' => 'id']],
            // relationship to farms table
            ['name' => 'farm_id', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'farms', 'column' => 'id']],
            // application method
            ['name' => 'application_method', 'type' => 'VARCHAR', 'length' => 255],
            // treatment date
            ['name' => 'treatment_date', 'type' => 'DATE'],
            // treatment notes
            ['name' => 'treatment_notes', 'type' => 'TEXT','nullable' => true],
            // dosage used
            ['name' => 'dosage_used', 'type' => 'DECIMAL', 'length' => 10, 'precision' => 2],
            // dosage unit
            ['name' => 'dosage_unit', 'type' => 'VARCHAR', 'length' => 20],
            // treatment effectiveness
            ['name' => 'treatment_effectiveness', 'type' => 'VARCHAR', 'length' => 255],
            // treatment cost
            ['name' => 'treatment_cost', 'type' => 'DECIMAL', 'length' => 10, 'precision' => 2],
            // weather conditions during treatment
            ['name' => 'weather_conditions', 'type' => 'TEXT'],
            // next treatment date
            ['name' => 'next_treatment_date', 'type' => 'DATE'],
            ['name' => 'status', 'type' => 'VARCHAR', 'length' => 20, 'default' => 'active'],
        ]);
    }
    
    public function down()
    {
        $this->dropTable('farm_pest_treatments');
    }
}
