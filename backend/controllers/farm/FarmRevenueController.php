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
        if ($id <= 0 || !$this->revenueModel->find($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Revenue record not found'], 404);
        }
        if (!$this->revenueModel->delete($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Revenue record could not be deleted'], 500);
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
        ];
    }

    private function persistRevenue($payload, $newCustomer, $revenueId = null)
    {
        if ($newCustomer === null) {
            if ($revenueId === null) {
                return $this->revenueModel->create($payload);
            }
            if (!$this->revenueModel->update($revenueId, $payload)) {
                return false;
            }
            return $this->revenueModel->find($revenueId);
        }

        $connection = Database::getInstance()->getConnection();
        if (!$connection->begin_transaction()) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'The customer and revenue transaction could not be started.',
            ], 500);
        }

        $customer = $this->farmCustomerModel->create([
            'farm_id' => $payload['farm_id'],
            'full_name' => $newCustomer['full_name'],
            'phone' => $newCustomer['phone'],
            'email' => $newCustomer['email'],
        ]);
        if (!$customer) {
            $connection->rollback();
            $this->jsonResponse(['success' => false, 'message' => 'New customer could not be saved.'], 500);
        }

        $payload['farm_customer_id'] = (int) $customer['id'];
        if ($revenueId === null) {
            $revenue = $this->revenueModel->create($payload);
        } elseif ($this->revenueModel->update($revenueId, $payload)) {
            $revenue = $this->revenueModel->find($revenueId);
        } else {
            $revenue = false;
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
}
