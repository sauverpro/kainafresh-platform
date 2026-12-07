<?php

class AddEmergencyTrackingToFarmExpensesTable extends Migration
{
    public function up()
    {
        $this->addColumn('farm_expenses', [
            'name' => 'is_emergency',
            'type' => 'TINYINT(1)',
            'default' => '0',
            'nullable' => false,
        ]);
        $this->addColumn('farm_expenses', [
            'name' => 'emergency_reason',
            'type' => 'TEXT',
            'nullable' => true,
        ]);
    }

    public function down()
    {
        $this->dropColumn('farm_expenses', 'emergency_reason');
        $this->dropColumn('farm_expenses', 'is_emergency');
    }
}
