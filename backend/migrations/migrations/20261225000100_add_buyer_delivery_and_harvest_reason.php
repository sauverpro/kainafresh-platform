<?php

class AddBuyerDeliveryAndHarvestReason extends Migration
{
    public function up()
    {
        $this->addColumn('farm_customers', [
            'name' => 'buyer_market',
            'type' => 'VARCHAR',
            'length' => 20,
            'nullable' => true,
        ]);
        $this->addColumn('farm_customers', [
            'name' => 'buyer_type',
            'type' => 'VARCHAR',
            'length' => 20,
            'nullable' => true,
        ]);

        $this->addColumn('farm_revenues', [
            'name' => 'delivery_vehicle_plate',
            'type' => 'VARCHAR',
            'length' => 30,
            'nullable' => true,
        ]);
        $this->addColumn('farm_revenues', [
            'name' => 'delivery_driver_name',
            'type' => 'VARCHAR',
            'length' => 255,
            'nullable' => true,
        ]);
        $this->addColumn('farm_revenues', [
            'name' => 'delivery_driver_id',
            'type' => 'VARCHAR',
            'length' => 100,
            'nullable' => true,
        ]);
        $this->addColumn('farm_revenues', [
            'name' => 'delivery_destination',
            'type' => 'TEXT',
            'nullable' => true,
        ]);
        $this->addColumn('farm_revenues', [
            'name' => 'delivery_date',
            'type' => 'DATE',
            'nullable' => true,
        ]);
        $this->addColumn('farm_revenues', [
            'name' => 'delivery_time',
            'type' => 'TIME',
            'nullable' => true,
        ]);

        $this->addColumn('havests', [
            'name' => 'harvest_reason',
            'type' => 'TEXT',
            'nullable' => true,
        ]);
    }

    public function down()
    {
        $this->dropColumn('havests', 'harvest_reason');
        $this->dropColumn('farm_revenues', 'delivery_time');
        $this->dropColumn('farm_revenues', 'delivery_date');
        $this->dropColumn('farm_revenues', 'delivery_destination');
        $this->dropColumn('farm_revenues', 'delivery_driver_id');
        $this->dropColumn('farm_revenues', 'delivery_driver_name');
        $this->dropColumn('farm_revenues', 'delivery_vehicle_plate');
        $this->dropColumn('farm_customers', 'buyer_type');
        $this->dropColumn('farm_customers', 'buyer_market');
    }
}
