<?php

/**
 * Compost piles in progress and their logs. A pile goes into stock through the
 * stock receipt, which records its harvest.
 */
class CompostBatchController extends FarmFinanceController
{
    private $compostModel;
    private $logModel;
    private $batchModel;

    public function __construct()
    {
        parent::__construct();
        $this->compostModel = new CompostBatch();
        $this->logModel = new CompostLog();
        $this->batchModel = new InputBatch();
    }

    /**
     * GET /api/compost-batches
     */
    public function index()
    {
        $this->jsonResponse(['success' => true, 'data' => $this->compostModel->withDetails()]);
    }

    /**
     * POST /api/compost-batches
     */
    public function store()
    {
        $data = $this->getRequestData();
        $farmId = $this->requireFarm($data['farm_id'] ?? 0);
        $this->transaction(function () use ($data, $farmId) {
            $pile = CompostDetails::pile($data);
            $feedstocks = CompostDetails::feedstocks($data['feedstocks'] ?? null);
            $batch = $this->batchModel->register(
                CompostDetails::INPUT_TYPE,
                $data['batch_code'] ?? null,
                $this->getAuthenticatedUserId()
            );
            $compost = $this->compostModel->create(
                ['input_batch_id' => (int) $batch['id'], 'farm_id' => $farmId] + $pile
            );
            $this->compostModel->replaceFeedstocks((int) $compost['id'], $feedstocks);

            return (int) $compost['id'];
        }, 'Compost batch started successfully', 201);
    }

    /**
     * PUT /api/compost-batches/{id}
     */
    public function update($id)
    {
        $data = $this->getRequestData();
        $this->transaction(function () use ($id, $data) {
            $compost = $this->openBatch($id);
            $pile = CompostDetails::pile($data);
            $feedstocks = CompostDetails::feedstocks($data['feedstocks'] ?? null);
            $firstLog = $this->compostModel->firstLogDate((int) $compost['id']);
            if ($firstLog && $pile['start_date'] > $firstLog) {
                throw new InvalidArgumentException("Start date cannot be after the first log ($firstLog).");
            }
            $this->batchModel->register(
                CompostDetails::INPUT_TYPE,
                $data['batch_code'] ?? null,
                null,
                (int) $compost['input_batch_id']
            );
            $this->compostModel->update((int) $compost['id'], $pile);
            $this->compostModel->replaceFeedstocks((int) $compost['id'], $feedstocks);

            return (int) $compost['id'];
        }, 'Compost batch updated successfully');
    }

    /**
     * DELETE /api/compost-batches/{id}
     */
    public function delete($id)
    {
        $this->transaction(function () use ($id) {
            $compost = $this->openBatch($id);
            $this->compostModel->delete((int) $compost['id']);
            $this->batchModel->delete((int) $compost['input_batch_id']);

            return null;
        }, 'Compost batch deleted successfully');
    }

    /**
     * POST /api/compost-batches/{id}/logs
     */
    public function addLog($id)
    {
        $data = $this->getRequestData();
        $this->transaction(function () use ($id, $data) {
            $compost = $this->openBatch($id);
            $this->logModel->create(
                ['compost_batch_id' => (int) $compost['id']]
                + CompostDetails::log($data, $compost['start_date'])
            );

            return (int) $compost['id'];
        }, 'Compost log saved successfully', 201);
    }

    /**
     * DELETE /api/compost-logs/{id}
     */
    public function deleteLog($id)
    {
        $this->transaction(function () use ($id) {
            $log = $this->logModel->find((int) $id);
            if (!$log) {
                throw new InvalidArgumentException('Compost log not found.');
            }
            $compost = $this->openBatch($log['compost_batch_id']);
            $this->logModel->delete((int) $log['id']);

            return (int) $compost['id'];
        }, 'Compost log deleted successfully');
    }

    /** Locks a pile that has not been harvested yet. */
    private function openBatch($id)
    {
        $compost = $this->compostModel->lock((int) $id);
        if (!$compost) {
            throw new InvalidArgumentException('Compost batch not found.');
        }
        if ($compost['harvested_at'] !== null) {
            throw new InvalidArgumentException('This compost batch is already harvested and cannot be changed.');
        }

        return $compost;
    }

    /** Runs $work, which returns the compost batch to send back, or null. */
    private function transaction($work, $message, $status = 200)
    {
        $connection = Database::getInstance()->getConnection();
        $connection->begin_transaction();
        try {
            $id = $work();
            $connection->commit();
        } catch (InvalidArgumentException $error) {
            $connection->rollback();
            $this->jsonResponse(['success' => false, 'message' => $error->getMessage()], 422);
        } catch (Throwable $error) {
            $connection->rollback();
            throw $error;
        }

        $this->jsonResponse([
            'success' => true,
            'message' => $message,
            'data' => $id === null ? null : $this->compostModel->withDetails($id)[0],
        ], $status);
    }
}
