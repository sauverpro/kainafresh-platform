<?php

class AddFaultyRecallStock extends Migration
{
    public function up()
    {
        // Stock linked to a recall is the returned, faulty quantity. It is kept
        // apart from the harvest's own stock and disappears with its recall.
        $this->addColumn('stocks', [
            'name' => 'harvest_recall_id',
            'type' => 'INT',
            'nullable' => true,
        ]);
        $this->db->query("
            ALTER TABLE `stocks`
            ADD UNIQUE KEY `uq_stocks_harvest_recall_id` (`harvest_recall_id`)
        ");
        $this->db->query("
            ALTER TABLE `stocks`
            ADD CONSTRAINT `fk_stocks_harvest_recall`
            FOREIGN KEY (`harvest_recall_id`) REFERENCES `harvest_recalls`(`id`)
            ON DELETE CASCADE ON UPDATE CASCADE
        ");

        // Return the quantity of recalls recorded before this change.
        $this->db->query("
            INSERT INTO `stocks`
                (`productid`, `variety`, `quantity`, `farm_plot`, `harvest_date`, `harvest_recall_id`)
            SELECT `s`.`productid`, `r`.`variety`, `r`.`recalled_quantity`,
                   `s`.`farm_plot`, `s`.`harvest_date`, `r`.`id`
            FROM `harvest_recalls` `r`
            INNER JOIN `harvest_feedback` `f` ON `f`.`id` = `r`.`harvest_feedback_id`
            INNER JOIN `stocks` `s` ON `s`.`harvest_id` = `f`.`harvest_id`
        ");
    }

    public function down()
    {
        $this->db->query("DELETE FROM `stocks` WHERE `harvest_recall_id` IS NOT NULL");
        $this->db->query("ALTER TABLE `stocks` DROP FOREIGN KEY `fk_stocks_harvest_recall`");
        $this->db->query("ALTER TABLE `stocks` DROP INDEX `uq_stocks_harvest_recall_id`");
        $this->dropColumn('stocks', 'harvest_recall_id');
    }
}
