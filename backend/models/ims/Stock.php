<?php

class Stock extends Model
{
    protected $table = 'stocks';

    protected $primaryKey = 'id';

    protected $fillable = [
        'productid',
        'variety',
        'grade',
        'quantity',
        'farm_plot',
        'harvest_date',
        'pack_date',
        'harvest_id',
        'harvest_quantity_added',
        'harvest_recall_id',
    ];

    /**
     * Get all stocks with product and unit information.
     */
    public function allWithProducts()
    {
        $sql = "SELECT
                    s.*,
                    p.name AS product_name,
                    p.product_image,
                    p.unit_id,
                    u.code AS unit_code,
                    u.name AS unit_name,
                    u.symbol AS unit_symbol,
                    r.reason AS recall_reason,
                    r.action_taken AS recall_action
                FROM `{$this->table}` s
                INNER JOIN `products` p
                    ON p.id = s.productid
                LEFT JOIN `units` u
                    ON u.id = p.unit_id
                LEFT JOIN `harvest_recalls` r
                    ON r.id = s.harvest_recall_id
                ORDER BY s.id DESC";

        $stmt = $this->db->prepare($sql);

        $stmt->execute();

        $result = $stmt->get_result();

        return $this->fetchAll($result);
    }

    /**
     * Get a single stock with product and unit information.
     */
    public function findWithProduct($id)
    {
        $sql = "SELECT
                    s.*,
                    p.name AS product_name,
                    p.product_image,
                    p.unit_id,
                    u.code AS unit_code,
                    u.name AS unit_name,
                    u.symbol AS unit_symbol,
                    r.reason AS recall_reason,
                    r.action_taken AS recall_action
                FROM `{$this->table}` s
                INNER JOIN `products` p
                    ON p.id = s.productid
                LEFT JOIN `units` u
                    ON u.id = p.unit_id
                LEFT JOIN `harvest_recalls` r
                    ON r.id = s.harvest_recall_id
                WHERE s.id = ?
                LIMIT 1";

        $stmt = $this->db->prepare($sql);

        $stmt->bind_param("i", $id);

        $stmt->execute();

        $result = $stmt->get_result();

        return $this->fetchOne($result);
    }

    /**
     * Keep the faulty stock of a recall in step with the recalled quantity,
     * less anything already written off.
     * Returns false when the harvest has no stock to take the product from.
     */
    public function saveRecalledStock($harvestId, $recall, $writtenOffQuantity = 0)
    {
        $source = $this->findBy('harvest_id', $harvestId);
        if (!$source) {
            return false;
        }

        $recallId = (int) $recall['id'];
        $data = [
            'productid' => (int) $source['productid'],
            'variety' => $recall['variety'],
            'quantity' => max(0, round((float) $recall['recalled_quantity'] - $writtenOffQuantity, 3)),
            'farm_plot' => $source['farm_plot'],
            'harvest_date' => $source['harvest_date'],
            'harvest_recall_id' => $recallId,
        ];
        $existing = $this->findBy('harvest_recall_id', $recallId);

        return (bool) ($existing
            ? $this->update((int) $existing['id'], $data)
            : $this->create($data));
    }

    /**
     * Add to (or, with a negative quantity, take from) a harvest's good stock.
     * Returns false when there is not enough good stock.
     */
    public function adjustHarvestStock($harvestId, $quantity)
    {
        $quantity = round((float) $quantity, 3);
        if ($quantity == 0) {
            return true;
        }
        $stmt = $this->db->prepare(
            "UPDATE `{$this->table}` SET `quantity` = `quantity` + ?
             WHERE `harvest_id` = ? AND `quantity` + ? >= -0.0005"
        );
        $stmt->bind_param('did', $quantity, $harvestId, $quantity);
        $stmt->execute();

        return $stmt->affected_rows === 1;
    }

    public function harvestStockQuantity($harvestId)
    {
        $stock = $this->findBy('harvest_id', $harvestId);

        return $stock ? (float) $stock['quantity'] : 0.0;
    }

    private function findBy($column, $id)
    {
        $stmt = $this->db->prepare(
            "SELECT * FROM `{$this->table}` WHERE `$column` = ? LIMIT 1"
        );
        $stmt->bind_param('i', $id);
        $stmt->execute();

        return $this->fetchOne($stmt->get_result());
    }

    /**
     * Check whether a product exists.
     */
    public function productExists($productId)
    {
        $sql = "SELECT `id`
                FROM `products`
                WHERE `id` = ?
                LIMIT 1";

        $stmt = $this->db->prepare($sql);

        $stmt->bind_param("i", $productId);

        $stmt->execute();

        $result = $stmt->get_result();

        return $result->num_rows > 0;
    }
}
