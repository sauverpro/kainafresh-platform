<?php

class FarmRevenueController extends FarmFinanceController
{
    private $revenueModel;
    private $harvestModel;
    private $cropPlanModel;
    private $cropZoneModel;
    private $customerModel;
    private $farmCustomerModel;

    private $paymentMethods = ['Cash', 'Bank Transfer', 'Mobile Money', 'Card', 'Credit', 'Other'];

    public function __construct()
    {
        parent::__construct();
        $this->revenueModel = new FarmRevenue();
        $this->harvestModel = new Harvest();
        $this->cropPlanModel = new CropPlan();
        $this->cropZoneModel = new CropZone();
        $this->customerModel = new Customer();
        $this->farmCustomerModel = new FarmCustomer();
    }

    public function index()
    {
        $this->jsonResponse(['success' => true, 'data' => $this->revenueModel->all()]);
    }

    public function show($id)
    {
        $id = (int) $id;
        $revenue = $id > 0 ? $this->revenueModel->find($id) : null;
        if (!$revenue) {
            $this->jsonResponse(['success' => false, 'message' => 'Revenue record not found'], 404);
        }

        $this->jsonResponse(['success' => true, 'data' => $revenue]);
    }

    public function store()
    {
        $data = $this->getRequestData();
        $newCustomer = $this->validatedNewCustomer($data['new_customer'] ?? null);
        if ($newCustomer) {
            if (!empty($data['customer_id']) || !empty($data['farm_customer_id'])) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Choose an existing customer or enter a new one, not both.',
                ], 422);
            }
            $data['customer_id'] = null;
            $data['farm_customer_id'] = null;
        }

        $payload = $this->validatedPayload($data);
        $revenue = $this->persistRevenue($payload, $newCustomer);
        if (!$revenue) {
            $this->jsonResponse(['success' => false, 'message' => 'Revenue could not be recorded'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Revenue recorded successfully',
            'data' => $revenue,
        ], 201);
    }

    public function update($id)
    {
        $id = (int) $id;
        $existing = $id > 0 ? $this->revenueModel->find($id) : null;
        if (!$existing) {
            $this->jsonResponse(['success' => false, 'message' => 'Revenue record not found'], 404);
        }

        $data = $this->getRequestData();
        $payload = array_intersect_key($data, array_flip([
            'farm_id', 'harvest_id', 'customer_id', 'farm_customer_id',
            'revenue_date', 'sale_description', 'quantity_sold', 'unit_price',
            'payment_method', 'invoice_number',
        ]));
        if (!$payload) {
            $this->jsonResponse(['success' => false, 'message' => 'No revenue fields provided'], 422);
        }
        $existingHarvestId = !empty($existing['harvest_id'])
            ? (string) $existing['harvest_id']
            : null;
        $requestedHarvestId = $payload['harvest_id'] ?? $existingHarvestId;
        $requestedHarvestId = !empty($requestedHarvestId)
            ? (string) $requestedHarvestId
            : null;
        if (
            $existingHarvestId !== $requestedHarvestId &&
            ($existingHarvestId !== null || $requestedHarvestId !== null)
        ) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'A revenue record linked to a harvest cannot be moved to another harvest.',
            ], 409);
        }

        $mergedData = array_merge($existing, $payload);
        $newCustomer = $this->validatedNewCustomer($data['new_customer'] ?? null);
        if ($newCustomer) {
            if (!empty($data['customer_id']) || !empty($data['farm_customer_id'])) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Choose an existing customer or enter a new one, not both.',
                ], 422);
            }
            $mergedData['customer_id'] = null;
            $mergedData['farm_customer_id'] = null;
        }

        $payload = $this->validatedPayload($mergedData);
        $revenue = $this->persistRevenue($payload, $newCustomer, $id);
        if (!$revenue) {
            $this->jsonResponse(['success' => false, 'message' => 'Revenue could not be updated'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Revenue updated successfully',
            'data' => $revenue,
        ]);
    }

    public function delete($id)
    {
        $id = (int) $id;
        $revenue = $id > 0 ? $this->revenueModel->find($id) : null;
        if (!$revenue) {
            $this->jsonResponse(['success' => false, 'message' => 'Revenue record not found'], 404);
        }
        $connection = Database::getInstance()->getConnection();
        $hasHarvestTransaction = !empty($revenue['harvest_id']);
        if ($hasHarvestTransaction) {
            if (!$connection->begin_transaction()) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'The revenue transaction could not be started.',
                ], 500);
            }
            $harvestId = (int) $revenue['harvest_id'];
            $harvestLock = $connection->prepare(
                'SELECT `id` FROM `havests` WHERE `id` = ? FOR UPDATE'
            );
            $harvestLock->bind_param('i', $harvestId);
            $harvestLock->execute();
            if (!$harvestLock->get_result()->fetch_assoc()) {
                $connection->rollback();
                $this->jsonResponse(['success' => false, 'message' => 'Linked harvest not found.'], 409);
            }
            if (!$this->adjustHarvestStock($connection, $harvestId, -(float) $revenue['quantity_sold'])) {
                $connection->rollback();
                $this->jsonResponse(['success' => false, 'message' => 'Harvest inventory could not be restored.'], 500);
            }
        }
        if (!$this->revenueModel->delete($id)) {
            if ($hasHarvestTransaction) {
                $connection->rollback();
            }
            $this->jsonResponse(['success' => false, 'message' => 'Revenue record could not be deleted'], 500);
        }
        if ($hasHarvestTransaction && !$connection->commit()) {
            $connection->rollback();
            $this->jsonResponse(['success' => false, 'message' => 'Revenue deletion could not be completed.'], 500);
        }

        $this->jsonResponse(['success' => true, 'message' => 'Revenue record deleted successfully']);
    }

    private function validatedPayload($data)
    {
        $farmId = $this->requireFarm($data['farm_id'] ?? 0);
        $date = $data['revenue_date'] ?? '';
        $description = trim((string) ($data['sale_description'] ?? ''));
        $paymentMethod = trim((string) ($data['payment_method'] ?? ''));
        $quantity = $data['quantity_sold'] ?? null;
        $unitPrice = $data['unit_price'] ?? null;

        if (!$this->isValidDate($date)) {
            $this->jsonResponse(['success' => false, 'message' => 'Enter a valid sale date.'], 422);
        }
        if ($description === '') {
            $this->jsonResponse(['success' => false, 'message' => 'Sale description is required.'], 422);
        }
        if (!$this->isPositiveAmount($quantity) || !$this->isPositiveAmount($unitPrice)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Quantity sold and unit price must be greater than zero.',
            ], 422);
        }
        if (!in_array($paymentMethod, $this->paymentMethods, true)) {
            $this->jsonResponse(['success' => false, 'message' => 'Choose a valid payment method.'], 422);
        }

        $harvestId = null;
        if (!empty($data['harvest_id'])) {
            $harvestId = (int) $data['harvest_id'];
            $harvest = $harvestId > 0 ? $this->harvestModel->find($harvestId) : null;
            $plan = $harvest ? $this->cropPlanModel->find((int) $harvest['crop_plan_id']) : null;
            $zone = $plan ? $this->cropZoneModel->find((int) $plan['crop_zone_id']) : null;
            if (!$zone || (int) $zone['farm_id'] !== $farmId) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Select a harvest record from the selected farm.',
                ], 422);
            }
        }

        $customerId = null;
        $farmCustomerId = null;
        if (!empty($data['customer_id'])) {
            $customerId = (int) $data['customer_id'];
            if ($customerId <= 0 || !$this->customerModel->find($customerId)) {
                $this->jsonResponse(['success' => false, 'message' => 'Customer not found.'], 422);
            }
        }
        if (!empty($data['farm_customer_id'])) {
            $farmCustomerId = (int) $data['farm_customer_id'];
            $farmCustomer = $farmCustomerId > 0
                ? $this->farmCustomerModel->find($farmCustomerId)
                : null;
            if (!$farmCustomer || (int) $farmCustomer['farm_id'] !== $farmId) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Select a farm customer belonging to the selected farm.',
                ], 422);
            }
        }
        if ($customerId !== null && $farmCustomerId !== null) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'A revenue record can link to only one customer.',
            ], 422);
        }

        $quantity = round((float) $quantity, 3);
        $unitPrice = round((float) $unitPrice, 2);

        return [
            'farm_id' => $farmId,
            'harvest_id' => $harvestId,
            'customer_id' => $customerId,
            'farm_customer_id' => $farmCustomerId,
            'revenue_date' => $date,
            'sale_description' => $description,
            'quantity_sold' => $quantity,
            'unit_price' => $unitPrice,
            'total_amount' => round($quantity * $unitPrice, 2),
            'payment_method' => $paymentMethod,
            'invoice_number' => $this->optionalText($data['invoice_number'] ?? null),
        ];
    }

    private function validatedNewCustomer($data)
    {
        if ($data === null) {
            return null;
        }
        if (!is_array($data)) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid new customer details.'], 422);
        }

        $fullName = trim((string) ($data['full_name'] ?? ''));
        $phone = trim((string) ($data['phone'] ?? ''));
        $email = trim((string) ($data['email'] ?? ''));
        if ($fullName === '' || $phone === '') {
            $this->jsonResponse([
                'success' => false,
                'message' => 'A new customer name and phone number are required.',
            ], 422);
        }
        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $this->jsonResponse(['success' => false, 'message' => 'Enter a valid customer email address.'], 422);
        }

        return [
            'full_name' => $fullName,
            'phone' => $phone,
            'email' => $email === '' ? null : $email,
            'address' => $this->optionalText($data['address'] ?? null),
            'tin_number' => $this->optionalText($data['tin_number'] ?? null),
        ];
    }

    private function persistRevenue($payload, $newCustomer, $revenueId = null)
    {
        $connection = Database::getInstance()->getConnection();
        $requiresTransaction = $newCustomer !== null || !empty($payload['harvest_id']);
        if (!$requiresTransaction) {
            if ($revenueId === null) {
                return $this->revenueModel->create($payload);
            }
            if (!$this->revenueModel->update($revenueId, $payload)) {
                return false;
            }
            return $this->revenueModel->find($revenueId);
        }

        if (!$connection->begin_transaction()) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'The customer and revenue transaction could not be started.',
            ], 500);
        }

        if (!empty($payload['harvest_id'])) {
            $capacityError = $this->lockAndValidateHarvestSale(
                $connection,
                $payload,
                $revenueId
            );
            if ($capacityError !== null) {
                $connection->rollback();
                $this->jsonResponse(['success' => false, 'message' => $capacityError], 422);
            }
        }

        if ($newCustomer !== null) {
            $customer = $this->farmCustomerModel->create([
                'farm_id' => $payload['farm_id'],
                'full_name' => $newCustomer['full_name'],
                'phone' => $newCustomer['phone'],
                'email' => $newCustomer['email'],
                'address' => $newCustomer['address'],
                'tin_number' => $newCustomer['tin_number'],
            ]);
            if (!$customer) {
                $connection->rollback();
                $this->jsonResponse(['success' => false, 'message' => 'New customer could not be saved.'], 500);
            }
            $payload['farm_customer_id'] = (int) $customer['id'];
        }

        $existing = $revenueId === null ? null : $this->revenueModel->find($revenueId);
        if ($revenueId === null) {
            $revenue = $this->revenueModel->create($payload);
        } elseif ($this->revenueModel->update($revenueId, $payload)) {
            $revenue = $this->revenueModel->find($revenueId);
        } else {
            $revenue = false;
        }

        if (
            $revenue &&
            !empty($payload['harvest_id']) &&
            !$this->adjustHarvestStock(
                $connection,
                (int) $payload['harvest_id'],
                (float) $payload['quantity_sold'] -
                    (float) ($existing['quantity_sold'] ?? 0)
            )
        ) {
            $connection->rollback();
            $this->jsonResponse([
                'success' => false,
                'message' => 'The remaining harvest inventory is insufficient for this sale.',
            ], 422);
        }

        if (!$revenue || !$connection->commit()) {
            $connection->rollback();
            $this->jsonResponse([
                'success' => false,
                'message' => 'Revenue could not be saved with the new customer.',
            ], 500);
        }

        return $revenue;
    }

    private function lockAndValidateHarvestSale($connection, $payload, $revenueId)
    {
        $harvestId = (int) $payload['harvest_id'];
        $statement = $connection->prepare(
            'SELECT `harvested_yield`, `harvest_quantity`
             FROM `havests` WHERE `id` = ? FOR UPDATE'
        );
        $statement->bind_param('i', $harvestId);
        $statement->execute();
        $harvest = $statement->get_result()->fetch_assoc();
        if (!$harvest) {
            return 'Linked harvest not found.';
        }

        $yield = $harvest['harvested_yield'];
        if ($yield === null || $yield === '') {
            $yield = $harvest['harvest_quantity'];
        }
        if (!is_numeric($yield) || (float) $yield <= 0) {
            return 'The linked harvest has no positive yield available for sale.';
        }

        $salesSql = 'SELECT COALESCE(SUM(`quantity_sold`), 0) AS `quantity`
                     FROM `farm_revenues` WHERE `harvest_id` = ?';
        if ($revenueId !== null) {
            $salesSql .= ' AND `id` != ?';
        }
        $salesStatement = $connection->prepare($salesSql);
        $harvestId = (int) $payload['harvest_id'];
        if ($revenueId !== null) {
            $salesStatement->bind_param('ii', $harvestId, $revenueId);
        } else {
            $salesStatement->bind_param('i', $harvestId);
        }
        $salesStatement->execute();
        $sales = $salesStatement->get_result()->fetch_assoc();
        if (
            (float) ($sales['quantity'] ?? 0) +
            (float) $payload['quantity_sold'] >
            (float) $yield + 0.0005
        ) {
            return 'The sale quantity exceeds the unsold quantity from this harvest.';
        }

        return null;
    }

    private function adjustHarvestStock($connection, $harvestId, $quantityDelta)
    {
        $statement = $connection->prepare(
            'SELECT `id`, `quantity` FROM `stocks`
             WHERE `harvest_id` = ? LIMIT 1 FOR UPDATE'
        );
        $statement->bind_param('i', $harvestId);
        $statement->execute();
        $stock = $statement->get_result()->fetch_assoc();
        if (!$stock) {
            return true;
        }

        $newQuantity = (float) $stock['quantity'] - $quantityDelta;
        if ($newQuantity < -0.0005) {
            return false;
        }
        $newQuantity = max(0, round($newQuantity, 3));
        $update = $connection->prepare(
            'UPDATE `stocks` SET `quantity` = ? WHERE `id` = ?'
        );
        $stockId = (int) $stock['id'];
        $update->bind_param('di', $newQuantity, $stockId);

        return $update->execute();
    }
}
