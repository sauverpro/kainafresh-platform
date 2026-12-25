<?php

class HarvestController extends BaseController
{
    use SaleDetailsValidation;

    private $harvestModel;
    private $cropPlanModel;
    private $cropZoneModel;
    private $employeeModel;
    private $farmCustomerModel;
    private $farmRevenueModel;
    private $productModel;
    private $stockModel;

    public function __construct()
    {
        $this->harvestModel = new Harvest();
        $this->cropPlanModel = new CropPlan();
        $this->cropZoneModel = new CropZone();
        $this->employeeModel = new EmployeeProfile();
        $this->farmCustomerModel = new FarmCustomer();
        $this->farmRevenueModel = new FarmRevenue();
        $this->productModel = new Product();
        $this->stockModel = new Stock();
    }

    /**
     * GET /api/harvests
     */
    public function index()
    {
        $this->jsonResponse(['success' => true, 'data' => $this->harvestModel->all()]);
    }

    /**
     * GET /api/harvests/{id}
     */
    public function show($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid harvest ID'], 422);
        }

        $harvest = $this->harvestModel->find($id);
        if (!$harvest) {
            $this->jsonResponse(['success' => false, 'message' => 'Harvest not found'], 404);
        }

        $this->jsonResponse(['success' => true, 'data' => $harvest]);
    }

    /**
     * POST /api/harvests
     */
    public function store()
    {
        if (isset($_POST['payload'])) {
            $data = json_decode((string) $_POST['payload'], true);
            if (!is_array($data)) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Invalid harvest payload.',
                ], 422);
            }
        } else {
            $data = $this->getRequestData();
        }
        $validation = $this->validateRequired($data, ['crop_plan_id', 'harvest_date']);
        if ($validation) {
            $this->jsonResponse(['success' => false, 'message' => $validation], 422);
        }

        $cropPlanId = (int) $data['crop_plan_id'];
        $cropPlan = $cropPlanId > 0 ? $this->cropPlanModel->find($cropPlanId) : null;
        if (!$cropPlan) {
            $this->jsonResponse(['success' => false, 'message' => 'Crop plan not found'], 422);
        }
        if (!empty($data['harvested_by'])) {
            $employeeId = (int) $data['harvested_by'];
            if ($employeeId <= 0 || !$this->employeeModel->find($employeeId)) {
                $this->jsonResponse(['success' => false, 'message' => 'Employee not found'], 422);
            }
            $data['harvested_by'] = $employeeId;
        }

        $payload = array_intersect_key($data, array_flip([
            'crop_plan_id', 'harvest_date', 'harvest_quantity', 'yield_unit',
            'harvested_yield', 'harvest_unit', 'weather_conditions', 'quality',
            'harvested_by', 'notes', 'status', 'harvest_quality', 'harvest_reason'
        ]));
        $payload['crop_plan_id'] = $cropPlanId;
        $payload['harvest_reason'] = $this->validatedHarvestReason($payload, $cropPlan);
        $this->validateHarvestAmounts($payload);
        $sales = $this->validatedSales($data['sales'] ?? [], $payload);
        $inventoryPricing = $this->validatedInventoryPricing(
            $data['inventory_product'] ?? null
        );
        if (
            ($this->yieldQuantity($payload) ?? 0) > 0 &&
            $inventoryPricing === null
        ) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Retail and wholesale prices are required for harvested inventory.',
            ], 422);
        }
        $hasHarvestImage = isset($_FILES['harvest_image'])
            && (int) ($_FILES['harvest_image']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE;
        if (
            $hasHarvestImage &&
            (($this->yieldQuantity($payload) ?? 0) <= 0)
        ) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'A positive harvested yield is required to add an inventory image.',
            ], 422);
        }
        $zone = $this->cropZoneModel->find((int) $cropPlan['crop_zone_id']);
        if (!$zone) {
            $this->jsonResponse(['success' => false, 'message' => 'Crop zone not found'], 422);
        }

        $connection = Database::getInstance()->getConnection();
        if (!$connection->begin_transaction()) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'The harvest transaction could not be started.',
            ], 500);
        }

        $this->ensurePlanNotHarvested($connection, $cropPlanId);

        $uploadedImage = null;
        $previousProductImage = null;
        if ($hasHarvestImage) {
            $uploadHelper = new UploadHelper();
            try {
                $uploadedImage = $uploadHelper->upload(
                    $_FILES['harvest_image'],
                    'products',
                    ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
                );
            } catch (Exception $e) {
                $connection->rollback();
                $this->jsonResponse([
                    'success' => false,
                    'message' => $e->getMessage(),
                ], 422);
            }
        }

        $harvest = $this->harvestModel->create($payload);
        if (!$harvest) {
            $this->failTransaction(
                $connection,
                'Failed to create harvest.',
                500,
                $uploadedImage['path'] ?? null
            );
        }

        foreach ($sales as $sale) {
            $customer = $this->saveCustomer((int) $zone['farm_id'], $sale);
            if (!$customer) {
                $this->failTransaction(
                    $connection,
                    'Purchaser details could not be saved.',
                    500,
                    $uploadedImage['path'] ?? null
                );
            }

            $revenue = $this->farmRevenueModel->create([
                'farm_id' => (int) $zone['farm_id'],
                'harvest_id' => (int) $harvest['id'],
                'farm_customer_id' => (int) $customer['id'],
                'revenue_date' => $payload['harvest_date'],
                'sale_description' => trim($cropPlan['crop_name']) . ' harvest sale',
                'quantity_sold' => $sale['quantity_sold'],
                'unit_price' => $sale['unit_price'],
                'total_amount' => round($sale['quantity_sold'] * $sale['unit_price'], 2),
                'payment_method' => $sale['payment_method'],
                'invoice_number' => null,
            ] + $sale['delivery']);
            if (!$revenue) {
                $this->failTransaction(
                    $connection,
                    'Harvest revenue could not be recorded.',
                    500,
                    $uploadedImage['path'] ?? null
                );
            }
        }

        $yieldQuantity = $this->yieldQuantity($payload);
        if ($yieldQuantity !== null && $yieldQuantity > 0) {
            $soldQuantity = array_sum(array_column($sales, 'quantity_sold'));
            $product = $this->resolveInventoryProduct(
                $cropPlan,
                $payload['harvest_unit'] ?? $payload['yield_unit'] ?? null,
                $connection,
                $inventoryPricing
            );
            if (!$product) {
                $this->failTransaction(
                    $connection,
                    'Inventory could not be prepared: the crop may already have a product with a different unit, or the harvest unit is invalid.',
                    422,
                    $uploadedImage['path'] ?? null
                );
            }
            $previousProductImage = $product['product_image'] ?? null;
            if (
                $uploadedImage &&
                !$this->productModel->update((int) $product['id'], [
                    'product_image' => $uploadedImage['path'],
                ])
            ) {
                $this->failTransaction(
                    $connection,
                    'The inventory product image could not be saved.',
                    500,
                    $uploadedImage['path']
                );
            }
            $stock = $this->stockModel->create([
                'productid' => (int) $product['id'],
                'variety' => $cropPlan['crop_variety'] ?? null,
                'grade' => $payload['quality'] ?? null,
                'quantity' => round($yieldQuantity - $soldQuantity, 3),
                'farm_plot' => $zone['zone_name'] ?? null,
                'harvest_date' => $payload['harvest_date'],
                'pack_date' => null,
                'harvest_id' => (int) $harvest['id'],
                'harvest_quantity_added' => round($yieldQuantity - $soldQuantity, 3),
            ]);
            if (!$stock) {
                $this->failTransaction(
                    $connection,
                    'Harvest stock could not be added to inventory.',
                    500,
                    $uploadedImage['path'] ?? null
                );
            }
        }

        if (!$connection->commit()) {
            $connection->rollback();
            if ($uploadedImage && !(new UploadHelper())->deleteFile($uploadedImage['path'])) {
                error_log('[Harvest] Failed to remove an image after transaction rollback.');
            }
            $this->jsonResponse(['success' => false, 'message' => 'Harvest transaction could not be completed.'], 500);
        }
        if (
            $uploadedImage &&
            is_string($previousProductImage) &&
            strpos($previousProductImage, '/uploads/') === 0 &&
            $previousProductImage !== $uploadedImage['path'] &&
            !(new UploadHelper())->deleteFile($previousProductImage)
        ) {
            error_log('[Harvest] Failed to remove the replaced inventory product image.');
        }
        $harvest = $this->harvestModel->find((int) $harvest['id']);
        $this->jsonResponse([
            'success' => true,
            'message' => 'Harvest recorded with purchaser revenue and remaining stock.',
            'data' => $harvest
        ], 201);
    }

    /**
     * PUT /api/harvests/{id}
     */
    public function update($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid harvest ID'], 422);
        }
        $existing = $this->harvestModel->find($id);
        if (!$existing) {
            $this->jsonResponse(['success' => false, 'message' => 'Harvest not found'], 404);
        }

        $data = $this->getRequestData();
        $payload = array_intersect_key($data, array_flip([
            'crop_plan_id', 'harvest_date', 'harvest_quantity', 'yield_unit',
            'harvested_yield', 'harvest_unit', 'weather_conditions', 'quality',
            'harvested_by', 'notes', 'status', 'harvest_quality', 'harvest_reason'
        ]));
        if (array_key_exists('crop_plan_id', $payload)) {
            $cropPlanId = (int) $payload['crop_plan_id'];
            if ($cropPlanId <= 0 || !$this->cropPlanModel->find($cropPlanId)) {
                $this->jsonResponse(['success' => false, 'message' => 'Crop plan not found'], 422);
            }
            $payload['crop_plan_id'] = $cropPlanId;
        }
        if (!empty($payload['harvested_by'])) {
            $employeeId = (int) $payload['harvested_by'];
            if ($employeeId <= 0 || !$this->employeeModel->find($employeeId)) {
                $this->jsonResponse(['success' => false, 'message' => 'Employee not found'], 422);
            }
            $payload['harvested_by'] = $employeeId;
        }
        if (empty($payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'No data provided for update'], 422);
        }
        $this->validateHarvestAmounts($payload);

        if (array_key_exists('sales', $data)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Purchaser sales can only be recorded when creating a harvest.',
            ], 422);
        }

        $merged = array_merge($existing, $payload);
        if (array_intersect_key($payload, array_flip(['crop_plan_id', 'harvest_date', 'harvest_reason']))) {
            $payload['harvest_reason'] = $this->validatedHarvestReason(
                $merged,
                $this->cropPlanModel->find((int) $merged['crop_plan_id'])
            );
            $merged['harvest_reason'] = $payload['harvest_reason'];
        }
        $connection = Database::getInstance()->getConnection();
        if (!$connection->begin_transaction()) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'The harvest transaction could not be started.',
            ], 500);
        }

        $lock = $connection->prepare('SELECT `id` FROM `havests` WHERE `id` = ? FOR UPDATE');
        $lock->bind_param('i', $id);
        $lock->execute();
        if (!$lock->get_result()->fetch_assoc()) {
            $this->failTransaction($connection, 'Harvest not found.', 404);
        }

        if ((int) $merged['crop_plan_id'] !== (int) $existing['crop_plan_id']) {
            $this->ensurePlanNotHarvested($connection, (int) $merged['crop_plan_id']);
        }

        $soldQuantity = $this->soldQuantity($connection, $id);
        $newYield = $this->yieldQuantity($merged);
        if ($newYield === null && $soldQuantity > 0) {
            $this->failTransaction(
                $connection,
                'A harvest with recorded sales must keep a valid yield quantity.',
                422
            );
        }
        if ($newYield !== null && $soldQuantity > $newYield + 0.0005) {
            $this->failTransaction(
                $connection,
                'Harvest quantity cannot be reduced below the quantity already sold.',
                422
            );
        }
        if (
            $soldQuantity > 0 &&
            array_key_exists('crop_plan_id', $payload) &&
            (int) $payload['crop_plan_id'] !== (int) $existing['crop_plan_id']
        ) {
            $this->failTransaction(
                $connection,
                'A harvest with recorded sales cannot be moved to a different crop plan.',
                409
            );
        }

        $stockQuery = $connection->prepare(
            'SELECT * FROM `stocks` WHERE `harvest_id` = ? LIMIT 1 FOR UPDATE'
        );
        $stockQuery->bind_param('i', $id);
        $stockQuery->execute();
        $stock = $stockQuery->get_result()->fetch_assoc();

        if (
            $stock &&
            array_key_exists('crop_plan_id', $payload) &&
            (int) $payload['crop_plan_id'] !== (int) $existing['crop_plan_id']
        ) {
            $this->failTransaction(
                $connection,
                'A harvest linked to inventory cannot be moved to a different crop plan.',
                409
            );
        }

        if (!$this->harvestModel->update($id, $payload)) {
            $this->failTransaction($connection, 'Failed to update harvest.', 500);
        }

        $plan = $this->cropPlanModel->find((int) $merged['crop_plan_id']);
        $zone = $plan
            ? $this->cropZoneModel->find((int) $plan['crop_zone_id'])
            : null;
        if (!$plan || !$zone) {
            $this->failTransaction($connection, 'Crop plan or zone not found.', 422);
        }

        if ($newYield !== null && $newYield > 0) {
            $product = $this->resolveInventoryProduct(
                $plan,
                $merged['harvest_unit'] ?? $merged['yield_unit'] ?? null,
                $connection
            );
            if (!$product) {
                $this->failTransaction(
                    $connection,
                    'Inventory could not be prepared: the crop may already have a product with a different unit, or the harvest unit is invalid.',
                    422
                );
            }

            $newStockQuantity = round($newYield - $soldQuantity, 3);
            if ($stock) {
                $oldAddedQuantity = (float) ($stock['harvest_quantity_added'] ?? $stock['quantity']);
                $updatedStockQuantity = (float) $stock['quantity']
                    + $newStockQuantity
                    - $oldAddedQuantity;
                if ($updatedStockQuantity < -0.0005) {
                    $this->failTransaction(
                        $connection,
                        'The harvest stock has already been depleted and cannot be reduced by this amount.',
                        409
                    );
                }
                if (!$this->stockModel->update((int) $stock['id'], [
                    'productid' => (int) $product['id'],
                    'variety' => $plan['crop_variety'] ?? null,
                    'grade' => $merged['quality'] ?? null,
                    'quantity' => max(0, round($updatedStockQuantity, 3)),
                    'farm_plot' => $zone['zone_name'] ?? null,
                    'harvest_date' => $merged['harvest_date'],
                    'harvest_quantity_added' => $newStockQuantity,
                ])) {
                    $this->failTransaction($connection, 'Harvest stock could not be updated.', 500);
                }
            } else {
                $stock = $this->stockModel->create([
                    'productid' => (int) $product['id'],
                    'variety' => $plan['crop_variety'] ?? null,
                    'grade' => $merged['quality'] ?? null,
                    'quantity' => $newStockQuantity,
                    'farm_plot' => $zone['zone_name'] ?? null,
                    'harvest_date' => $merged['harvest_date'],
                    'pack_date' => null,
                    'harvest_id' => $id,
                    'harvest_quantity_added' => $newStockQuantity,
                ]);
                if (!$stock) {
                    $this->failTransaction($connection, 'Harvest stock could not be added to inventory.', 500);
                }
            }
        } elseif ($stock) {
            $oldAddedQuantity = (float) ($stock['harvest_quantity_added'] ?? $stock['quantity']);
            $updatedStockQuantity = (float) $stock['quantity'] - $oldAddedQuantity;
            if ($updatedStockQuantity < -0.0005) {
                $this->failTransaction(
                    $connection,
                    'The harvest stock has already been depleted and cannot be removed.',
                    409
                );
            }
            if (!$this->stockModel->update((int) $stock['id'], [
                'quantity' => max(0, round($updatedStockQuantity, 3)),
                'harvest_quantity_added' => 0,
            ])) {
                $this->failTransaction($connection, 'Harvest stock could not be updated.', 500);
            }
        }

        if (!$connection->commit()) {
            $connection->rollback();
            $this->jsonResponse(['success' => false, 'message' => 'Harvest transaction could not be completed.'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Harvest updated successfully',
            'data' => $this->harvestModel->find($id)
        ]);
    }

    /**
     * DELETE /api/harvests/{id}
     */
    public function delete($id)
    {
        $id = (int) $id;
        if ($id <= 0) {
            $this->jsonResponse(['success' => false, 'message' => 'Invalid harvest ID'], 422);
        }
        if (!$this->harvestModel->find($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Harvest not found'], 404);
        }

        $connection = Database::getInstance()->getConnection();
        if (!$connection->begin_transaction()) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'The harvest transaction could not be started.',
            ], 500);
        }

        $lock = $connection->prepare('SELECT `id` FROM `havests` WHERE `id` = ? FOR UPDATE');
        $lock->bind_param('i', $id);
        $lock->execute();
        if (!$lock->get_result()->fetch_assoc()) {
            $this->failTransaction($connection, 'Harvest not found.', 404);
        }

        if ($this->soldQuantity($connection, $id) > 0) {
            $this->failTransaction(
                $connection,
                'A harvest with recorded sales cannot be deleted.',
                409
            );
        }
        if ((new HarvestFeedback())->existsForHarvest($id)) {
            $this->failTransaction(
                $connection,
                'A harvest with recorded feedback cannot be deleted.',
                409
            );
        }

        $stockQuery = $connection->prepare(
            'SELECT `id` FROM `stocks` WHERE `harvest_id` = ? LIMIT 1 FOR UPDATE'
        );
        $stockQuery->bind_param('i', $id);
        $stockQuery->execute();
        $stock = $stockQuery->get_result()->fetch_assoc();
        if ($stock && !$this->stockModel->delete((int) $stock['id'])) {
            $this->failTransaction($connection, 'Harvest stock could not be removed.', 500);
        }
        if (!$this->harvestModel->delete($id)) {
            $this->failTransaction($connection, 'Failed to delete harvest.', 500);
        }
        if (!$connection->commit()) {
            $connection->rollback();
            $this->jsonResponse(['success' => false, 'message' => 'Harvest deletion could not be completed.'], 500);
        }

        $this->jsonResponse(['success' => true, 'message' => 'Harvest deleted successfully']);
    }

    /**
     * A reason is mandatory whenever the harvest date differs from the crop
     * plan's projected harvest date.
     */
    private function validatedHarvestReason($harvest, $cropPlan)
    {
        $harvestDate = (string) ($harvest['harvest_date'] ?? '');
        $date = DateTime::createFromFormat('!Y-m-d', $harvestDate);
        if (!$date || $date->format('Y-m-d') !== $harvestDate) {
            $this->jsonResponse(['success' => false, 'message' => 'Enter a valid harvest date.'], 422);
        }

        $reason = trim((string) ($harvest['harvest_reason'] ?? ''));
        $projectedDate = substr((string) ($cropPlan['harvest_date'] ?? ''), 0, 10);
        if ($projectedDate !== '' && $harvestDate !== $projectedDate && $reason === '') {
            $timing = $harvestDate < $projectedDate ? 'before' : 'after';
            $this->jsonResponse([
                'success' => false,
                'message' => "Add a reason for harvesting $timing the projected harvest date ($projectedDate).",
            ], 422);
        }

        return $reason === '' ? null : $reason;
    }

    /**
     * Rejects a harvest when the crop already has the harvested status, either
     * on the plan or on one of its harvests. Partial harvests do not count.
     * Locks the plan so two harvests cannot be saved at the same moment.
     */
    private function ensurePlanNotHarvested($connection, $cropPlanId)
    {
        $lock = $connection->prepare('SELECT `status` FROM `crop_plans` WHERE `id` = ? FOR UPDATE');
        $lock->bind_param('i', $cropPlanId);
        $lock->execute();
        $plan = $lock->get_result()->fetch_assoc();
        $statuses = [$plan['status'] ?? 'planned'];

        $query = $connection->prepare(
            'SELECT `status` FROM `havests` WHERE `crop_plan_id` = ? FOR UPDATE'
        );
        $query->bind_param('i', $cropPlanId);
        $query->execute();
        $result = $query->get_result();
        while ($row = $result->fetch_assoc()) {
            // A harvest saved without a status is shown and treated as harvested.
            $statuses[] = trim((string) $row['status']) === '' ? 'harvested' : $row['status'];
        }

        foreach ($statuses as $status) {
            if (in_array(strtolower(trim((string) $status)), ['harvested', 'completed'], true)) {
                $this->failTransaction(
                    $connection,
                    'This crop has already been harvested and cannot be harvested again.',
                    409
                );
            }
        }
    }

    private function validatedSales($sales, $harvest)
    {
        if (!is_array($sales)) {
            $this->jsonResponse(['success' => false, 'message' => 'Purchaser sales must be a list.'], 422);
        }

        $paymentMethods = ['Cash', 'Bank Transfer', 'Mobile Money', 'Card', 'Credit', 'Other'];
        $validated = [];
        $totalQuantity = 0.0;
        foreach ($sales as $sale) {
            if (!is_array($sale)) {
                $this->jsonResponse(['success' => false, 'message' => 'Invalid purchaser sale details.'], 422);
            }
            $name = trim((string) ($sale['full_name'] ?? ''));
            $phone = trim((string) ($sale['phone'] ?? ''));
            $address = trim((string) ($sale['address'] ?? ''));
            $tinNumber = trim((string) ($sale['tin_number'] ?? ''));
            $email = trim((string) ($sale['email'] ?? ''));
            if ($email !== '' && (strlen($email) > 255 || !filter_var($email, FILTER_VALIDATE_EMAIL))) {
                $this->jsonResponse(['success' => false, 'message' => 'Enter a valid purchaser email address.'], 422);
            }
            $quantity = $sale['quantity_sold'] ?? null;
            $unitPrice = $sale['unit_price'] ?? null;
            $paymentMethod = trim((string) ($sale['payment_method'] ?? ''));
            if ($name === '' || $phone === '' || $address === '') {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Each purchaser needs a name, phone number, and address.',
                ], 422);
            }
            if (strlen($name) > 255 || strlen($phone) > 30 || strlen($tinNumber) > 40) {
                $this->jsonResponse(['success' => false, 'message' => 'Purchaser details exceed the allowed length.'], 422);
            }
            if (!$this->isPositiveAmount($quantity) || !$this->isPositiveAmount($unitPrice)) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Purchased quantity and unit price must be greater than zero.',
                ], 422);
            }
            if (!in_array($paymentMethod, $paymentMethods, true)) {
                $this->jsonResponse(['success' => false, 'message' => 'Choose a valid purchaser payment method.'], 422);
            }

            $buyerCategory = $this->validatedBuyerCategory($sale, true);
            $delivery = $this->validatedDelivery($sale, true, $harvest['harvest_date'] ?? null);

            $quantity = round((float) $quantity, 3);
            $totalQuantity += $quantity;
            $validated[] = [
                'full_name' => $name,
                'phone' => $phone,
                'email' => $email === '' ? null : $email,
                'address' => $address,
                'tin_number' => $tinNumber === '' ? null : $tinNumber,
                'quantity_sold' => $quantity,
                'unit_price' => round((float) $unitPrice, 2),
                'payment_method' => $paymentMethod,
                'buyer_market' => $buyerCategory['buyer_market'],
                'buyer_type' => $buyerCategory['buyer_type'],
                'delivery' => $delivery,
            ];
        }

        if ($validated) {
            $yieldQuantity = $this->yieldQuantity($harvest);
            if ($yieldQuantity === null || $yieldQuantity <= 0) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Enter a positive harvested yield or harvest quantity before recording sales.',
                ], 422);
            }
            if ($totalQuantity > $yieldQuantity + 0.0005) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Total purchaser quantity cannot exceed the harvested yield.',
                ], 422);
            }
        }

        return $validated;
    }

    private function yieldQuantity($harvest)
    {
        $quantity = $harvest['harvested_yield'] ?? null;
        if ($quantity === null || $quantity === '') {
            $quantity = $harvest['harvest_quantity'] ?? null;
        }
        return is_numeric($quantity) && is_finite((float) $quantity)
            ? max(0, (float) $quantity)
            : null;
    }

    private function validateHarvestAmounts($payload)
    {
        foreach (['harvest_quantity', 'harvested_yield'] as $field) {
            if (
                array_key_exists($field, $payload) &&
                $payload[$field] !== null &&
                $payload[$field] !== '' &&
                (!is_numeric($payload[$field]) ||
                    !is_finite((float) $payload[$field]) ||
                    (float) $payload[$field] < 0)
            ) {
                $this->jsonResponse([
                    'success' => false,
                    'message' => 'Harvest quantities must be valid non-negative numbers.',
                ], 422);
            }
        }
    }

    private function isPositiveAmount($value)
    {
        return is_numeric($value) && is_finite((float) $value) && (float) $value > 0;
    }

    private function saveCustomer($farmId, $sale)
    {
        $customer = $this->farmCustomerModel->findByPhone($farmId, $sale['phone']);
        $customerData = [
            'full_name' => $sale['full_name'],
            'phone' => $sale['phone'],
            'address' => $sale['address'],
            'tin_number' => $sale['tin_number'],
            'buyer_market' => $sale['buyer_market'],
            'buyer_type' => $sale['buyer_type'],
        ];
        // Leaving the email empty must not erase one saved earlier.
        if ($sale['email'] !== null) {
            $customerData['email'] = $sale['email'];
        }

        if ($customer) {
            return $this->farmCustomerModel->update((int) $customer['id'], $customerData);
        }

        return $this->farmCustomerModel->create(array_merge(
            ['farm_id' => $farmId],
            $customerData
        ));
    }

    private function resolveInventoryProduct(
        $cropPlan,
        $harvestUnit,
        $connection,
        $pricing = null
    ) {
        $unitId = $this->findOrCreateInventoryUnit($harvestUnit, $connection);
        if (!$unitId) {
            return null;
        }

        $product = $this->productModel->findByName(trim((string) $cropPlan['crop_name']));
        if ($product) {
            if ((int) $product['unit_id'] !== $unitId) {
                return null;
            }
            if ($pricing !== null) {
                $product = $this->productModel->update((int) $product['id'], $pricing);
            }
            return $product;
        }

        return $this->productModel->create(array_merge([
            'name' => trim((string) $cropPlan['crop_name']),
            'description' => 'Harvested produce recorded from a farm crop plan.',
            'unit_id' => $unitId,
            'shelf_life' => 0,
            'price' => 0.0,
            'status' => 'inactive',
            'wholesale_price' => 0.0,
            'wholesale_min_qty' => 1,
            'retail_min_qty' => 1,
        ], $pricing ?? []));
    }

    private function validatedInventoryPricing($pricing)
    {
        if ($pricing === null) {
            return null;
        }
        if (!is_array($pricing)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Inventory product prices must be provided as an object.',
            ], 422);
        }

        $retailPrice = $pricing['price'] ?? null;
        $wholesalePrice = $pricing['wholesale_price'] ?? null;
        if (
            !$this->isNonNegativeAmount($retailPrice) ||
            !$this->isNonNegativeAmount($wholesalePrice)
        ) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Retail and wholesale prices must be valid non-negative amounts.',
            ], 422);
        }

        return [
            'price' => round((float) $retailPrice, 2),
            'wholesale_price' => round((float) $wholesalePrice, 2),
        ];
    }

    private function isNonNegativeAmount($value)
    {
        return is_numeric($value) && is_finite((float) $value) && (float) $value >= 0;
    }

    private function findOrCreateInventoryUnit($unitName, $connection)
    {
        $unitName = trim((string) $unitName);
        if ($unitName === '') {
            return null;
        }

        $normalized = strtolower($unitName);
        $aliases = [
            'kilogram' => ['kg', 'kilogram', 'kilograms'],
            'ton' => ['t', 'ton', 'tons', 'tonne', 'tonnes'],
            'bag' => ['bag', 'bags'],
            'piece' => ['pc', 'pcs', 'piece', 'pieces'],
        ];
        $canonical = rtrim($normalized, 's');
        if ($canonical === 'kilogram') {
            $canonical = 'kilogram';
        }
        foreach ($aliases as $key => $values) {
            if (in_array($normalized, $values, true)) {
                $canonical = $key;
                break;
            }
        }
        $unitAliases = $aliases[$canonical] ?? [$normalized];
        $unitAliases[] = $canonical;
        $placeholders = implode(',', array_fill(0, count($unitAliases), '?'));
        $sql = "SELECT `id` FROM `units`
                WHERE LOWER(`code`) IN ($placeholders)
                   OR LOWER(`name`) IN ($placeholders)
                   OR LOWER(`symbol`) IN ($placeholders)
                ORDER BY `id` ASC LIMIT 1";
        $statement = $connection->prepare($sql);
        $values = array_merge($unitAliases, $unitAliases, $unitAliases);
        $types = str_repeat('s', count($values));
        $statement->bind_param($types, ...$values);
        $statement->execute();
        $unit = $statement->get_result()->fetch_assoc();
        if ($unit) {
            return (int) $unit['id'];
        }

        $code = substr(preg_replace('/[^a-z0-9]+/', '-', $canonical), 0, 20);
        $name = ucfirst($canonical);
        $symbol = substr($unitName, 0, 20);
        $insert = $connection->prepare(
            'INSERT INTO `units` (`code`, `name`, `symbol`) VALUES (?, ?, ?)'
        );
        $insert->bind_param('sss', $code, $name, $symbol);
        if (!$insert->execute()) {
            return null;
        }

        return (int) $connection->insert_id;
    }

    private function soldQuantity($connection, $harvestId)
    {
        $statement = $connection->prepare(
            'SELECT COALESCE(SUM(`quantity_sold`), 0) AS `quantity`
             FROM `farm_revenues` WHERE `harvest_id` = ?'
        );
        $statement->bind_param('i', $harvestId);
        $statement->execute();
        $row = $statement->get_result()->fetch_assoc();

        return (float) ($row['quantity'] ?? 0);
    }

    private function failTransaction($connection, $message, $status, $uploadedImagePath = null)
    {
        $connection->rollback();
        if ($uploadedImagePath !== null && !(new UploadHelper())->deleteFile($uploadedImagePath)) {
            error_log('[Harvest] Failed to remove an uploaded image after transaction rollback.');
        }
        $this->jsonResponse(['success' => false, 'message' => $message], $status);
    }
}
