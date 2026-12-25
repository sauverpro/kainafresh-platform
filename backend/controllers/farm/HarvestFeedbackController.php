<?php

class HarvestFeedbackController extends FarmFinanceController
{
    private $feedbackModel;
    private $recallModel;
    private $harvestModel;
    private $revenueModel;
    private $stockModel;
    private $writeOffModel;

    public function __construct()
    {
        parent::__construct();
        $this->feedbackModel = new HarvestFeedback();
        $this->recallModel = new HarvestRecall();
        $this->harvestModel = new Harvest();
        $this->revenueModel = new FarmRevenue();
        $this->stockModel = new Stock();
        $this->writeOffModel = new StockWriteOff();
    }

    /**
     * GET /api/harvest-feedback
     */
    public function index()
    {
        $this->jsonResponse(['success' => true, 'data' => $this->feedbackModel->allWithDetails()]);
    }

    /**
     * GET /api/harvest-feedback/{id}
     */
    public function show($id)
    {
        $feedback = $this->feedbackModel->findWithDetails((int) $id);
        if (!$feedback) {
            $this->jsonResponse(['success' => false, 'message' => 'Harvest feedback not found'], 404);
        }

        $this->jsonResponse(['success' => true, 'data' => $feedback]);
    }

    /**
     * POST /api/harvest-feedback
     */
    public function store()
    {
        $data = $this->getRequestData();
        [$payload, $harvest] = $this->validatedPayload($data);
        $recall = $this->validatedRecall($data['recall'] ?? null, $payload, $harvest);
        $feedback = $this->persist($payload, $recall);

        $this->jsonResponse([
            'success' => true,
            'message' => $recall
                ? 'Harvest recall recorded successfully'
                : 'Harvest feedback recorded successfully',
            'data' => $feedback,
        ], 201);
    }

    /**
     * PUT /api/harvest-feedback/{id}
     *
     * Omitting `recall` keeps the existing recall; sending null removes it.
     */
    public function update($id)
    {
        $id = (int) $id;
        $existing = $this->feedbackModel->find($id);
        if (!$existing) {
            $this->jsonResponse(['success' => false, 'message' => 'Harvest feedback not found'], 404);
        }

        $data = $this->getRequestData();
        [$payload, $harvest] = $this->validatedPayload(array_merge($existing, $data));
        $recallData = array_key_exists('recall', $data)
            ? $data['recall']
            : $this->recallModel->findByFeedback($id);
        $recall = $this->validatedRecall($recallData, $payload, $harvest);
        $feedback = $this->persist($payload, $recall, $id);

        $this->jsonResponse([
            'success' => true,
            'message' => 'Harvest feedback updated successfully',
            'data' => $feedback,
        ]);
    }

    /**
     * DELETE /api/harvest-feedback/{id}
     */
    public function delete($id)
    {
        $id = (int) $id;
        $feedback = $this->feedbackModel->find($id);
        if (!$feedback) {
            $this->jsonResponse(['success' => false, 'message' => 'Harvest feedback not found'], 404);
        }

        $connection = $this->beginTransaction();
        $recall = $this->lockRecallOf($id);
        if ($recall && $this->writeOffModel->writtenOffQuantity((int) $recall['id']) > 0) {
            $this->rollbackAndReject(
                $connection,
                'This recall has written-off stock, so its feedback cannot be deleted.',
                409
            );
        }
        // Undoing a replacement puts the replacing goods back into good stock.
        if (
            ($recall && !$this->stockModel->adjustHarvestStock(
                (int) $feedback['harvest_id'],
                (float) $recall['replaced_quantity']
            )) ||
            !$this->feedbackModel->delete($id) ||
            !$connection->commit()
        ) {
            $this->rollbackAndReject($connection, 'Harvest feedback could not be deleted', 500);
        }

        $this->jsonResponse(['success' => true, 'message' => 'Harvest feedback deleted successfully']);
    }

    private function validatedPayload($data)
    {
        $harvestId = (int) ($data['harvest_id'] ?? 0);
        $harvest = $harvestId > 0 ? $this->harvestModel->find($harvestId) : null;
        if (!$harvest) {
            $this->reject('Select a harvest record.');
        }

        $revenueId = null;
        if (!empty($data['farm_revenue_id'])) {
            $revenueId = (int) $data['farm_revenue_id'];
            $revenue = $revenueId > 0 ? $this->revenueModel->find($revenueId) : null;
            if (
                !$revenue ||
                (int) $revenue['harvest_id'] !== $harvestId ||
                (empty($revenue['farm_customer_id']) && empty($revenue['customer_id']))
            ) {
                $this->reject('Select a customer who bought from this harvest.');
            }
        }

        $date = $data['feedback_date'] ?? '';
        if (!$this->isValidDate($date)) {
            $this->reject('Enter a valid feedback date.');
        }
        $text = $this->optionalText($data['feedback'] ?? null);
        if ($text === null) {
            $this->reject('Feedback is required.');
        }

        return [[
            'harvest_id' => $harvestId,
            'farm_revenue_id' => $revenueId,
            'feedback_date' => $date,
            'feedback' => $text,
        ], $harvest];
    }

    private function validatedRecall($data, $payload, $harvest)
    {
        if ($data === null) {
            return null;
        }
        if (!is_array($data)) {
            $this->reject('Invalid recall details.');
        }
        if ($payload['farm_revenue_id'] === null) {
            $this->reject('Select the customer who recalled the harvest.');
        }

        $recall = [];
        foreach ([
            'variety' => 'Variety',
            'reason' => 'Reason for recall',
            'action_taken' => 'Action taken',
        ] as $field => $label) {
            $recall[$field] = $this->optionalText($data[$field] ?? null);
            if ($recall[$field] === null) {
                $this->reject($label . ' is required for a recall.');
            }
        }
        if (strlen($recall['variety']) > 255) {
            $this->reject('Variety cannot exceed 255 characters.');
        }

        $recall['delivery_date'] = $data['delivery_date'] ?? '';
        if (!$this->isValidDate($recall['delivery_date'])) {
            $this->reject('Enter a valid delivery date for the recall.');
        }
        if ($recall['delivery_date'] < substr((string) $harvest['harvest_date'], 0, 10)) {
            $this->reject('Delivery date cannot be before the harvest date.');
        }
        $recall['delivery_time'] = trim((string) ($data['delivery_time'] ?? ''));
        if (!preg_match('/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/', $recall['delivery_time'])) {
            $this->reject('Enter a valid delivery time for the recall.');
        }
        $quantity = $data['recalled_quantity'] ?? null;
        if (!$this->isPositiveAmount($quantity) || round((float) $quantity, 3) <= 0) {
            $this->reject('Recalled quantity must be greater than zero.');
        }
        $recall['recalled_quantity'] = round((float) $quantity, 3);

        // Required so every recall says how the customer was compensated.
        $replaced = $data['replaced_quantity'] ?? null;
        if (
            !$this->isNonNegativeAmount($replaced) ||
            round((float) $replaced, 3) > $recall['recalled_quantity']
        ) {
            $this->reject(
                'Choose how the recall was settled. The replaced quantity must be between zero and the recalled quantity.'
            );
        }
        $recall['replaced_quantity'] = round((float) $replaced, 3);

        return $recall;
    }

    private function persist($payload, $recall, $id = null)
    {
        $connection = $this->beginTransaction();
        $previousHarvestId = $id === null
            ? null
            : (int) $this->feedbackModel->find($id)['harvest_id'];

        if ($recall) {
            // Lock the sale so concurrent recalls cannot exceed what was sold.
            $revenueId = $payload['farm_revenue_id'];
            $lock = $connection->prepare(
                'SELECT `quantity_sold` FROM `farm_revenues` WHERE `id` = ? FOR UPDATE'
            );
            $lock->bind_param('i', $revenueId);
            $lock->execute();
            $sale = $lock->get_result()->fetch_assoc();
            $remaining = (float) ($sale['quantity_sold'] ?? 0)
                - $this->recallModel->refundedQuantity($revenueId, (int) $id);
            if ($recall['recalled_quantity'] > $remaining + 0.0005) {
                $this->rollbackAndReject(
                    $connection,
                    'Recalled quantity exceeds what this customer still holds from this sale ('
                    . round(max(0, $remaining), 3) . ').'
                );
            }
        }

        $existingRecall = $this->lockRecallOf($id);
        $writtenOff = $existingRecall
            ? $this->writeOffModel->writtenOffQuantity((int) $existingRecall['id'])
            : 0.0;
        if ($writtenOff > 0 && !$recall) {
            $this->rollbackAndReject(
                $connection,
                'This recall has written-off stock, so it cannot be removed.',
                409
            );
        }
        if ($recall && $recall['recalled_quantity'] < $writtenOff - 0.0005) {
            $this->rollbackAndReject(
                $connection,
                "Recalled quantity cannot be less than the $writtenOff already written off."
            );
        }

        $feedback = $id === null
            ? $this->feedbackModel->create($payload)
            : $this->feedbackModel->update($id, $payload);
        $saved = (bool) $feedback;
        if ($saved) {
            $feedbackId = (int) $feedback['id'];
            if ($existingRecall) {
                // Undo the old replacement first, then take the new one below.
                $saved = $this->stockModel->adjustHarvestStock(
                    $previousHarvestId,
                    (float) $existingRecall['replaced_quantity']
                );
            }
            if ($recall) {
                $savedRecall = $existingRecall
                    ? $this->recallModel->update((int) $existingRecall['id'], $recall)
                    : $this->recallModel->create(['harvest_feedback_id' => $feedbackId] + $recall);
                $saved = $saved && $savedRecall;
            } elseif ($existingRecall) {
                // Its faulty stock is removed with it by the database.
                $saved = $saved && $this->recallModel->delete((int) $existingRecall['id']);
            }
        }
        if ($saved && $recall) {
            $harvestId = $payload['harvest_id'];
            if (!$this->stockModel->saveRecalledStock($harvestId, $savedRecall, $writtenOff)) {
                $this->rollbackAndReject(
                    $connection,
                    'This harvest has no inventory stock to return the quantity to. '
                    . 'Open the harvest, save it again, then record the recall.'
                );
            }
            if (!$this->stockModel->adjustHarvestStock($harvestId, -$recall['replaced_quantity'])) {
                $available = round($this->stockModel->harvestStockQuantity($harvestId), 3);
                $this->rollbackAndReject(
                    $connection,
                    "Not enough good stock from this harvest to replace that quantity ($available left)."
                );
            }
        }
        if (!$saved || !$connection->commit()) {
            $this->rollbackAndReject($connection, 'Harvest feedback could not be saved', 500);
        }

        return $this->feedbackModel->findWithDetails($feedbackId);
    }

    private function lockRecallOf($feedbackId)
    {
        $recall = $feedbackId === null ? null : $this->recallModel->findByFeedback($feedbackId);

        return $recall ? $this->recallModel->lock((int) $recall['id']) : null;
    }

    private function beginTransaction()
    {
        $connection = Database::getInstance()->getConnection();
        if (!$connection->begin_transaction()) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'The feedback transaction could not be started.',
            ], 500);
        }

        return $connection;
    }

    private function rollbackAndReject($connection, $message, $status = 422)
    {
        $connection->rollback();
        $this->jsonResponse(['success' => false, 'message' => $message], $status);
    }

    private function reject($message)
    {
        $this->jsonResponse(['success' => false, 'message' => $message], 422);
    }
}
