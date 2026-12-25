<?php

class AddRecallReplacementsAndWriteOffs extends Migration
{
    public function up()
    {
        // The rest of the recalled quantity is refunded or credited, which is
        // what every recall recorded before this change did.
        $this->addColumn('harvest_recalls', [
            'name' => 'replaced_quantity',
            'type' => 'DECIMAL(15,3)',
            'default' => '0.000',
            'nullable' => false,
        ]);

        $this->createTable('stock_write_offs', [
            ['name' => 'harvest_recall_id', 'type' => 'INT', 'nullable' => false],
            ['name' => 'quantity', 'type' => 'DECIMAL(15,3)', 'nullable' => false],
            ['name' => 'write_off_date', 'type' => 'DATE', 'nullable' => false],
            ['name' => 'disposal_method', 'type' => 'VARCHAR', 'length' => 40, 'nullable' => false],
            ['name' => 'reason', 'type' => 'TEXT', 'nullable' => false],
            ['name' => 'recorded_by', 'type' => 'INT', 'nullable' => true],
            ['name' => 'recorded_by_name', 'type' => 'VARCHAR', 'length' => 255, 'nullable' => true],
        ]);
        // RESTRICT keeps the loss history: a written-off recall cannot be deleted.
        $this->db->query("
            ALTER TABLE `stock_write_offs`
            ADD CONSTRAINT `fk_stock_write_offs_recall`
            FOREIGN KEY (`harvest_recall_id`) REFERENCES `harvest_recalls`(`id`)
            ON DELETE RESTRICT ON UPDATE CASCADE
        ");
    }

    public function down()
    {
        $this->dropTable('stock_write_offs');
        $this->dropColumn('harvest_recalls', 'replaced_quantity');
    }
}
