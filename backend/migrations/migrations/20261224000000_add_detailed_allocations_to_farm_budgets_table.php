<?php

class AddDetailedAllocationsToFarmBudgetsTable extends Migration
{
    public function up()
    {
        foreach ([
            'allocated_seeds',
            'allocated_organic_manure',
            'allocated_fertilizer',
            'allocated_pesticides',
            'allocated_fungicides',
            'allocated_insurance',
            'allocated_training_visits',
            'allocated_irrigation',
            'allocated_mulching',
        ] as $column) {
            $this->addColumn('farm_budgets', [
                'name' => $column,
                'type' => 'DECIMAL(15,2)',
                'default' => '0.00',
                'nullable' => false,
            ]);
        }
    }

    public function down()
    {
        foreach ([
            'allocated_mulching',
            'allocated_irrigation',
            'allocated_training_visits',
            'allocated_insurance',
            'allocated_fungicides',
            'allocated_pesticides',
            'allocated_fertilizer',
            'allocated_organic_manure',
            'allocated_seeds',
        ] as $column) {
            $this->dropColumn('farm_budgets', $column);
        }
    }
}
