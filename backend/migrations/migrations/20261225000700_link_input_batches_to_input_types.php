<?php

class LinkInputBatchesToInputTypes extends Migration
{
    public function up()
    {
        // Batch numbers belong to an input type. Which inputs were received
        // under a batch is recorded on each receipt in `farm_input_batches`.
        $this->addColumn('compost_batches', ['name' => 'farm_id', 'type' => 'INT', 'nullable' => true]);
        $this->addColumn('compost_batches', ['name' => 'application_date', 'type' => 'DATE', 'nullable' => true]);
        $this->db->query("
            UPDATE `compost_batches` `c`
            INNER JOIN `input_batches` `b` ON `b`.`id` = `c`.`input_batch_id`
            INNER JOIN `farm_inputs` `i` ON `i`.`id` = `b`.`farm_input_id`
            SET `c`.`farm_id` = `i`.`farm_id`
        ");

        $this->addColumn('input_batches', [
            'name' => 'input_type', 'type' => 'VARCHAR', 'length' => 255, 'nullable' => true,
        ]);
        $this->db->query("
            UPDATE `input_batches` `b`
            INNER JOIN `farm_inputs` `i` ON `i`.`id` = `b`.`farm_input_id`
            SET `b`.`input_type` = COALESCE(NULLIF(TRIM(`i`.`input_type`), ''), 'Other')
        ");
        $this->db->query("
            UPDATE `input_batches` `b`
            LEFT JOIN `compost_batches` `c` ON `c`.`input_batch_id` = `b`.`id`
            SET `b`.`input_type` = IF(`c`.`id` IS NULL, 'Other', 'Organic manure/compost')
            WHERE `b`.`input_type` IS NULL
        ");
        // The same number on two inputs of one type stays distinguishable.
        $this->db->query("
            UPDATE `input_batches` `b`
            INNER JOIN (
                SELECT `input_type`, `batch_code`, MIN(`id`) AS `first_id`
                FROM `input_batches` GROUP BY `input_type`, `batch_code`
            ) `f` ON `f`.`input_type` = `b`.`input_type` AND `f`.`batch_code` = `b`.`batch_code`
            SET `b`.`batch_code` = CONCAT(LEFT(`b`.`batch_code`, 85), '-', `b`.`id`)
            WHERE `b`.`id` != `f`.`first_id`
        ");
        $this->db->query("ALTER TABLE `input_batches` DROP FOREIGN KEY `fk_input_batches_input`");
        $this->db->query("ALTER TABLE `input_batches` DROP INDEX `uq_input_batches_code`");
        $this->dropColumn('input_batches', 'farm_input_id');
        $this->dropColumn('input_batches', 'expiry_date');
        $this->db->query("
            ALTER TABLE `input_batches`
            MODIFY `input_type` VARCHAR(255) NOT NULL,
            ADD UNIQUE KEY `uq_input_batches_type_code` (`input_type`, `batch_code`)
        ");
    }

    public function down()
    {
        // Batches without a receipt have no input to return to.
        $this->db->query("ALTER TABLE `input_batches` DROP INDEX `uq_input_batches_type_code`");
        $this->addColumn('input_batches', ['name' => 'expiry_date', 'type' => 'DATE', 'nullable' => true]);
        $this->addColumn('input_batches', ['name' => 'farm_input_id', 'type' => 'INT', 'nullable' => true]);
        $this->db->query("
            UPDATE `input_batches` `b`
            INNER JOIN (
                SELECT `input_batch_id`, MIN(`farm_input_id`) AS `farm_input_id`, MIN(`expiry_date`) AS `expiry_date`
                FROM `farm_input_batches` WHERE `input_batch_id` IS NOT NULL GROUP BY `input_batch_id`
            ) `r` ON `r`.`input_batch_id` = `b`.`id`
            SET `b`.`farm_input_id` = `r`.`farm_input_id`, `b`.`expiry_date` = `r`.`expiry_date`
        ");
        $this->db->query("
            ALTER TABLE `input_batches`
            ADD UNIQUE KEY `uq_input_batches_code` (`farm_input_id`, `batch_code`),
            ADD CONSTRAINT `fk_input_batches_input`
            FOREIGN KEY (`farm_input_id`) REFERENCES `farm_inputs`(`id`)
            ON DELETE RESTRICT ON UPDATE CASCADE
        ");
        $this->dropColumn('input_batches', 'input_type');
        $this->dropColumn('compost_batches', 'application_date');
        $this->dropColumn('compost_batches', 'farm_id');
    }
}
