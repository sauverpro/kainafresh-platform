<?php

class FarmRevenueController extends FarmFinanceController
{
    private $revenueModel;
    private $harvestModel;
    private $cropPlanModel;
    private $cropZoneModel;
    private $customerModel;

    private $paymentMethods = ['Cash', 'Bank Transfer', 'Mobile Money', 'Card', 'Credit', 'Other'];

    public function __construct()
    {
        parent::__construct();
        $this->revenueModel = new FarmRevenue();
        $this->harvestModel = new Harvest();
        $this->cropPlanModel = new CropPlan();
        $this->cropZoneModel = new CropZone();
        $this->customerModel = new Customer();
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
        $payload = $this->validatedPayload($this->getRequestData());
        $revenue = $this->revenueModel->create($payload);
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
            'farm_id', 'harvest_id', 'customer_id', 'revenue_date', 'sale_description',
            'quantity_sold', 'unit_price', 'payment_method', 'invoice_number',
        ]));
        if (!$payload) {
            $this->jsonResponse(['success' => false, 'message' => 'No revenue fields provided'], 422);
        }

        $payload = $this->validatedPayload(array_merge($existing, $payload));
        if (!$this->revenueModel->update($id, $payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'Revenue could not be updated'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Revenue updated successfully',
            'data' => $this->revenueModel->find($id),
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
        if (!empty($data['customer_id'])) {
            $customerId = (int) $data['customer_id'];
            if ($customerId <= 0 || !$this->customerModel->find($customerId)) {
                $this->jsonResponse(['success' => false, 'message' => 'Customer not found.'], 422);
            }
        }

        $quantity = round((float) $quantity, 3);
        $unitPrice = round((float) $unitPrice, 2);

        return [
            'farm_id' => $farmId,
            'harvest_id' => $harvestId,
            'customer_id' => $customerId,
            'revenue_date' => $date,
            'sale_description' => $description,
            'quantity_sold' => $quantity,
            'unit_price' => $unitPrice,
            'total_amount' => round($quantity * $unitPrice, 2),
            'payment_method' => $paymentMethod,
            'invoice_number' => $this->optionalText($data['invoice_number'] ?? null),
        ];
    }
}
