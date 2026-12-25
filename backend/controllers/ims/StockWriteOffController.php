<?php

class StockWriteOffController extends BaseController
{
    private const DISPOSAL_METHODS = ['Destroyed', 'Composted', 'Animal feed', 'Other'];

    private $writeOffModel;
    private $stockModel;
    private $recallModel;
    private $userModel;

    public function __construct()
    {
        $this->writeOffModel = new StockWriteOff();
        $this->stockModel = new Stock();
        $this->recallModel = new HarvestRecall();
        $this->userModel = new User();
    }

    /**
     * GET /api/stock-write-offs
     */
    public function index()
    {
        $this->requireStockUser();
        $this->jsonResponse(['success' => true, 'data' => $this->writeOffModel->allWithDetails()]);
    }

    /**
     * POST /api/stocks/{id}/write-offs
     *
     * Removes disposed faulty stock. Revenue is untouched because the recall
     * has already accounted for it.
     */
    public function store($id)
    {
        $user = $this->requireStockUser();
        $stock = $this->stockModel->find((int) $id);
        if (!$stock) {
            $this->reject('Stock not found', 404);
        }
        if (empty($stock['harvest_recall_id'])) {
            $this->reject('Only faulty stock returned by a recall can be written off here.', 409);
        }

        $data = $this->getRequestData();
        $quantity = $data['quantity'] ?? null;
        $quantity = is_numeric($quantity) && is_finite((float) $quantity)
            ? round((float) $quantity, 3)
            : 0.0;
        if ($quantity <= 0) {
            $this->reject('Quantity to write off must be greater than zero.');
        }
        $method = trim((string) ($data['disposal_method'] ?? ''));
        if (!in_array($method, self::DISPOSAL_METHODS, true)) {
            $this->reject('Choose what happened to the faulty stock.');
        }
        $reason = trim((string) ($data['reason'] ?? ''));
        if ($reason === '') {
            $this->reject('A reason is required to write off stock.');
        }

        $connection = Database::getInstance()->getConnection();
        if (!$connection->begin_transaction()) {
            $this->reject('The write-off transaction could not be started.', 500);
        }

        // Lock the recall so it cannot be edited or written off twice at once.
        $recall = $this->recallModel->lock((int) $stock['harvest_recall_id']);
        if (!$recall) {
            $connection->rollback();
            $this->reject('The recall for this stock no longer exists.', 409);
        }
        $date = (string) ($data['write_off_date'] ?? '');
        $parsed = DateTime::createFromFormat('!Y-m-d', $date);
        // One day of allowance covers users ahead of the server's time zone.
        if (
            !$parsed || $parsed->format('Y-m-d') !== $date ||
            $parsed > new DateTime('tomorrow') ||
            $date < substr((string) $recall['delivery_date'], 0, 10)
        ) {
            $connection->rollback();
            $this->reject('Enter a write-off date between the delivery date and today.');
        }
        $recallId = (int) $recall['id'];
        $remaining = round(
            (float) $recall['recalled_quantity'] - $this->writeOffModel->writtenOffQuantity($recallId),
            3
        );
        if ($quantity > $remaining + 0.0005) {
            $connection->rollback();
            $this->reject("Only $remaining of this faulty batch is left to write off.");
        }

        $writeOff = $this->writeOffModel->create([
            'harvest_recall_id' => $recallId,
            'quantity' => $quantity,
            'write_off_date' => $date,
            'disposal_method' => $method,
            'reason' => $reason,
            'recorded_by' => (int) $user['id'],
            'recorded_by_name' => ($user['full_name'] ?? '') ?: ($user['username'] ?? null),
        ]);
        if (
            !$writeOff ||
            !$this->stockModel->update((int) $stock['id'], [
                'quantity' => max(0, round($remaining - $quantity, 3)),
            ]) ||
            !$connection->commit()
        ) {
            $connection->rollback();
            $this->reject('The write-off could not be saved.', 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Faulty stock written off successfully',
            'data' => $writeOff,
        ], 201);
    }

    private function requireStockUser()
    {
        $user = $this->userModel->findByUserId($this->getAuthenticatedUserId());
        if (!$user) {
            $this->reject('You must be logged in', 401);
        }
        if (!in_array($user['role'], ['admin', 'sales_manager'], true)) {
            $this->reject('Unauthorized access.', 403);
        }

        return $user;
    }

    private function reject($message, $status = 422)
    {
        $this->jsonResponse(['success' => false, 'message' => $message], $status);
    }
}
