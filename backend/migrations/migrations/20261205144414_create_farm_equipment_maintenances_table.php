<?php

// Migration: Create farm_equipment_maintenances_table table
// Created: 2026-12-05 14:44:14

class FarmEquipmentMaintenancesTable extends Migration
{
    public function up()
    {
        $this->createTable('farm_equipment_maintenances_table', [
            // Example columns:
            // relationship to farm table
            ['name' => 'farm_id', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'farms', 'column' => 'id']],
            // relationship to farm_equipment table
            ['name' => 'farm_equipment_id', 'type' => 'INT', 'length' => 11, 'foreign_key' => ['table' => 'farm_equipments', 'column' => 'id']],
            // maintenance type
            ['name' => 'maintenance_type', 'type' => 'VARCHAR', 'length' => 255],
            // maintenance date
            ['name' => 'maintenance_date', 'type' => 'DATE'],
            // maintenance cost
            ['name' => 'maintenance_cost', 'type' => 'DECIMAL', 'length' => 10, 'precision' => 2],
            // maintenance notes
            ['name' => 'maintenance_notes', 'type' => 'TEXT'],
            // status like pending, completed, etc.
            ['name' => 'status', 'type' => 'VARCHAR', 'length' => 20, 'default' => 'scheduled'],
            // completion date
            ['name' => 'completion_date', 'type' => 'DATE','nullable' => true],
            // completion notes
            ['name' => 'completion_notes', 'type' => 'TEXT','nullable' => true],
            // completed by  
            ['name' => 'completed_by', 'type' => 'VARCHAR', 'length' => 255,'nullable' => true],
        ]);
    }
    
    public function down()
    {
        $this->dropTable('farm_equipment_maintenances_table');
    }
}
