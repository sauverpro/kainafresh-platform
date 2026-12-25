<?php

class PerformanceController extends BaseController{

protected $userModel;
protected $performanceModel;
protected $employeeModel;
public function __construct()
    {
        $this->performanceModel = new PerformanceReview();
        $this->userModel = new User();
        $this->employeeModel = new EmployeeProfile();
    }

    public function index()
    {
        // check if user is authorized to view leave requests
        $user = $this->getAuthenticatedUserId();
        if (!$user) {
            $this->jsonResponse(['error' => 'Unauthorized'], 401);
        }
        // check if he is admin, sales_manager or hr_manager
        $userData = $this->userModel->findByUserId($user);
        if ($userData['role'] !== 'admin' && $userData['role'] !== 'sales_manager' && $userData['role'] !== 'hr_manager') {
            $this->jsonResponse(['error' => 'Unauthorized'], 403);
        }

        $performance = $this->performanceModel->findAll();
        // get associated employee
         foreach ($performance as &$performances) {
        $employee = $this->employeeModel->findById($performances['employee_id']);

        $performances['employee_name'] = $employee['fullname'] ?? 'Unknown Employee';
       
    }
    unset($performances); 

        $this->jsonResponse(['message' => 'Perfomance records retrieved successfully', 'data' => $performance], 200);
    } 

    // create performance
    public function store(){
        // check if user is authorized to create payroll record
        $user = $this->getAuthenticatedUserId();
        if (!$user) {
            $this->jsonResponse(['error' => 'Unauthorized'], 401);
        }
        // check if user is admin, sales_manager or hr_manager
        $userData = $this->userModel->findByUserId($user);
        if ($userData['role'] !== 'admin' && $userData['role'] !== 'sales_manager' && $userData['role'] !== 'hr_manager') {
            $this->jsonResponse(['error' => 'Unauthorized'], 403);
        }
        // validate the data before creating the payroll record
        $data = $this->getRequestData();
        $validation = $this->validateRequired($data, ['employee_id', 'reviewer_id', 'target_set', 'target_achieved', 'strengths', 'improvement_area', 'overall_rating','recommendation','review_date','review_period']);
        if ($validation) {
            $this->jsonResponse(['error' => $validation], 400);
        }
        // let's ensure employee exists
        $employee = $this->employeeModel->findById($data['employee_id']);
        if (!$employee) {
            $this->jsonResponse(['error' => 'Employee not found'], 404);
        }
      
        $data = $this->withMotivation($data, null, $userData['role']);
        $created = $this->performanceModel->createPerformance($data);
        $this->jsonResponse(['message' => 'Performance record created successfully', 'data' => $created], 201);



    }

    public function updatePerformance($id)
    {
        // check if user is authorized to update payroll record
        $user = $this->getAuthenticatedUserId();
        if (!$user) {
            $this->jsonResponse(['error' => 'Unauthorized'], 401);
        }
        // check if user is admin, sales_manager or hr_manager
        $userData = $this->userModel->findByUserId($user);
        if ($userData['role'] !== 'admin' && $userData['role'] !== 'sales_manager' && $userData['role'] !== 'hr_manager') {
            $this->jsonResponse(['error' => 'Unauthorized'], 403);
        }
        $performance = $this->performanceModel->findById($id);
        if (!$performance) {
            $this->jsonResponse(['error' => 'Performance record not found'], 404);
        }
        // validate the data before updating the performance record
        $data = $this->getRequestData();
        $validation = $this->validateRequired($data, ['employee_id', 'reviewer_id', 'target_set', 'target_achieved', 'strengths', 'improvement_area', 'overall_rating','recommendation','review_date','review_period']);
        if($validation){
            $this->jsonResponse(['status'=>false,'error'=>$validation], 422);
        }
        $data = $this->withMotivation($data, $performance, $userData['role']);
        $updatedata = $this->performanceModel->updatePerformance($id, $data);
        $this->jsonResponse(['status'=>true,'message'=>'Updated','data'=>$updatedata]);
    }

    public function deletePerformance($id)
    {
        // check if user is authorized to delete leave request
        $user = $this->getAuthenticatedUserId();
        if (!$user) {
            $this->jsonResponse(['error' => 'Unauthorized'], 401);
        }
        // check if user is admin, sales_manager or hr_manager
        $userData = $this->userModel->findByUserId($user);
        if ($userData['role'] !== 'admin' && $userData['role'] !== 'sales_manager' && $userData['role'] !== 'hr_manager') {
            $this->jsonResponse(['error' => 'Unauthorized'], 403);
        }
        $performance = $this->performanceModel->findById($id);
        if (!$performance) {
            $this->jsonResponse(['error' => 'Payroll not found'], 404);
        }
        $deleted = $this->performanceModel->deletePerformance($id);
        $this->jsonResponse(['message' => 'Deleted successfully', 'data' => $deleted], 200);
    }

    /** GET /api/performance/{id}/certificate */
    public function certificate($id)
    {
        $user = $this->userModel->findByUserId($this->getAuthenticatedUserId());
        if (!$user || !in_array($user['role'], ['admin', 'hr_manager'], true)) {
            $this->jsonResponse(['message' => 'Unauthorized'], 403);
        }
        $review = $this->performanceModel->findById((int) $id);
        if (!$review || empty($review['certificate_title'])) {
            $this->jsonResponse(['message' => 'This review has no certificate.'], 404);
        }
        $employee = $this->employeeModel->findById($review['employee_id']);
        if (!$employee) {
            $this->jsonResponse(['message' => 'Employee not found'], 404);
        }

        require_once __DIR__ . '/../../services/CertificatePdf.php';
        $settings = (new Setting())->getSettings();
        $number = sprintf('KF-CERT-%s-%04d', substr($review['certificate_date'], 0, 4), $review['id']);
        $pdf = CertificatePdf::render([
            'number' => $number,
            'title' => $review['certificate_title'],
            'employee' => $employee['fullname'],
            'period' => $review['review_period'],
            'date' => (new DateTime($review['certificate_date']))->format('j F Y'),
            'ceo' => $review['certificate_ceo_name'],
        ], $this->uploadedFile($settings['site_logo'] ?? null));

        header('Content-Type: application/pdf');
        header('Content-Disposition: inline; filename="' . $number . '.pdf"');
        header('Content-Length: ' . strlen($pdf));
        echo $pdf;
        exit;
    }

    /**
     * Checks the overtime and the optional motivation. A request without
     * `motivation_type` leaves the saved motivation unchanged.
     */
    private function withMotivation($data, $review, $role)
    {
        $data['overtime'] = $data['overtime'] ?? $review['overtime'] ?? 0;
        if (!is_numeric($data['overtime']) || $data['overtime'] < 0 || $data['overtime'] > 99999) {
            $this->jsonResponse(['error' => 'Overtime must be zero or more hours.'], 422);
        }

        $sent = array_key_exists('motivation_type', $data);
        $type = $sent ? $data['motivation_type'] : null;
        $fields = ['motivation_type', 'prize_amount', 'certificate_title', 'certificate_ceo_name', 'certificate_date'];
        $motivation = array_intersect_key($data, array_flip($fields));
        $data = array_diff_key($data, array_flip($fields));
        if (!$sent) {
            return $data;
        }
        if ($role !== 'admin') {
            $this->jsonResponse(['error' => 'Only an admin can give a motivation.'], 403);
        }

        $clean = array_fill_keys($fields, null);
        if ($type === null || $type === '') {
            return $data + $clean;
        }
        if (!in_array($type, ['Certificate', 'Money prize', 'Certificate and money prize'], true)) {
            $this->jsonResponse(['error' => 'Choose a motivation from the list.'], 422);
        }
        $clean['motivation_type'] = $type;
        if ($type !== 'Certificate') {
            $amount = $motivation['prize_amount'] ?? null;
            if (!is_numeric($amount) || $amount < 1 || $amount > 9999999999) {
                $this->jsonResponse(['error' => 'Enter the amount of the money prize.'], 422);
            }
            $clean['prize_amount'] = $amount;
        }
        if ($type !== 'Money prize') {
            foreach (['certificate_title' => 'certificate title', 'certificate_ceo_name' => 'CEO name'] as $field => $label) {
                $value = is_string($motivation[$field] ?? null) ? trim($motivation[$field]) : '';
                if ($value === '' || mb_strlen($value) > 100) {
                    $this->jsonResponse(['error' => "Enter the $label (100 characters or fewer)."], 422);
                }
                $clean[$field] = $value;
            }
            // The date of issue stays the same when a certificate is corrected.
            $clean['certificate_date'] = $review['certificate_date']
                ?? (new DateTime('now', new DateTimeZone('Africa/Kigali')))->format('Y-m-d');
        }

        return $data + $clean;
    }

    /** Local path of an upload saved in the settings, or null. */
    private function uploadedFile($path)
    {
        $uploads = realpath(__DIR__ . '/../../uploads');
        $start = strpos((string) $path, 'uploads/');
        $file = $start === false ? false : realpath(__DIR__ . '/../../' . substr($path, $start));

        return $file && $uploads && strpos($file, $uploads . DIRECTORY_SEPARATOR) === 0 ? $file : null;
    }
}
