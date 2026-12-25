<?php

class CompostLog extends Model
{
    protected $table = 'compost_logs';

    protected $fillable = [
        'compost_batch_id', 'log_date', 'temperature', 'moisture', 'turned', 'notes',
    ];
}
