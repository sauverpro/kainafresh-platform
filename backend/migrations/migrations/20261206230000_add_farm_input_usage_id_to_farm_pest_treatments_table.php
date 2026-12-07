<?php

class AddFarmInputUsageIdToFarmPestTreatmentsTable extends Migration
{
    public function up()
    {
        if (!$this->addColumn('farm_pest_treatments', [
            'name' => 'farm_input_usage_id',
            'type' => 'INT',
            'length' => 11,
            'nullable' => true,
        ])) {
            throw new RuntimeException('Failed to link pest treatments to input usage.');
        }
        if (!$this->db->query(
            'CREATE UNIQUE INDEX `idx_farm_pest_treatments_input_usage`
             ON `farm_pest_treatments` (`farm_input_usage_id`)'
        )) {
            throw new RuntimeException('Failed to index pest treatment input usage.');
        }
    }

    public function down()
    {
        if (!$this->db->query(
            'DROP INDEX `idx_farm_pest_treatments_input_usage`
             ON `farm_pest_treatments`'
        )) {
            throw new RuntimeException('Failed to remove pest treatment input usage index.');
        }
        $this->dropColumn('farm_pest_treatments', 'farm_input_usage_id');
    }
}
