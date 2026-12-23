<?php

// Migration: Create farm_pest_evaluation_table table
// Created: 2026-12-05 13:15:17

class CreateFarmPestEvaluationTable extends Migration
{
    public function up()
    {
        $this->createTable('farm_pest_evaluation', [
            // Example columns:
            // relations to farm_pests table
            ['name' => 'farm_pest_id', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'farm_pests', 'column' => 'id']],
            // relationship to employees table for evaluator
            ['name' => 'evaluated_by', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'employee_profiles', 'column' => 'id']],
            // relationship to farms table
            ['name' => 'farm_id', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'farms', 'column' => 'id']],
            // evaluation date
            ['name' => 'evaluation_date', 'type' => 'DATE'],
            // treatment effectiveness
            ['name' => 'treatment_effectiveness', 'type' => 'VARCHAR', 'length' => 255],
            // current pest severity
            ['name' => 'current_pest_severity', 'type' => 'VARCHAR', 'length' => 255],
            // followup required
            ['name' => 'followup_required', 'type' => 'BOOLEAN'],
            // followup date if followup required
            ['name' => 'followup_date', 'type' => 'DATE','nullable' => true],
            // evaluation notes
            ['name' => 'evaluation_notes', 'type' => 'TEXT','nullable' => true],
            ['name' => 'status', 'type' => 'VARCHAR', 'length' => 20, 'default' => 'active'],
        ]);
    }
    
    public function down()
    {
        $this->dropTable('farm_pest_evaluation');
    }
}
