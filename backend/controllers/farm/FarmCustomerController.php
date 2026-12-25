<?php

class FarmCustomerController extends FarmFinanceController
{
    use SaleDetailsValidation;

    private $customerModel;

    public function __construct()
    {
        parent::__construct();
        $this->customerModel = new FarmCustomer();
    }

    public function index()
    {
        $this->jsonResponse(['success' => true, 'data' => $this->customerModel->all()]);
    }

    public function show($id)
    {
        $id = (int) $id;
        $customer = $id > 0 ? $this->customerModel->find($id) : null;
        if (!$customer) {
            $this->jsonResponse(['success' => false, 'message' => 'Farm customer not found'], 404);
        }

        $this->jsonResponse(['success' => true, 'data' => $customer]);
    }

    public function store()
    {
        $payload = $this->validatedPayload($this->getRequestData(), true);
        $customer = $this->customerModel->create($payload);
        if (!$customer) {
            $this->jsonResponse(['success' => false, 'message' => 'Farm customer could not be created'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Farm customer created successfully',
            'data' => $customer,
        ], 201);
    }

    public function update($id)
    {
        $id = (int) $id;
        $existing = $id > 0 ? $this->customerModel->find($id) : null;
        if (!$existing) {
            $this->jsonResponse(['success' => false, 'message' => 'Farm customer not found'], 404);
        }

        $data = $this->getRequestData();
        $fields = array_intersect_key($data, array_flip([
            'farm_id', 'full_name', 'phone', 'email', 'address', 'tin_number',
            'buyer_market', 'buyer_type',
        ]));
        if (!$fields) {
            $this->jsonResponse(['success' => false, 'message' => 'No customer fields provided'], 422);
        }
        if (
            isset($fields['farm_id']) &&
            (int) $fields['farm_id'] !== (int) $existing['farm_id'] &&
            $this->customerModel->hasRevenues($id)
        ) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'A farm customer with revenue history cannot be moved to another farm.',
            ], 409);
        }

        $payload = $this->validatedPayload(array_merge($existing, $fields));
        if (!$this->customerModel->update($id, $payload)) {
            $this->jsonResponse(['success' => false, 'message' => 'Farm customer could not be updated'], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Farm customer updated successfully',
            'data' => $this->customerModel->find($id),
        ]);
    }

    public function delete($id)
    {
        $id = (int) $id;
        if ($id <= 0 || !$this->customerModel->find($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Farm customer not found'], 404);
        }
        if ($this->customerModel->hasRevenues($id)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Farm customers with revenue history cannot be deleted.',
            ], 409);
        }
        if (!$this->customerModel->delete($id)) {
            $this->jsonResponse(['success' => false, 'message' => 'Farm customer could not be deleted'], 500);
        }

        $this->jsonResponse(['success' => true, 'message' => 'Farm customer deleted successfully']);
    }

    private function validatedPayload($data, $requiresCategory = false)
    {
        $farmId = $this->requireFarm($data['farm_id'] ?? 0);
        $fullName = trim((string) ($data['full_name'] ?? ''));
        $phone = trim((string) ($data['phone'] ?? ''));
        $email = trim((string) ($data['email'] ?? ''));
        if ($fullName === '' || $phone === '') {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Customer name and phone number are required.',
            ], 422);
        }
        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $this->jsonResponse(['success' => false, 'message' => 'Enter a valid customer email address.'], 422);
        }
        $tinNumber = trim((string) ($data['tin_number'] ?? ''));
        if (strlen($tinNumber) > 40) {
            $this->jsonResponse(['success' => false, 'message' => 'TIN number cannot exceed 40 characters.'], 422);
        }

        return [
            'farm_id' => $farmId,
            'full_name' => $fullName,
            'phone' => $phone,
            'email' => $email === '' ? null : $email,
            'address' => $this->optionalText($data['address'] ?? null),
            'tin_number' => $tinNumber === '' ? null : $tinNumber,
        ] + $this->validatedBuyerCategory($data, $requiresCategory);
    }
}
