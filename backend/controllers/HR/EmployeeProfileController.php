<?php

class EmployeeProfileController extends BaseController
{
    private const EMAIL_DOMAIN = 'kainafresh.rw';
    private const IMPORT_LIMIT = 500;

    private $employeeModel;
    private $departmentModel;

    private $allowedValues = [
        'gender' => ['male', 'female', 'other'],
        'employment_type' => ['full_time', 'part_time', 'contract', 'internship', 'casual'],
        'status' => ['active', 'inactive', 'on_leave', 'suspended', 'terminated'],
        'probation_status' => ['on_probation', 'confirmed', 'extended', 'failed'],
        'contract_status' => ['active', 'expiring_soon', 'expired', 'renewed'],
    ];

    private $dateFields = [
        'dob',
        'date_hired',
        'probation_end_date',
        'contract_end_date',
        'termination_date',
    ];

    public function __construct()
    {
        $this->employeeModel = new EmployeeProfile();
        $this->departmentModel = new Department();
    }

    /**
     * GET /api/employees
     * Optional query params: status, dept_id, employment_type, search
     */
    public function index()
    {
        $filters = [
            'status' => trim($_GET['status'] ?? ''),
            'dept_id' => trim($_GET['dept_id'] ?? ''),
            'employment_type' => trim($_GET['employment_type'] ?? ''),
            'search' => trim($_GET['search'] ?? ''),
        ];

        $employees = $this->employeeModel->allEmployees($filters);

        $this->jsonResponse([
            'success' => true,
            'data' => $employees
        ]);
    }

    /**
     * GET /api/employees/{id}
     */
    public function show($id)
    {
        $id = $this->validateId($id);

        $employee = $this->employeeModel->findEmployee($id);

        if (!$employee) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Employee not found'
            ], 404);
        }

        $this->jsonResponse([
            'success' => true,
            'data' => $employee
        ]);
    }

    /**
     * POST /api/employees
     */
    public function store()
    {
        $data = $this->normalize($this->getRequestData());

        if (empty($data['fullname'])) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Full name is required'
            ], 422);
        }

        if (empty($data['emp_number'])) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Employee number is required'
            ], 422);
        }

        $this->validate($data);

        if (!isset($data['status'])) {
            $data['status'] = 'active';
        }
        if (empty($data['email'])) {
            $data['email'] = $this->createEmail($data['fullname'], $data['emp_number']);
        }

        $employeeId = $this->employeeModel->createEmployee($data);

        if (!$employeeId) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Failed to create employee'
            ], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Employee created successfully',
            'data' => $this->employeeModel->findEmployee($employeeId)
        ], 201);
    }

    /**
     * POST /api/employees/import
     *
     * `employees` holds the rows of a spreadsheet, with the department by name.
     * `dry_run` checks them without saving. Rows with a problem and employees
     * who are already registered are skipped and reported. Departments that do
     * not exist yet are created and reported as `new_department`.
     */
    public function import()
    {
        $data = $this->getRequestData();
        $rows = $data['employees'] ?? null;
        if (!is_array($rows) || !$rows || count($rows) > self::IMPORT_LIMIT) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Import between 1 and ' . self::IMPORT_LIMIT . ' employees at a time.'
            ], 422);
        }

        $departments = [];
        foreach ($this->departmentModel->all() as $department) {
            $departments[$this->comparableName($department['name'])] = (int) $department['id'];
        }

        // A dry run does the same work and undoes it, so both give the same answer.
        $connection = Database::getInstance()->getConnection();
        $connection->begin_transaction();
        $results = [];
        $newIds = [];
        foreach ($rows as $row) {
            $row = is_array($row) ? $row : [];
            $results[] = ['row' => (int) ($row['row'] ?? 0)] + $this->importRow($row, $departments, $newIds);
        }
        empty($data['dry_run']) ? $connection->commit() : $connection->rollback();

        $this->jsonResponse(['success' => true, 'data' => $results]);
    }

    /**
     * Saves one row. `$newIds` maps the employees created so far to their rows.
     * A department created for the row is added to `$departments`.
     *
     * @return array status (new, exists or problem), message, and new_department if one was created
     */
    private function importRow($row, &$departments, &$newIds)
    {
        $problem = fn ($message) => ['status' => 'problem', 'message' => $message];
        $data = $this->normalize($row);
        unset($data['dept_id']);

        $existing = $this->employeeModel->findByIdentity($data['emp_number'] ?? null, $data['nid'] ?? null);
        if ($existing) {
            $sameName = $this->comparableName($existing['fullname']) === $this->comparableName($data['fullname'] ?? '');
            if (isset($newIds[$existing['id']])) {
                return $problem("Same National ID or employee number as row {$newIds[$existing['id']]}.");
            }
            if (!$sameName) {
                return $problem(
                    $existing['emp_number'] === ($data['emp_number'] ?? null)
                        ? "Employee number {$existing['emp_number']} belongs to {$existing['fullname']}. Leave it empty for a new employee."
                        : "This National ID belongs to {$existing['fullname']}."
                );
            }
            return ['status' => 'exists', 'message' => 'Already registered'];
        }

        foreach (['fullname' => 'name', 'nid' => 'National ID', 'phone' => 'phone number'] as $field => $label) {
            if (empty($data[$field])) {
                return $problem("The $label is missing.");
            }
        }
        // Empty cells use the column defaults.
        $data = array_filter($data, fn ($value) => $value !== null);
        $found = $this->findProblem($data);
        if ($found) {
            return $problem($found[0]);
        }

        while (empty($data['emp_number']) || $this->employeeModel->valueExists('emp_number', $data['emp_number'])) {
            $data['emp_number'] = 'KF-EMP-' . random_int(100000, 999999);
        }
        $data['status'] = $data['status'] ?? 'active';
        $data['email'] = $data['email'] ?? $this->createEmail($data['fullname'], $data['emp_number']);

        $department = trim(preg_replace('/\s+/u', ' ', (string) ($row['department'] ?? '')));
        $departmentKey = $this->comparableName($department);
        $isNewDepartment = $department !== '' && !isset($departments[$departmentKey]);
        $connection = Database::getInstance()->getConnection();
        $connection->query('SAVEPOINT import_row');
        try {
            if ($isNewDepartment) {
                $departments[$departmentKey] = (int) $this->departmentModel->createDepartment([
                    'name' => $department,
                    'dept_code' => $this->departmentModel->generateCode($department),
                ])['id'];
            }
            if ($department !== '') {
                $data['dept_id'] = $departments[$departmentKey];
            }
            $id = $this->employeeModel->createEmployee($data);
        } catch (mysqli_sql_exception $e) {
            error_log('[EmployeeImport] ' . $e->getMessage());
            $id = false;
        }
        if (!$id) {
            // Do not keep a department that was created for a failed row.
            $connection->query('ROLLBACK TO SAVEPOINT import_row');
            if ($isNewDepartment) {
                unset($departments[$departmentKey]);
            }
            return $problem('Could not be saved. Check that no text is too long.');
        }
        $newIds[$id] = (int) ($row['row'] ?? 0);

        return ['status' => 'new', 'message' => $data['email']]
            + ($isNewDepartment ? ['new_department' => $department] : []);
    }

    private function comparableName($name)
    {
        return mb_strtolower(preg_replace('/\s+/u', ' ', trim((string) $name)));
    }

    /**
     * PUT /api/employees/{id}
     * Only the fields sent in the request are updated.
     */
    public function update($id)
    {
        $id = $this->validateId($id);

        $employee = $this->employeeModel->findEmployee($id);
        if (!$employee) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Employee not found'
            ], 404);
        }

        $data = $this->normalize($this->getRequestData());

        if (empty($data)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'No data provided for update'
            ], 422);
        }

        if (array_key_exists('fullname', $data) && empty($data['fullname'])) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Full name cannot be empty'
            ], 422);
        }

        if (array_key_exists('emp_number', $data) && empty($data['emp_number'])) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Employee number cannot be empty'
            ], 422);
        }

        if (array_key_exists('status', $data) && empty($data['status'])) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Status cannot be empty'
            ], 422);
        }

        $this->validate($data, $id);

        if (array_key_exists('email', $data) && $data['email'] === null) {
            $data['email'] = $this->createEmail(
                $data['fullname'] ?? $employee['fullname'],
                $data['emp_number'] ?? $employee['emp_number'],
                $id
            );
        }

        if (!$this->employeeModel->updateEmployee($id, $data)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Failed to update employee'
            ], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Employee updated successfully',
            'data' => $this->employeeModel->findEmployee($id)
        ]);
    }

    /**
     * DELETE /api/employees/{id}
     */
    public function delete($id)
    {
        $id = $this->validateId($id);

        if (!$this->employeeModel->findEmployee($id)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Employee not found'
            ], 404);
        }

        if (!$this->employeeModel->deleteEmployee($id)) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Failed to delete employee'
            ], 500);
        }

        $this->jsonResponse([
            'success' => true,
            'message' => 'Employee deleted successfully'
        ]);
    }

    /**
     * Keep only known columns, trim strings and turn empty strings into null.
     */
    private function normalize($data)
    {
        $fields = [
            'fullname', 'emp_number', 'dob', 'gender', 'nid', 'phone', 'email',
            'address', 'dept_id', 'job_title', 'date_hired', 'employment_type',
            'salary_rwf',
            'emergency_person_name', 'emergency_relationship', 'emergency_phone_number', 'supervisor',
            'status', 'probation_end_date', 'probation_status', 'probation_notes',
            'appointment_letter_ref', 'contract_ref', 'contract_end_date', 'contract_status',
            'termination_date', 'termination_reason',
        ];

        $clean = [];

        foreach ($fields as $field) {
            if (!array_key_exists($field, $data)) {
                continue;
            }

            $value = is_string($data[$field]) ? trim($data[$field]) : $data[$field];

            $clean[$field] = ($value === '' || $value === null) ? null : $value;
        }

        // An empty status keeps the saved one, or the default for a new employee.
        if (!isset($clean['contract_status'])) {
            unset($clean['contract_status']);
        }
        if (isset($clean['nid'])) {
            $clean['nid'] = preg_replace('/\s+/', '', (string) $clean['nid']);
        }
        if (isset($clean['dept_id'])) {
            $clean['dept_id'] = (int) $clean['dept_id'];
        }
        if (isset($clean['salary_rwf']) && is_numeric($clean['salary_rwf'])) {
            $clean['salary_rwf'] = round((float) $clean['salary_rwf'], 2);
        }

        foreach (array_keys($this->allowedValues) as $field) {
            if (isset($clean[$field])) {
                $clean[$field] = strtolower($clean[$field]);
            }
        }

        return $clean;
    }

    /** Sends a 422/409 response when the data has a problem. */
    private function validate($data, $excludeId = null)
    {
        $problem = $this->findProblem($data, $excludeId);
        if ($problem) {
            $this->jsonResponse(['success' => false, 'message' => $problem[0]], $problem[1]);
        }
    }

    /**
     * Checks formats, allowed values, uniqueness and department.
     * Returns the first problem as [message, status], or null.
     */
    private function findProblem($data, $excludeId = null)
    {
        if (
            array_key_exists('salary_rwf', $data) &&
            (!is_numeric($data['salary_rwf']) ||
                !is_finite((float) $data['salary_rwf']) ||
                (float) $data['salary_rwf'] < 0)
        ) {
            return ['Salary must be a valid non-negative amount.', 422];
        }

        if (isset($data['email']) && !filter_var($data['email'], FILTER_VALIDATE_EMAIL)) {
            return ['Invalid email address', 422];
        }

        foreach ($this->dateFields as $field) {
            if (isset($data[$field]) && !$this->isValidDate($data[$field])) {
                return ["The {$field} field must be a valid date (YYYY-MM-DD)", 422];
            }
        }

        foreach ($this->allowedValues as $field => $allowed) {
            if (isset($data[$field]) && !in_array($data[$field], $allowed, true)) {
                return ["The {$field} field must be one of: " . implode(', ', $allowed), 422];
            }
        }

        if (isset($data['dept_id']) && !$this->departmentModel->findDepartment($data['dept_id'])) {
            return ['Department not found', 422];
        }

        if (isset($data['emp_number']) && $this->employeeModel->valueExists('emp_number', $data['emp_number'], $excludeId)) {
            return ['Employee number already exists', 409];
        }

        if (isset($data['nid']) && $this->employeeModel->valueExists('nid', $data['nid'], $excludeId)) {
            return ['National ID already exists', 409];
        }

        return null;
    }

    /** first.last@kainafresh.rw, with a number added when it is already used. */
    private function createEmail($fullname, $empNumber, $excludeId = null)
    {
        // Turns accented letters into plain ones, e.g. "é" into "e".
        $plain = preg_replace(
            '/&([a-z]{1,2})(?:acute|breve|caron|cedil|circ|grave|lig|macr|ogon|ring|slash|strok|tilde|uml);/i',
            '$1',
            htmlentities($fullname, ENT_QUOTES | ENT_HTML5, 'UTF-8')
        );
        $names = array_values(array_filter(array_map(
            fn ($name) => preg_replace('/[^a-z0-9-]/', '', strtolower($name)),
            preg_split('/\s+/', html_entity_decode($plain, ENT_QUOTES | ENT_HTML5, 'UTF-8'))
        )));
        if (!$names) {
            $names = [preg_replace('/[^a-z0-9-]/', '', strtolower($empNumber)) ?: 'employee'];
        }
        $base = count($names) > 1 ? $names[0] . '.' . end($names) : $names[0];

        $email = "$base@" . self::EMAIL_DOMAIN;
        for ($number = 2; $this->employeeModel->valueExists('email', $email, $excludeId); $number++) {
            $email = "$base$number@" . self::EMAIL_DOMAIN;
        }

        return $email;
    }

    private function isValidDate($value)
    {
        $date = DateTime::createFromFormat('Y-m-d', $value);

        return $date && $date->format('Y-m-d') === $value;
    }

    private function validateId($id)
    {
        $id = (int) $id;

        if ($id <= 0) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Invalid employee ID'
            ], 422);
        }

        return $id;
    }
}
