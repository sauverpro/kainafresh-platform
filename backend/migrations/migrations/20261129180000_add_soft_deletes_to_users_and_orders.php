<?php

class AddSoftDeletesToUsersAndOrders extends Migration
{
    public function up()
    {
        $this->db->query(
            "ALTER TABLE `users` ADD COLUMN `deleted_at` TIMESTAMP NULL DEFAULT NULL"
        );
        $this->db->query(
            "ALTER TABLE `orders` ADD COLUMN `deleted_at` TIMESTAMP NULL DEFAULT NULL"
        );
    }

    public function down()
    {
        $this->db->query("ALTER TABLE `orders` DROP COLUMN `deleted_at`");
        $this->db->query("ALTER TABLE `users` DROP COLUMN `deleted_at`");
    }
}
