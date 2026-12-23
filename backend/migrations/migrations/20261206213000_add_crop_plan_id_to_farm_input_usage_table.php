<?php

class AddCropPlanIdToFarmInputUsageTable extends Migration
{
    public function up()
    {
        if (!$this->addColumn('farm_input_usage', [
            'name' => 'crop_plan_id',
            'type' => 'INT',
            'length' => 11,
            'nullable' => true,
        ])) {
            throw new RuntimeException('Failed to add crop-plan link to input usage.');
        }
        if (!$this->db->query(
            'CREATE INDEX `idx_farm_input_usage_crop_plan`
             ON `farm_input_usage` (`crop_plan_id`)'
        )) {
            throw new RuntimeException('Failed to index crop-plan input usage.');
        }
    }

    public function down()
    {
        if (!$this->db->query(
            'DROP INDEX `idx_farm_input_usage_crop_plan` ON `farm_input_usage`'
        )) {
            throw new RuntimeException('Failed to remove crop-plan input usage index.');
        }
        $this->dropColumn('farm_input_usage', 'crop_plan_id');
    }
}
