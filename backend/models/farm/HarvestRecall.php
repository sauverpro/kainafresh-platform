<?php

class HarvestRecall extends Model
{
    protected $table = 'harvest_recalls';

    protected $fillable = [
        'harvest_feedback_id',
        'variety',
        'delivery_date',
        'delivery_time',
        'reason',
        'recalled_quantity',
        'replaced_quantity',
        'action_taken',
    ];

    public function findByFeedback($feedbackId)
    {
        $statement = $this->db->prepare(
            'SELECT * FROM `harvest_recalls` WHERE `harvest_feedback_id` = ?'
        );
        $statement->bind_param('i', $feedbackId);
        $statement->execute();

        return $this->fetchOne($statement->get_result());
    }

    public function lock($id)
    {
        $statement = $this->db->prepare(
            'SELECT * FROM `harvest_recalls` WHERE `id` = ? FOR UPDATE'
        );
        $statement->bind_param('i', $id);
        $statement->execute();

        return $this->fetchOne($statement->get_result());
    }

    /**
     * Quantity refunded or credited on one sale. Replaced quantities are left
     * out because the customer still holds the goods that replaced them.
     */
    public function refundedQuantity($revenueId, $exceptFeedbackId = 0)
    {
        return $this->sumForSale(
            '`r`.`recalled_quantity` - `r`.`replaced_quantity`',
            $revenueId,
            $exceptFeedbackId
        );
    }

    /**
     * Total quantity already recalled from one sale, optionally ignoring the
     * recall being edited.
     */
    public function recalledQuantity($revenueId, $exceptFeedbackId = 0)
    {
        return $this->sumForSale('`r`.`recalled_quantity`', $revenueId, $exceptFeedbackId);
    }

    private function sumForSale($expression, $revenueId, $exceptFeedbackId)
    {
        $statement = $this->db->prepare(
            'SELECT COALESCE(SUM(' . $expression . '), 0) AS `quantity`
             FROM `harvest_recalls` `r`
             INNER JOIN `harvest_feedback` `f` ON `f`.`id` = `r`.`harvest_feedback_id`
             WHERE `f`.`farm_revenue_id` = ? AND `f`.`id` != ?'
        );
        $statement->bind_param('ii', $revenueId, $exceptFeedbackId);
        $statement->execute();

        return (float) $statement->get_result()->fetch_assoc()['quantity'];
    }
}
