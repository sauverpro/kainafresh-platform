<?php

class AddDeliveryNotesAndHarvestFeedback extends Migration
{
    public function up()
    {
        // A sale is pending delivery until its delivery note is attached.
        $this->addColumn('farm_revenues', [
            'name' => 'delivery_note',
            'type' => 'VARCHAR',
            'length' => 255,
            'nullable' => true,
        ]);
        $this->addColumn('farm_revenues', [
            'name' => 'delivery_note_name',
            'type' => 'VARCHAR',
            'length' => 255,
            'nullable' => true,
        ]);
        $this->addColumn('farm_revenues', [
            'name' => 'delivered_at',
            'type' => 'DATETIME',
            'nullable' => true,
        ]);

        $this->createTable('harvest_feedback', [
            ['name' => 'harvest_id', 'type' => 'INT', 'nullable' => false],
            ['name' => 'farm_revenue_id', 'type' => 'INT', 'nullable' => true],
            ['name' => 'feedback_date', 'type' => 'DATE', 'nullable' => false],
            ['name' => 'feedback', 'type' => 'TEXT', 'nullable' => false],
        ]);
        $this->db->query("
            ALTER TABLE `harvest_feedback`
            ADD CONSTRAINT `fk_harvest_feedback_harvest`
            FOREIGN KEY (`harvest_id`) REFERENCES `havests`(`id`)
            ON DELETE RESTRICT ON UPDATE CASCADE
        ");
        $this->db->query("
            ALTER TABLE `harvest_feedback`
            ADD CONSTRAINT `fk_harvest_feedback_revenue`
            FOREIGN KEY (`farm_revenue_id`) REFERENCES `farm_revenues`(`id`)
            ON DELETE RESTRICT ON UPDATE CASCADE
        ");

        // The recalling customer is the customer of the linked feedback's sale.
        $this->createTable('harvest_recalls', [
            ['name' => 'harvest_feedback_id', 'type' => 'INT', 'nullable' => false, 'unique' => true],
            ['name' => 'variety', 'type' => 'VARCHAR', 'length' => 255, 'nullable' => false],
            ['name' => 'delivery_date', 'type' => 'DATE', 'nullable' => false],
            ['name' => 'delivery_time', 'type' => 'TIME', 'nullable' => false],
            ['name' => 'reason', 'type' => 'TEXT', 'nullable' => false],
            ['name' => 'recalled_quantity', 'type' => 'DECIMAL(15,3)', 'nullable' => false],
            ['name' => 'action_taken', 'type' => 'TEXT', 'nullable' => false],
        ]);
        $this->db->query("
            ALTER TABLE `harvest_recalls`
            ADD CONSTRAINT `fk_harvest_recalls_feedback`
            FOREIGN KEY (`harvest_feedback_id`) REFERENCES `harvest_feedback`(`id`)
            ON DELETE CASCADE ON UPDATE CASCADE
        ");
    }

    public function down()
    {
        $this->dropTable('harvest_recalls');
        $this->dropTable('harvest_feedback');
        $this->dropColumn('farm_revenues', 'delivered_at');
        $this->dropColumn('farm_revenues', 'delivery_note_name');
        $this->dropColumn('farm_revenues', 'delivery_note');
    }
}
