<?php

class AddEquipmentTypeToFarmEquipmentsTable extends Migration
{
    public function up()
    {
        if (!$this->addColumn('farm_equipments', [
            'name' => 'equipment_type',
            'type' => 'VARCHAR',
            'length' => 100,
            'nullable' => true,
        ])) {
            throw new RuntimeException('Failed to add equipment type.');
        }
    }

    public function down()
    {
        $this->dropColumn('farm_equipments', 'equipment_type');
    }
}
