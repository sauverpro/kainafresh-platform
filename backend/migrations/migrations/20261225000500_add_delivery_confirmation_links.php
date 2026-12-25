<?php

class AddDeliveryConfirmationLinks extends Migration
{
    public function up()
    {
        $columns = [
            ['name' => 'delivery_token', 'type' => 'VARCHAR', 'length' => 64, 'unique' => true],
            ['name' => 'delivery_token_expires_at', 'type' => 'DATETIME'],
            ['name' => 'delivery_link_sent_at', 'type' => 'DATETIME'],
            ['name' => 'delivery_link_channel', 'type' => 'VARCHAR', 'length' => 20],
            ['name' => 'delivery_link_recipient', 'type' => 'VARCHAR', 'length' => 255],
            ['name' => 'delivery_confirmed_at', 'type' => 'DATETIME'],
            ['name' => 'delivery_confirmed_by', 'type' => 'VARCHAR', 'length' => 255],
            ['name' => 'delivery_confirmation_notes', 'type' => 'TEXT'],
        ];
        foreach ($columns as $column) {
            $this->addColumn('farm_revenues', $column + ['nullable' => true]);
        }
    }

    public function down()
    {
        foreach ([
            'delivery_confirmation_notes', 'delivery_confirmed_by', 'delivery_confirmed_at',
            'delivery_link_recipient', 'delivery_link_channel', 'delivery_link_sent_at',
            'delivery_token_expires_at', 'delivery_token',
        ] as $column) {
            $this->dropColumn('farm_revenues', $column);
        }
    }
}
