<?php

class AddInputBatchesAndCompostBatches extends Migration
{
    public function up()
    {
        // One row per batch ID. `farm_input_batches` keeps one row per purchase,
        // so the same batch can be received many times.
        $this->createTable('input_batches', [
            ['name' => 'farm_input_id', 'type' => 'INT', 'nullable' => false],
            ['name' => 'batch_code', 'type' => 'VARCHAR', 'length' => 100, 'nullable' => false],
            ['name' => 'expiry_date', 'type' => 'DATE', 'nullable' => true],
            ['name' => 'created_by', 'type' => 'INT', 'nullable' => true],
        ]);
        $this->db->query("
            ALTER TABLE `input_batches`
            ADD UNIQUE KEY `uq_input_batches_code` (`farm_input_id`, `batch_code`),
            ADD CONSTRAINT `fk_input_batches_input`
            FOREIGN KEY (`farm_input_id`) REFERENCES `farm_inputs`(`id`)
            ON DELETE RESTRICT ON UPDATE CASCADE
        ");
        foreach (['farm_input_batches', 'farm_input_usage'] as $table) {
            $this->addColumn($table, ['name' => 'input_batch_id', 'type' => 'INT', 'nullable' => true]);
            $this->db->query("
                ALTER TABLE `$table`
                ADD CONSTRAINT `fk_{$table}_input_batch`
                FOREIGN KEY (`input_batch_id`) REFERENCES `input_batches`(`id`)
                ON DELETE RESTRICT ON UPDATE CASCADE
            ");
        }

        $this->createTable('compost_batches', [
            ['name' => 'input_batch_id', 'type' => 'INT', 'nullable' => false, 'unique' => true],
            ['name' => 'start_date', 'type' => 'DATE', 'nullable' => false],
            ['name' => 'end_date', 'type' => 'DATE', 'nullable' => true],
            ['name' => 'pile_length', 'type' => 'DECIMAL(8,2)', 'nullable' => false],
            ['name' => 'pile_width', 'type' => 'DECIMAL(8,2)', 'nullable' => false],
            ['name' => 'pile_height', 'type' => 'DECIMAL(8,2)', 'nullable' => false],
            ['name' => 'notes', 'type' => 'TEXT', 'nullable' => true],
            ['name' => 'harvested_at', 'type' => 'DATETIME', 'nullable' => true],
            ['name' => 'harvest_quantity', 'type' => 'DECIMAL(10,2)', 'nullable' => true],
            ['name' => 'harvest_quality', 'type' => 'VARCHAR', 'length' => 40, 'nullable' => true],
            ['name' => 'harvest_notes', 'type' => 'TEXT', 'nullable' => true],
        ]);
        $this->db->query("
            ALTER TABLE `compost_batches`
            ADD CONSTRAINT `fk_compost_batches_input_batch`
            FOREIGN KEY (`input_batch_id`) REFERENCES `input_batches`(`id`)
            ON DELETE RESTRICT ON UPDATE CASCADE
        ");

        $this->createTable('compost_feedstocks', [
            ['name' => 'compost_batch_id', 'type' => 'INT', 'nullable' => false],
            ['name' => 'material', 'type' => 'VARCHAR', 'length' => 40, 'nullable' => false],
            ['name' => 'quantity_kg', 'type' => 'DECIMAL(10,2)', 'nullable' => false],
        ]);
        // A log is a reading, a turning, or both on the same day.
        $this->createTable('compost_logs', [
            ['name' => 'compost_batch_id', 'type' => 'INT', 'nullable' => false],
            ['name' => 'log_date', 'type' => 'DATE', 'nullable' => false],
            ['name' => 'temperature', 'type' => 'DECIMAL(5,2)', 'nullable' => true],
            ['name' => 'moisture', 'type' => 'DECIMAL(5,2)', 'nullable' => true],
            ['name' => 'turned', 'type' => 'TINYINT', 'nullable' => false, 'default' => '0'],
            ['name' => 'notes', 'type' => 'TEXT', 'nullable' => true],
        ]);
        foreach (['compost_feedstocks', 'compost_logs'] as $table) {
            $this->db->query("
                ALTER TABLE `$table`
                ADD CONSTRAINT `fk_{$table}_batch`
                FOREIGN KEY (`compost_batch_id`) REFERENCES `compost_batches`(`id`)
                ON DELETE CASCADE ON UPDATE CASCADE
            ");
        }
    }

    public function down()
    {
        $this->dropTable('compost_logs');
        $this->dropTable('compost_feedstocks');
        $this->dropTable('compost_batches');
        foreach (['farm_input_usage', 'farm_input_batches'] as $table) {
            $this->db->query("ALTER TABLE `$table` DROP FOREIGN KEY `fk_{$table}_input_batch`");
            $this->dropColumn($table, 'input_batch_id');
        }
        $this->dropTable('input_batches');
    }
}
