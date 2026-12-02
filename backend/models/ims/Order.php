<?php

class Order extends Model
{
    protected $table = 'orders';

    protected $primaryKey = 'id';

    protected $fillable = [
        'user_id',
        'customer_id',
        'order_date',
        'orderId',
        'status',
        'total',
        'order_source'
    ];

    public function find($id)
    {
        $sql = "SELECT * FROM `{$this->table}` WHERE `{$this->primaryKey}` = ? AND `deleted_at` IS NULL";
        $stmt = $this->db->prepare($sql);
        $stmt->bind_param("i", $id);
        $stmt->execute();

        return $this->fetchOne($stmt->get_result());
    }

    public function delete($id)
    {
        $sql = "UPDATE `{$this->table}` SET `deleted_at` = CURRENT_TIMESTAMP WHERE `{$this->primaryKey}` = ? AND `deleted_at` IS NULL";
        $stmt = $this->db->prepare($sql);
        $stmt->bind_param("i", $id);

        return $stmt->execute() && $stmt->affected_rows === 1;
    }

    /**
     * Get all orders with user and customer information.
     */
    public function allWithRelations()
    {
        $sql = "SELECT
                    o.*,
                    u.username AS user_username,
                    u.full_name AS user_full_name,
                    c.first_name AS customer_first_name,
                    c.last_name AS customer_last_name,
                    c.phone AS customer_phone,
                    c.email AS customer_email
                FROM `{$this->table}` o
                INNER JOIN `users` u ON u.id = o.user_id
                LEFT JOIN `customers` c ON c.id = o.customer_id
                WHERE o.deleted_at IS NULL
                ORDER BY o.id DESC";

        $stmt = $this->db->prepare($sql);
        $stmt->execute();

        $result = $stmt->get_result();

        return $this->fetchAll($result);
    }

    /**
     * Get one order with user and customer information.
     */
    public function findWithRelations($id)
    {
        $sql = "SELECT
                    o.*,
                    u.username AS user_username,
                    u.full_name AS user_full_name,
                    c.first_name AS customer_first_name,
                    c.last_name AS customer_last_name,
                    c.phone AS customer_phone,
                    c.email AS customer_email
                FROM `{$this->table}` o
                INNER JOIN `users` u ON u.id = o.user_id
                LEFT JOIN `customers` c ON c.id = o.customer_id
                WHERE o.id = ? AND o.deleted_at IS NULL
                LIMIT 1";

        $stmt = $this->db->prepare($sql);
        $stmt->bind_param("i", $id);
        $stmt->execute();

        $result = $stmt->get_result();

        return $this->fetchOne($result);
    }

    /**
     * Check whether a user exists.
     */
    public function userExists($userId)
    {
        $sql = "SELECT id FROM users WHERE id = ? LIMIT 1";

        $stmt = $this->db->prepare($sql);
        $stmt->bind_param("i", $userId);
        $stmt->execute();

        return $stmt->get_result()->num_rows > 0;
    }

    /**
     * Check whether a customer exists.
     */
    public function customerExists($customerId)
    {
        $sql = "SELECT id FROM customers WHERE id = ? LIMIT 1";

        $stmt = $this->db->prepare($sql);
        $stmt->bind_param("i", $customerId);
        $stmt->execute();

        return $stmt->get_result()->num_rows > 0;
    }
    // get order by orderId
    public function findWithRelationsOrderId($id)
    {
        $sql = "SELECT
                    o.*,
                    u.username AS user_username,
                    u.full_name AS user_full_name,
                    c.first_name AS customer_first_name,
                    c.last_name AS customer_last_name,
                    c.phone AS customer_phone,
                    c.email AS customer_email
                FROM `{$this->table}` o
                INNER JOIN `users` u ON u.id = o.user_id
                LEFT JOIN `customers` c ON c.id = o.customer_id
                WHERE o.orderId = ? AND o.deleted_at IS NULL
                LIMIT 1";

        $stmt = $this->db->prepare($sql);
        $stmt->bind_param("s", $id);
        $stmt->execute();

        $result = $stmt->get_result();

        return $this->fetchOne($result);
    }
    // get customer order
    public function findWithRelationsOrderCustomer($id)
    {
        $sql = "SELECT
                    o.*,
                    u.username AS user_username,
                    u.full_name AS user_full_name,
                    c.first_name AS customer_first_name,
                    c.last_name AS customer_last_name,
                    c.phone AS customer_phone,
                    c.email AS customer_email,
                    c.address AS customer_address
                FROM `{$this->table}` o
                INNER JOIN `users` u ON u.id = o.user_id
                LEFT JOIN `customers` c ON c.id = o.customer_id
                WHERE o.user_id = ? AND o.deleted_at IS NULL";

        $stmt = $this->db->prepare($sql);
        $stmt->bind_param("i", $id);
        $stmt->execute();

        $result = $stmt->get_result();

        return $this->fetchAll($result);
    } 

    // cancel order as customer
    public function CancelOrder($id){
         $data = ['status' => 'cancelled'];
        return $this->update($id, $data);
    }
}
