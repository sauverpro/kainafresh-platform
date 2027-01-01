<?php

class SendRemindersEveryDay extends Migration
{
    public function up()
    {
        // One row per day, so a reminder repeats daily but never twice on the same day.
        $this->db->query("
            ALTER TABLE `reminder_log`
            ADD `sent_on` DATE NOT NULL DEFAULT '2000-01-01',
            DROP KEY `uq_reminder_log`,
            ADD UNIQUE KEY `uq_reminder_log`
            (`reminder_key`, `record_id`, `due_date`, `channel`, `recipient`, `sent_on`)
        ");
        $this->db->query('UPDATE `reminder_log` SET `sent_on` = DATE(`created_at`)');
    }

    public function down()
    {
        // Keep the first row of each reminder; the old key allows only one.
        $this->db->query('
            DELETE later FROM `reminder_log` later
            INNER JOIN `reminder_log` first
                ON first.reminder_key = later.reminder_key AND first.record_id = later.record_id
                AND first.due_date = later.due_date AND first.channel = later.channel
                AND first.recipient = later.recipient AND first.id < later.id
        ');
        $this->db->query("
            ALTER TABLE `reminder_log`
            DROP KEY `uq_reminder_log`,
            DROP COLUMN `sent_on`,
            ADD UNIQUE KEY `uq_reminder_log`
            (`reminder_key`, `record_id`, `due_date`, `channel`, `recipient`)
        ");
    }
}
