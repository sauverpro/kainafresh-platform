<?php

class MakeCompostDetailsOptional extends Migration
{
    public function up()
    {
        $this->db->query("
            ALTER TABLE `compost_batches`
            MODIFY `start_date` DATE NULL,
            MODIFY `pile_length` DECIMAL(8,2) NULL,
            MODIFY `pile_width` DECIMAL(8,2) NULL,
            MODIFY `pile_height` DECIMAL(8,2) NULL
        ");
    }

    public function down()
    {
        // Batches recorded without these details get the harvest date and zeros.
        $this->db->query("
            UPDATE `compost_batches`
            SET `start_date` = COALESCE(`start_date`, DATE(`harvested_at`), DATE(`created_at`)),
                `pile_length` = COALESCE(`pile_length`, 0),
                `pile_width` = COALESCE(`pile_width`, 0),
                `pile_height` = COALESCE(`pile_height`, 0)
        ");
        $this->db->query("
            ALTER TABLE `compost_batches`
            MODIFY `start_date` DATE NOT NULL,
            MODIFY `pile_length` DECIMAL(8,2) NOT NULL,
            MODIFY `pile_width` DECIMAL(8,2) NOT NULL,
            MODIFY `pile_height` DECIMAL(8,2) NOT NULL
        ");
    }
}
