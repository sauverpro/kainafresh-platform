<?php
class AuthController extends BaseController {

private $userModel;
private $tokenModel;
private $passwordResetTokenModel;
protected $customerModel;
    public function __construct() {
        $this->userModel = new User();
        $this->tokenModel = new Token();
        $this->passwordResetTokenModel = new PasswordResetToken();
        $this->customerModel = new Customer();
        
    }
    public function test(){
        $this->jsonResponse(["message"=>"ok"],200);
    }

    // register new user
    public function register(){
       $data = $this->getRequestData();
        
        // Validate required fields
        $validation = $this->validateRequired($data, ['username', 'email', 'password','phone_number','full_name']);
        if ($validation) {
            $this->jsonResponse([
                'success' => false,
                'message' => $validation
            ], 422);
        }
        // Check if email already exists
        if ($this->userModel->findByEmail($data['email'])) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Email already exists'
            ], 422);
        }
        
        // Check if username already exists
        if ($this->userModel->findByUsername($data['username'])) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Username already exists'
            ], 422);
        }
        $data['password'] = password_hash($data['password'], PASSWORD_DEFAULT);
        
        // Public sign-up only creates customers. Staff are added by an admin.
        $data['role'] = 'customer';
        $data['status'] = 'active';

        $user = $this->userModel->create($data);
            if($user['role'] ==='customer'){
         $name = explode(" ",$user['full_name']);
         $first_name = $name[0];
         $last_name = implode(" ", array_slice($name, 1));

         $custom['first_name'] = $first_name;
         $custom['last_name'] = $last_name;
         $custom['phone'] = trim($user['phone_number']);
         $custom['user_id'] = $user['id'];
         $custom['email'] = $user['email'];
          $this->customerModel->create($custom);
            }
           $this->jsonResponse([
            'success' => true,
            'message' => 'User registered successfully',
            'data' => [
                'user' => $user,
            ]
        ], 201);
    }

    // login function
    public function login() {
        $data = $this->getRequestData();
        
        // Validate required fields
        $validation = $this->validateRequired($data, ['email', 'password']);
        if ($validation) {
            $this->jsonResponse([
                'success' => false,
                'message' => $validation
            ], 422);
        }
        
        // Find user by email
        $user = $this->userModel->findByEmail($data['email']);
        
        if (!$user) {
            $this->jsonResponse([
                'success' => false,
                'message' =>'Account not found!',
            ], 401);
        }

        if (!empty($user['deleted_at'])) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'This account has been deactivated'
            ], 403);
            return;
        }
        
        // Verify password
        if (!password_verify($data['password'], $user['password'])) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Invalid credentials'
            ], 401);
        }
        
        // Check if user is active
        if (isset($user['is_active']) && $user['is_active'] == 0) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Account is deactivated'
            ], 403);
        }
        
        // Generate JWT token
        $token = JWT::encode([
            'user_id' => $user['id'],
            'username' => $user['username'],
            'email' => $user['email']
        ]);
        $this->tokenModel->createToken($user['id'], $token, 3600);
        
        $this->jsonResponse([
            'success' => true,
            'message' => 'Login successful',
            'data' => [
                'user' => $user,
                'token' => $token,
                'token_type' => 'Bearer',
                'expires_in' => 3600
            ]
        ]);
    }

    public function forgotPassword() {
        $data = $this->getRequestData();
        $email = trim((string) ($data['email'] ?? ''));

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return $this->jsonResponse([
                'success' => false,
                'message' => 'Enter a valid email address.'
            ], 422);
        }

        $tokenHash = null;
        $tokenIssued = false;

        try {
            $user = $this->userModel->findByEmail($email);

            if ($user && empty($user['deleted_at'])) {
                $token = bin2hex(random_bytes(32));
                $tokenHash = hash('sha256', $token);

                if ($this->passwordResetTokenModel->issue((int) $user['id'], $tokenHash)) {
                    $tokenIssued = true;
                    $frontendUrl = rtrim(
                        getenv('FRONTEND_URL') ?: 'https://kainafresh.rw',
                        '/'
                    );
                    $resetUrl = $frontendUrl . '/reset-password?token=' . rawurlencode($token);

                    require_once __DIR__ . '/../../services/MailTemplates.php';
                    $mailConfig = require __DIR__ . '/../../config/mail.php';
                    $mailer = new MailTemplates($mailConfig);
                    $sent = $mailer->sendPasswordReset(
                        $user['email'],
                        $user['full_name'] ?: 'there',
                        $resetUrl
                    );

                    if (!$sent) {
                        if (!$this->passwordResetTokenModel->deleteByHash($tokenHash)) {
                            error_log('[Password reset] Unable to remove an undelivered reset token.');
                        }
                        error_log('[Password reset] Email delivery failed.');
                    }
                }
            }
        } catch (Throwable $e) {
            if ($tokenIssued && $tokenHash !== null) {
                try {
                    if (!$this->passwordResetTokenModel->deleteByHash($tokenHash)) {
                        error_log('[Password reset] Unable to remove a reset token after a processing failure.');
                    }
                } catch (Throwable $cleanupError) {
                    error_log('[Password reset] Reset token cleanup failed: ' . $cleanupError->getMessage());
                }
            }
            error_log('[Password reset] Request processing failed: ' . $e->getMessage());
        }

        return $this->jsonResponse([
            'success' => true,
            'message' => 'If an account exists for that email, password reset instructions will be sent.'
        ]);
    }

    public function resetPassword() {
        $data = $this->getRequestData();
        $token = trim((string) ($data['token'] ?? ''));
        $password = $data['password'] ?? null;

        if ($token === '') {
            return $this->jsonResponse([
                'success' => false,
                'message' => 'A password reset token is required.'
            ], 422);
        }

        if (!preg_match('/\A[a-f0-9]{64}\z/', $token)) {
            return $this->jsonResponse([
                'success' => false,
                'message' => 'This password reset link is invalid or has expired.'
            ], 422);
        }

        if (!is_string($password) || strlen($password) < 8) {
            return $this->jsonResponse([
                'success' => false,
                'message' => 'Password must be at least 8 characters long.'
            ], 422);
        }

        try {
            $reset = $this->passwordResetTokenModel->resetPassword(
                hash('sha256', $token),
                $password
            );
        } catch (Throwable $e) {
            error_log('[Password reset] Password update failed: ' . $e->getMessage());
            return $this->jsonResponse([
                'success' => false,
                'message' => 'Unable to reset your password right now. Please try again.'
            ], 500);
        }

        if (!$reset) {
            return $this->jsonResponse([
                'success' => false,
                'message' => 'This password reset link is invalid or has expired.'
            ], 422);
        }

        return $this->jsonResponse([
            'success' => true,
            'message' => 'Password reset successfully. Please sign in with your new password.'
        ]);
    }

    // get current authenticated user profile
    public function me(){
        $userId = $this->getAuthenticatedUserId();
        if (!$userId) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'You must login!'
            ], 401);

            return;
        }

        $user = $this->userModel->findByUserId($userId);
        if (!$user) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'User not found'
            ], 404);

            return;
        }

        // Never expose the password hash
        if (isset($user['password'])) {
            unset($user['password']);
        }

        $this->jsonResponse([
            'success' => true,
            'data' => [
                'user' => $user
            ]
        ]);
    }

// list all user for admin
public function users(){
    $userId = $this->getAuthenticatedUserId();
    if( ! $userId ){
        $this->jsonResponse([
            'success'=> false,
            'message'=> 'You must Login!'
        ],400);
    }
    $users = $this->userModel->findByUserId($userId);
    if ($users['role'] !== 'admin'){
        return $this->jsonResponse([
            'success'=> false,
            'message'=> 'Unauthorized access'
        ], 403);
    }
    $userdata = $this->userModel->getAllUsers();
    $this->jsonResponse([
        'success'=> true,
        'data'=> $userdata
    ],201);
}

// create sales manager or admin users by admin only
public function createuser(){
    $userId = $this->getAuthenticatedUserId();
    if( !$userId ){
        $this->jsonResponse([
            'success'=> false,
            'message'=> 'Login first'
        ],400);
    }
    $user = $this->userModel->findByUserId($userId);
    if ($user['role'] !=='admin'){
        return $this->jsonResponse([
            'success'=> false,
            'message'=> 'Unauthorized access'
        ],403);
    }
$data = $this->getRequestData();
        
        // Validate required fields
        $validation = $this->validateRequired($data, ['username', 'email', 'password','phone_number','full_name','role']);
        if ($validation) {
            $this->jsonResponse([
                'success' => false,
                'message' => $validation
            ], 422);
        }
        // Check if email already exists
        if ($this->userModel->findByEmail($data['email'])) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Email already exists'
            ], 422);
        }
        
        // Check if username already exists
        if ($this->userModel->findByUsername($data['username'])) {
            $this->jsonResponse([
                'success' => false,
                'message' => 'Username already exists'
            ], 422);
        }
        $data['password'] = password_hash($data['password'], PASSWORD_DEFAULT);
        
       
        $newuser = $this->userModel->createUser($data);
           $this->jsonResponse([
            'success' => true,
            'message' => 'User registered successfully',
            'data' => [
                'user' => $newuser,
            ]
        ], 201);
}
// get all customers by both admin and sales manager
public function customers(){
    $userId = $this->getAuthenticatedUserId();
    if( ! $userId ){
        $this->jsonResponse([
            'success'=> false,
            'message'=> 'You must Login!'
        ],400);
    }
    $users = $this->userModel->findByUserId($userId);
    if ($users['role'] !== 'admin' && $users['role'] !=='sales_manager'){
        return $this->jsonResponse([
            'success'=> false,
            'message'=> 'Unauthorized access'
        ], 403);
    }
    $userdata = $this->userModel->findCustomers();
    $this->jsonResponse([
        'success'=> true,
        'data'=> $userdata
    ],201);
}
// update user
public function updateuser($id){
   $userId = $this->getAuthenticatedUserId();
    if( !$userId ){
        $this->jsonResponse([
            'success'=> false,
            'message'=> 'Login first'
        ],400);
    }
    $user = $this->userModel->findByUserId($userId);
    if ($user['role'] !=='admin'){
        return $this->jsonResponse([
            'success'=> false,
            'message'=> 'Unauthorized access'
        ],403);
    }
$data = $this->getRequestData();
        
        // Validate required fields
        $validation = $this->validateRequired($data, ['username', 'email','phone_number','full_name','role']);
        if ($validation) {
            $this->jsonResponse([
                'success' => false,
                'message' => $validation
            ], 422);
        }
      
       
        $newuser = $this->userModel->updateUser($id,$data);
           $this->jsonResponse([
            'success' => true,
            'message' => 'User updated successfully',
            'data' => [
                'user' => $newuser,
            ]
        ], 201);

}
// delete user function
public function destroy($id){
    $userId = $this->getAuthenticatedUserId();
    if( !$userId ){
        $this->jsonResponse([
            'success'=> false,
            'message'=> 'Login first'
        ],400);
    }
    $user = $this->userModel->findByUserId($userId);
    if ($user['role'] !=='admin'){
        return $this->jsonResponse([
            'success'=> false,
            'message'=> 'Unauthorized access'
        ],403);
    }

    $id = (int) $id;
    if ($id <= 0) {
        return $this->jsonResponse([
            'success' => false,
            'message' => 'Invalid user ID'
        ], 422);
    }

    if (!$this->userModel->findByUserId($id)) {
        return $this->jsonResponse([
            'success' => false,
            'message' => 'User not found or already deleted'
        ], 404);
    }

    $deleteduser = $this->userModel->deleteUser($id);
    if($deleteduser){
        return $this->jsonResponse([
            'success' => true,
            'message' => 'User and their orders soft-deleted successfully'
        ]);
    }
    return $this->jsonResponse([
            'success'=> false,
            'message' => 'Failed to archive user'
        ],500);

}
// update password
public function updatepassword($id){
     try {
            // Check if user is authenticated
            $userId = $this->getAuthenticatedUserId();
            if (!$userId) {
                return $this->jsonResponse([
                    'success' => false,
                    'message' => 'Unauthorized. Please login.'
                ], 401);
            }
            
            // Check if user is updating their own password or is admin
            $user = $this->userModel->findByUserId($userId);
            if ($user['role'] !== 'admin' && (int)$userId !== (int)$id) {
                return $this->jsonResponse([
                    'success' => false,
                    'message' => 'You can only update your own password'
                ], 403);
            }
            
            // Get request data
            $data = $this->getRequestData();
            
            // Validate required fields
            $validation = $this->validateRequired($data, ['current_password', 'new_password']);
            if ($validation) {
                return $this->jsonResponse([
                    'success' => false,
                    'message' => $validation
                ], 422);
            }
            
            // Validate new password length
            if (strlen($data['new_password']) < 8) {
                return $this->jsonResponse([
                    'success' => false,
                    'message' => 'New password must be at least 8 characters long'
                ], 422);
            }
            
            // If admin is updating another user's password, skip current password check
            if ($user['role'] === 'admin' && (int)$userId !== (int)$id) {
                // Admin can update any user's password without current password
                $updated = $this->userModel->updatePassword($id, $data['new_password']);
                
                if ($updated) {
                    return $this->jsonResponse([
                        'success' => true,
                        'message' => 'Password updated successfully',
                        'data' => $updated
                    ]);
                } else {
                    return $this->jsonResponse([
                        'success' => false,
                        'message' => 'Failed to update password'
                    ], 500);
                }
            }

            // check if the new password is not the same as current password
            if(password_verify($data['new_password'],$user['password'])){
                $this->jsonResponse([
                    'success'=> true,
                    'message'=> 'New password must not be the same as current password'],422);
            }
            
            // User updating their own password - verify current password
            $updated = $this->userModel->verifyAndUpdatePassword(
                $id,
                $data['current_password'],
                $data['new_password']
            );
            
            if ($updated) {
                return $this->jsonResponse([
                    'success' => true,
                    'message' => 'Password updated successfully',
                    'data' => $updated
                ]);
            } else {
                return $this->jsonResponse([
                    'success' => false,
                    'message' => 'Current password is incorrect'
                ], 400);
            }
            
        } catch (Exception $e) {
            error_log("Password update error: " . $e->getMessage());
            return $this->jsonResponse([
                'success' => false,
                'message' => 'Server error: ' . $e->getMessage()
            ], 500);
        }
    }
}