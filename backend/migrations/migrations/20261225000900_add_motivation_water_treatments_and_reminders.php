<?php

class AddMotivationWaterTreatmentsAndReminders extends Migration
{
    private const REVIEW_COLUMNS = [
        ['name' => 'overtime', 'type' => 'DECIMAL(8,2)', 'nullable' => false, 'default' => '0'],
        ['name' => 'motivation_type', 'type' => 'VARCHAR', 'length' => 40, 'nullable' => true],
        ['name' => 'prize_amount', 'type' => 'DECIMAL(12,2)', 'nullable' => true],
        ['name' => 'certificate_title', 'type' => 'VARCHAR', 'length' => 100, 'nullable' => true],
        ['name' => 'certificate_ceo_name', 'type' => 'VARCHAR', 'length' => 100, 'nullable' => true],
        ['name' => 'certificate_date', 'type' => 'DATE', 'nullable' => true],
    ];

    public function up()
    {
        foreach (self::REVIEW_COLUMNS as $column) {
            $this->addColumn('performance_reviews', $column);
        }

        $this->createTable('water_treatments', [
            ['name' => 'water_resource_id', 'type' => 'INT', 'nullable' => false],
            ['name' => 'treatment_date', 'type' => 'DATE', 'nullable' => false],
            ['name' => 'treatment_method', 'type' => 'VARCHAR', 'length' => 100, 'nullable' => false],
            ['name' => 'product_used', 'type' => 'VARCHAR', 'length' => 150, 'nullable' => true],
            ['name' => 'dosage', 'type' => 'VARCHAR', 'length' => 100, 'nullable' => true],
            ['name' => 'treated_by', 'type' => 'VARCHAR', 'length' => 150, 'nullable' => true],
            ['name' => 'next_treatment_date', 'type' => 'DATE', 'nullable' => true],
            ['name' => 'notes', 'type' => 'TEXT', 'nullable' => true],
        ]);
        $this->db->query("
            ALTER TABLE `water_treatments`
            ADD CONSTRAINT `fk_water_treatments_resource`
            FOREIGN KEY (`water_resource_id`) REFERENCES `water_resources`(`id`)
            ON DELETE CASCADE ON UPDATE CASCADE
        ");

        // A reminder without a row is switched off.
        $this->createTable('reminder_settings', [
            ['name' => 'reminder_key', 'type' => 'VARCHAR', 'length' => 40, 'nullable' => false, 'unique' => true],
            ['name' => 'enabled', 'type' => 'TINYINT', 'nullable' => false, 'default' => '0'],
            ['name' => 'days_before', 'type' => 'INT', 'nullable' => false, 'default' => '7'],
            ['name' => 'by_email', 'type' => 'TINYINT', 'nullable' => false, 'default' => '1'],
            ['name' => 'by_phone', 'type' => 'TINYINT', 'nullable' => false, 'default' => '0'],
        ]);
        $this->createTable('reminder_recipients', [
            ['name' => 'reminder_group', 'type' => 'VARCHAR', 'length' => 20, 'nullable' => false],
            ['name' => 'channel', 'type' => 'VARCHAR', 'length' => 10, 'nullable' => false],
            ['name' => 'recipient', 'type' => 'VARCHAR', 'length' => 255, 'nullable' => false],
        ]);
        // Remembers what was sent, so nobody gets the same reminder twice.
        $this->createTable('reminder_log', [
            ['name' => 'reminder_key', 'type' => 'VARCHAR', 'length' => 40, 'nullable' => false],
            ['name' => 'record_id', 'type' => 'INT', 'nullable' => false],
            ['name' => 'due_date', 'type' => 'DATE', 'nullable' => false],
            ['name' => 'channel', 'type' => 'VARCHAR', 'length' => 10, 'nullable' => false],
            ['name' => 'recipient', 'type' => 'VARCHAR', 'length' => 255, 'nullable' => false],
        ]);
        $this->db->query("
            ALTER TABLE `reminder_log`
            ADD UNIQUE KEY `uq_reminder_log`
            (`reminder_key`, `record_id`, `due_date`, `channel`, `recipient`)
        ");
        $this->createTable('reminder_runs', [
            ['name' => 'source', 'type' => 'VARCHAR', 'length' => 10, 'nullable' => false],
            ['name' => 'emails_sent', 'type' => 'INT', 'nullable' => false],
            ['name' => 'texts_sent', 'type' => 'INT', 'nullable' => false],
            ['name' => 'failures', 'type' => 'INT', 'nullable' => false],
        ]);
    }

    public function down()
    {
        foreach (['reminder_runs', 'reminder_log', 'reminder_recipients', 'reminder_settings', 'water_treatments'] as $table) {
            $this->dropTable($table);
        }
        foreach (self::REVIEW_COLUMNS as $column) {
            $this->dropColumn('performance_reviews', $column['name']);
        }
    }
}
