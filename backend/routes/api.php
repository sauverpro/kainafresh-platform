<?php
$router = new Router();
$router->addRoute('GET','/api/health','AuthController@test');
$router->addRoute('POST', '/api/auth/register', 'AuthController@register');
$router->addRoute('POST','/api/auth/login','AuthController@login');
$router->addRoute('POST', '/api/auth/forgot-password', 'AuthController@forgotPassword');
$router->addRoute('POST', '/api/auth/reset-password', 'AuthController@resetPassword');
$router->addRoute('GET','/api/auth/me','AuthController@me','auth');

/*
|--------------------------------------------------------------------------
| Farm Management
|--------------------------------------------------------------------------
*/

$router->addRoute('GET', '/api/farms', 'FarmController@index', 'farm');
$router->addRoute('GET', '/api/farms/{id}', 'FarmController@show', 'farm');
$router->addRoute('POST', '/api/farms', 'FarmController@store', 'farm');
$router->addRoute('PUT', '/api/farms/{id}', 'FarmController@update', 'farm');
$router->addRoute('DELETE', '/api/farms/{id}', 'FarmController@delete', 'farm');

$router->addRoute('GET', '/api/crop-zones', 'CropZoneController@index', 'farm');
$router->addRoute('GET', '/api/crop-zones/{id}', 'CropZoneController@show', 'farm');
$router->addRoute('POST', '/api/crop-zones', 'CropZoneController@store', 'farm');
$router->addRoute('PUT', '/api/crop-zones/{id}', 'CropZoneController@update', 'farm');
$router->addRoute('DELETE', '/api/crop-zones/{id}', 'CropZoneController@delete', 'farm');

$router->addRoute('GET', '/api/water-resources', 'WaterResourceController@index', 'farm');
$router->addRoute('GET', '/api/water-resources/{id}', 'WaterResourceController@show', 'farm');
$router->addRoute('POST', '/api/water-resources', 'WaterResourceController@store', 'farm');
$router->addRoute('PUT', '/api/water-resources/{id}', 'WaterResourceController@update', 'farm');
$router->addRoute('DELETE', '/api/water-resources/{id}', 'WaterResourceController@delete', 'farm');

$router->addRoute('GET', '/api/water-treatments', 'WaterTreatmentController@index', 'farm');
$router->addRoute('POST', '/api/water-treatments', 'WaterTreatmentController@store', 'farm');
$router->addRoute('PUT', '/api/water-treatments/{id}', 'WaterTreatmentController@update', 'farm');
$router->addRoute('DELETE', '/api/water-treatments/{id}', 'WaterTreatmentController@delete', 'farm');

$router->addRoute('GET', '/api/crop-plans', 'CropPlanController@index', 'farm');
$router->addRoute('GET', '/api/crop-plans/{id}', 'CropPlanController@show', 'farm');
$router->addRoute('POST', '/api/crop-plans', 'CropPlanController@store', 'farm');
$router->addRoute('PUT', '/api/crop-plans/{id}', 'CropPlanController@update', 'farm');
$router->addRoute('DELETE', '/api/crop-plans/{id}', 'CropPlanController@delete', 'farm');

$router->addRoute('GET', '/api/harvests', 'HarvestController@index', 'farm');
$router->addRoute('GET', '/api/harvests/{id}', 'HarvestController@show', 'farm');
$router->addRoute('POST', '/api/harvests', 'HarvestController@store', 'farm');
$router->addRoute('PUT', '/api/harvests/{id}', 'HarvestController@update', 'farm');
$router->addRoute('DELETE', '/api/harvests/{id}', 'HarvestController@delete', 'farm');

$router->addRoute('GET', '/api/harvest-feedback', 'HarvestFeedbackController@index', 'farm');
$router->addRoute('GET', '/api/harvest-feedback/{id}', 'HarvestFeedbackController@show', 'farm');
$router->addRoute('POST', '/api/harvest-feedback', 'HarvestFeedbackController@store', 'farm');
$router->addRoute('PUT', '/api/harvest-feedback/{id}', 'HarvestFeedbackController@update', 'farm');
$router->addRoute('DELETE', '/api/harvest-feedback/{id}', 'HarvestFeedbackController@delete', 'farm');

$router->addRoute('GET', '/api/farm-inputs', 'FarmInputController@index', 'farm');
$router->addRoute('GET', '/api/farm-input-batches', 'FarmInputBatchController@index', 'farm');
$router->addRoute('GET', '/api/farm-inputs/{id}', 'FarmInputController@show', 'farm');
$router->addRoute('GET', '/api/farm-inputs/{id}/movements', 'FarmInputMovementController@index', 'farm');
$router->addRoute('POST', '/api/farm-inputs/receipts', 'FarmInputController@receive', 'farm');
$router->addRoute('POST', '/api/farm-inputs/{id}/adjustments', 'FarmInputController@adjust', 'farm');
$router->addRoute('POST', '/api/farm-inputs', 'FarmInputController@store', 'farm');
$router->addRoute('PUT', '/api/farm-inputs/{id}', 'FarmInputController@update', 'farm');
$router->addRoute('DELETE', '/api/farm-inputs/{id}', 'FarmInputController@delete', 'farm');

$router->addRoute('GET', '/api/input-batches', 'InputBatchController@index', 'farm');
$router->addRoute('GET', '/api/compost-batches', 'CompostBatchController@index', 'farm');
$router->addRoute('POST', '/api/compost-batches', 'CompostBatchController@store', 'farm');
$router->addRoute('PUT', '/api/compost-batches/{id}', 'CompostBatchController@update', 'farm');
$router->addRoute('DELETE', '/api/compost-batches/{id}', 'CompostBatchController@delete', 'farm');
$router->addRoute('POST', '/api/compost-batches/{id}/logs', 'CompostBatchController@addLog', 'farm');
$router->addRoute('DELETE', '/api/compost-logs/{id}', 'CompostBatchController@deleteLog', 'farm');

$router->addRoute('GET', '/api/farm-input-usage', 'FarmInputUsageController@index', 'farm');
$router->addRoute('GET', '/api/farm-input-usage/{id}', 'FarmInputUsageController@show', 'farm');
$router->addRoute('POST', '/api/farm-input-usage', 'FarmInputUsageController@store', 'farm');
$router->addRoute('PUT', '/api/farm-input-usage/{id}', 'FarmInputUsageController@update', 'farm');
$router->addRoute('DELETE', '/api/farm-input-usage/{id}', 'FarmInputUsageController@delete', 'farm');

$router->addRoute('GET', '/api/farm-pests', 'FarmPestController@index', 'farm');
$router->addRoute('GET', '/api/farm-pests/{id}', 'FarmPestController@show', 'farm');
$router->addRoute('POST', '/api/farm-pests', 'FarmPestController@store', 'farm');
$router->addRoute('PUT', '/api/farm-pests/{id}', 'FarmPestController@update', 'farm');
$router->addRoute('DELETE', '/api/farm-pests/{id}', 'FarmPestController@delete', 'farm');

$router->addRoute('GET', '/api/farm-pest-treatments', 'FarmPestTreatmentController@index', 'farm');
$router->addRoute('GET', '/api/farm-pest-treatments/{id}', 'FarmPestTreatmentController@show', 'farm');
$router->addRoute('POST', '/api/farm-pest-treatments', 'FarmPestTreatmentController@store', 'farm');
$router->addRoute('PUT', '/api/farm-pest-treatments/{id}', 'FarmPestTreatmentController@update', 'farm');
$router->addRoute('DELETE', '/api/farm-pest-treatments/{id}', 'FarmPestTreatmentController@delete', 'farm');

$router->addRoute('GET', '/api/farm-pest-evaluations', 'FarmPestEvaluationController@index', 'farm');
$router->addRoute('GET', '/api/farm-pest-evaluations/{id}', 'FarmPestEvaluationController@show', 'farm');
$router->addRoute('POST', '/api/farm-pest-evaluations', 'FarmPestEvaluationController@store', 'farm');
$router->addRoute('PUT', '/api/farm-pest-evaluations/{id}', 'FarmPestEvaluationController@update', 'farm');
$router->addRoute('DELETE', '/api/farm-pest-evaluations/{id}', 'FarmPestEvaluationController@delete', 'farm');

$router->addRoute('GET', '/api/farm-equipment', 'FarmEquipmentController@index', 'farm');
$router->addRoute('GET', '/api/farm-equipment/{id}', 'FarmEquipmentController@show', 'farm');
$router->addRoute('POST', '/api/farm-equipment', 'FarmEquipmentController@store', 'farm');
$router->addRoute('PUT', '/api/farm-equipment/{id}', 'FarmEquipmentController@update', 'farm');
$router->addRoute('DELETE', '/api/farm-equipment/{id}', 'FarmEquipmentController@delete', 'farm');

$router->addRoute('GET', '/api/farm-equipment-maintenances', 'FarmEquipmentMaintenanceController@index', 'farm');
$router->addRoute('GET', '/api/farm-equipment-maintenances/{id}', 'FarmEquipmentMaintenanceController@show', 'farm');
$router->addRoute('POST', '/api/farm-equipment-maintenances', 'FarmEquipmentMaintenanceController@store', 'farm');
$router->addRoute('PUT', '/api/farm-equipment-maintenances/{id}', 'FarmEquipmentMaintenanceController@update', 'farm');
$router->addRoute('DELETE', '/api/farm-equipment-maintenances/{id}', 'FarmEquipmentMaintenanceController@delete', 'farm');

$router->addRoute('GET', '/api/farm-budgets', 'FarmBudgetController@index', 'farm');
$router->addRoute('GET', '/api/farm-budgets/{id}', 'FarmBudgetController@show', 'farm');
$router->addRoute('POST', '/api/farm-budgets', 'FarmBudgetController@store', 'farm');
$router->addRoute('PUT', '/api/farm-budgets/{id}', 'FarmBudgetController@update', 'farm');
$router->addRoute('DELETE', '/api/farm-budgets/{id}', 'FarmBudgetController@delete', 'farm');

$router->addRoute('GET', '/api/farm-expenses', 'FarmExpenseController@index', 'farm');
$router->addRoute('GET', '/api/farm-expenses/{id}', 'FarmExpenseController@show', 'farm');
$router->addRoute('POST', '/api/farm-expenses', 'FarmExpenseController@store', 'farm');
$router->addRoute('PUT', '/api/farm-expenses/{id}', 'FarmExpenseController@update', 'farm');
$router->addRoute('DELETE', '/api/farm-expenses/{id}', 'FarmExpenseController@delete', 'farm');

$router->addRoute('GET', '/api/farm-revenues', 'FarmRevenueController@index', 'farm');
$router->addRoute('GET', '/api/farm-revenues/{id}', 'FarmRevenueController@show', 'farm');
$router->addRoute('POST', '/api/farm-revenues', 'FarmRevenueController@store', 'farm');
$router->addRoute('POST', '/api/farm-revenues/{id}/delivery-note', 'FarmRevenueController@attachDeliveryNote', 'farm');
$router->addRoute('POST', '/api/farm-revenues/{id}/delivery-link', 'DeliveryConfirmationController@send', 'farm');
// Public: the customer opens these with the private token from their link.
$router->addRoute('GET', '/api/delivery-confirmations/{token}', 'DeliveryConfirmationController@show');
$router->addRoute('POST', '/api/delivery-confirmations/{token}', 'DeliveryConfirmationController@confirm');
$router->addRoute('PUT', '/api/farm-revenues/{id}', 'FarmRevenueController@update', 'farm');
$router->addRoute('DELETE', '/api/farm-revenues/{id}', 'FarmRevenueController@delete', 'farm');

$router->addRoute('GET', '/api/farm-customers', 'FarmCustomerController@index', 'farm');
$router->addRoute('GET', '/api/farm-customers/{id}', 'FarmCustomerController@show', 'farm');
$router->addRoute('POST', '/api/farm-customers', 'FarmCustomerController@store', 'farm');
$router->addRoute('PUT', '/api/farm-customers/{id}', 'FarmCustomerController@update', 'farm');
$router->addRoute('DELETE', '/api/farm-customers/{id}', 'FarmCustomerController@delete', 'farm');

$router->addRoute('GET', '/api/farm-risk-assessments', 'FarmRiskAssessmentController@index', 'farm');
$router->addRoute('GET', '/api/farm-risk-assessments/{id}', 'FarmRiskAssessmentController@show', 'farm');
$router->addRoute('POST', '/api/farm-risk-assessments', 'FarmRiskAssessmentController@store', 'farm');
$router->addRoute('PUT', '/api/farm-risk-assessments/{id}', 'FarmRiskAssessmentController@update', 'farm');
$router->addRoute('DELETE', '/api/farm-risk-assessments/{id}', 'FarmRiskAssessmentController@delete', 'farm');

/*
|--------------------------------------------------------------------------
| Pages
|--------------------------------------------------------------------------
*/

$router->addRoute(
    'GET',
    '/api/pages',
    'PageController@index'
);

$router->addRoute(
    'GET',
    '/api/pages/{id}',
    'PageController@show'
);

$router->addRoute(
    'GET',
    '/api/pages/slug/{slug}',
    'PageController@showBySlug'
);

$router->addRoute(
    'POST',
    '/api/pages',
    'PageController@store','auth'
);

$router->addRoute(
    'PUT',
    '/api/pages/{id}',
    'PageController@update','auth'
);

$router->addRoute(
    'DELETE',
    '/api/pages/{id}',
    'PageController@destroy','auth'
);

/*
|--------------------------------------------------------------------------
| Page Sections
|--------------------------------------------------------------------------
*/

$router->addRoute(
    'GET',
    '/api/pages/{pageId}/sections',
    'PageSectionController@index'
);

$router->addRoute(
    'GET',
    '/api/pages/{pageId}/sections/{sectionId}',
    'PageSectionController@show'
);

$router->addRoute(
    'POST',
    '/api/pages/{pageId}/sections',
    'PageSectionController@store','auth'
);

$router->addRoute(
    'PUT',
    '/api/pages/{pageId}/sections/{sectionId}',
    'PageSectionController@update','auth'
);

$router->addRoute(
    'DELETE',
    '/api/pages/{pageId}/sections/{sectionId}',
    'PageSectionController@destroy','auth'
);
$router->addRoute(
    'PUT',
    '/api/pages/{pageId}/sections/reorder',
    'PageSectionController@reorder','auth'
);
$router->addRoute('GET','/api/settings','SettingController@index');
$router->addRoute('GET','/api/navlinks','NavLinkController@index');
$router->addRoute('GET','/api/navlinks/nav','NavLinkController@navs');
$router->addRoute('GET','/api/team','TeamController@index');
$router->addRoute('GET','/api/team/test','TeamController@test');
$router->addRoute('POST','/api/inquiry/create','ContactController@createInquiry');
$router->addRoute('POST','/api/contact/create','ContactController@createContact');
$router->addRoute('GET','/api/partners','PartnerController@index');
// middleware protected routes
$router->addRoute('POST','/api/settings/create','SettingController@store','auth');

// upload site logorouter
$router->addRoute('POST','/api/settings/uploadlogo','SettingController@uploadlogo','auth');

// reminders for upcoming dates
$router->addRoute('GET','/api/reminder-settings','ReminderController@show','admin');
$router->addRoute('PUT','/api/reminder-settings','ReminderController@update','admin');
$router->addRoute('POST','/api/reminder-settings/test','ReminderController@test','admin');
$router->addRoute('POST','/api/reminder-settings/send','ReminderController@send','admin');
$router->addRoute('POST','/api/navlinks/create','NavLinkController@store','auth');
$router->addRoute('PUT','/api/navlinks/update/{id}','NavLinkController@update','auth');
$router->addRoute('DELETE','/api/navlinks/delete/{id}','NavLinkController@delete','auth');
//disable route
$router->addRoute('POST','/api/navlinks/disable/{id}'.'NavLinkController@disable','auth');
// create team
$router->addRoute('POST','/api/team/new','TeamController@create','auth');
$router->addRoute('POST','/api/team/edit/{id}','TeamController@update','auth');
$router->addRoute('DELETE','/api/team/delete/{id}','TeamController@destroy','auth');
$router->addRoute('POST','/api/partners/new','PartnerController@store','auth');
$router->addRoute('POST','/api/partners/edit/{id}','PartnerController@partner','auth');
$router->addRoute('DELETE','/api/partners/delete/{id}','PartnerController@destroy','auth');
$router->addRoute('GET','/api/admin/users','AuthController@users','auth');
$router->addRoute('POST','/api/admin/users/new','AuthController@createuser','auth');
// $router->addRoute('GET','/api/customers','AuthController@customers','auth');
$router->addRoute('PUT','/api/admin/users/update/{id}','AuthController@updateuser','auth');
$router->addRoute('DELETE','/api/admin/users/delete/{id}','AuthController@destroy','auth');
$router->addRoute('POST','/api/auth/change_password/{id}','AuthController@updatepassword','auth');
// units protected routes
$router->addRoute('POST','/api/units','UnitController@store','auth');

$router->addRoute('PUT','/api/units/{id}','UnitController@update','auth');

$router->addRoute('DELETE','/api/units/{id}','UnitController@destroy','auth');

// end of units protected routes
/*
|--------------------------------------------------------------------------
| Units
|--------------------------------------------------------------------------
*/

$router->addRoute( 'GET','/api/units','UnitController@index');

$router->addRoute('GET','/api/units/{id}','UnitController@show');


/*
|--------------------------------------------------------------------------
| Products
|--------------------------------------------------------------------------
*/

$router->addRoute(
    'GET',
    '/api/products',
    'ProductController@index'
);

$router->addRoute(
    'GET',
    '/api/products/{id}',
    'ProductController@show'
);

$router->addRoute(
    'POST',
    '/api/products',
    'ProductController@store','auth'
);

$router->addRoute(
    'PUT',
    '/api/products/{id}',
    'ProductController@update','auth'
);

$router->addRoute(
    'POST',
    '/api/products/{id}',
    'ProductController@update','auth'
);

$router->addRoute(
    'DELETE',
    '/api/products/{id}',
    'ProductController@destroy','auth'
);


/*
|--------------------------------------------------------------------------
| Stocks
|--------------------------------------------------------------------------
*/

$router->addRoute(
    'GET',
    '/api/stocks',
    'StockController@index','auth'
);

$router->addRoute(
    'GET',
    '/api/stocks/{id}',
    'StockController@show','auth'
);

$router->addRoute(
    'POST',
    '/api/stocks',
    'StockController@store','auth'
);

$router->addRoute(
    'PUT',
    '/api/stocks/{id}',
    'StockController@update','auth'
);

$router->addRoute(
    'DELETE',
    '/api/stocks/{id}',
    'StockController@destroy','auth'
);

$router->addRoute(
    'GET',
    '/api/stock-write-offs',
    'StockWriteOffController@index','auth'
);

$router->addRoute(
    'POST',
    '/api/stocks/{id}/write-offs',
    'StockWriteOffController@store','auth'
);

/*
|--------------------------------------------------------------------------
| IMS - Customers
|--------------------------------------------------------------------------
*/

$router->addRoute(
    'GET',
    '/api/customers',
    'CustomerController@index','auth'
);

$router->addRoute(
    'GET',
    '/api/customers/{id}',
    'CustomerController@show','auth'
);

$router->addRoute(
    'GET',
    '/api/customer',
    'CustomerController@showcustomer','auth'
);

$router->addRoute(
    'POST',
    '/api/customers',
    'CustomerController@store','auth'
);

$router->addRoute(
    'PUT',
    '/api/customers/{id}',
    'CustomerController@update','auth'
);

$router->addRoute(
    'DELETE',
    '/api/customers/{id}',
    'CustomerController@destroy','auth'
);

/*
|--------------------------------------------------------------------------
| Orders
|--------------------------------------------------------------------------
*/

$router->addRoute(
    'GET',
    '/api/orders',
    'OrderController@index','auth'
);

$router->addRoute(
    'GET',
    '/api/orders/{id}',
    'OrderController@show','auth'
);
$router->addRoute(
    'GET',
    '/api/orders/track/{id}',
    'OrderController@showorder'
);


$router->addRoute(
    'POST',
    '/api/orders',
    'OrderController@store','auth'
);

$router->addRoute(
    'PUT',
    '/api/orders/{id}',
    'OrderController@update','auth'
);

$router->addRoute(
    'DELETE',
    '/api/orders/{id}',
    'OrderController@destroy','auth'
);

/*
|--------------------------------------------------------------------------
| Order Items
|--------------------------------------------------------------------------
*/

$router->addRoute(
    'GET',
    '/api/order-items',
    'OrderItemController@index','auth'
);

$router->addRoute(
    'GET',
    '/api/order-items/{id}',
    'OrderItemController@show','auth'
);

$router->addRoute(
    'GET',
    '/api/orders/{orderId}/items',
    'OrderItemController@indexByOrder'
);

$router->addRoute(
    'POST',
    '/api/orders/{orderId}/items',
    'OrderItemController@store'
);

$router->addRoute(
    'PUT',
    '/api/order-items/{id}',
    'OrderItemController@update','auth'
);

$router->addRoute(
    'DELETE',
    '/api/order-items/{id}',
    'OrderItemController@destroy','auth'
);



/*
|--------------------------------------------------------------------------
| HR - Departments
|--------------------------------------------------------------------------
*/

// Get all departments
$router->addRoute(
    'GET',
    '/api/departments',
    'DepartmentController@index',
    
);

// Get single department
$router->addRoute(
    'GET',
    '/api/departments/{id}',
    'DepartmentController@show',
    'auth'
);

// Create department
$router->addRoute(
    'POST',
    '/api/departments',
    'DepartmentController@store',
    // 'auth'
);

// Update department
$router->addRoute(
    'PUT',
    '/api/departments/{id}',
    'DepartmentController@update',
    'auth'
);

// Delete department
$router->addRoute(
    'DELETE',
    '/api/departments/{id}',
    'DepartmentController@delete',
    'auth'
);


/*
|--------------------------------------------------------------------------
| HR - Employee Profiles
|--------------------------------------------------------------------------
*/

// Get all employees (filters: ?status=&dept_id=&employment_type=&search=)
$router->addRoute(
    'GET',
    '/api/employees',
    'EmployeeProfileController@index',
    'auth'
);

// Get single employee
$router->addRoute(
    'GET',
    '/api/employees/{id}',
    'EmployeeProfileController@show',
    'auth'
);

// Create employee
$router->addRoute(
    'POST',
    '/api/employees',
    'EmployeeProfileController@store',
    'auth'
);

// Import employees from a spreadsheet
$router->addRoute(
    'POST',
    '/api/employees/import',
    'EmployeeProfileController@import',
    'admin'
);

// Update employee
$router->addRoute(
    'PUT',
    '/api/employees/{id}',
    'EmployeeProfileController@update',
    'auth'
);

// Delete employee
$router->addRoute(
    'DELETE',
    '/api/employees/{id}',
    'EmployeeProfileController@delete',
    'auth'
);
// leave management routes
$router->addRoute('POST','/api/leaves/create','LeaveManagementController@createLeaveRequest','auth');
$router->addRoute('POST','/api/leaves/accept/{id}','LeaveManagementController@acceptLeaveRequest','auth');
$router->addRoute('POST','/api/leaves/reject/{id}','LeaveManagementController@rejectLeaveRequest','auth');
$router->addRoute('DELETE','/api/leaves/delete/{id}','LeaveManagementController@deleteLeaveRequest','auth');
$router->addRoute('PUT','/api/leaves/update/{id}','LeaveManagementController@updateLeaveRequest','auth');
// get all leave requests
$router->addRoute('GET','/api/leaves','LeaveManagementController@index','auth');

// payroll management routes
$router->addRoute('POST','/api/payroll/create','PayrollController@createPayroll','auth');
$router->addRoute('DELETE','/api/payroll/delete/{id}','PayrollController@deletePayroll','auth');
// get all leave requests
$router->addRoute('GET','/api/payroll','PayrollController@index','auth');
$router->addRoute('PUT','/api/payroll/update/{id}','PayrollController@updatePayroll','auth');
// performance routes
$router->addRoute('POST','/api/performance/create','PerformanceController@store','auth');
$router->addRoute('DELETE','/api/performance/delete/{id}','PerformanceController@deletePerformance','auth');
$router->addRoute('GET','/api/performance','PerformanceController@index','auth');
$router->addRoute('GET','/api/performance/{id}/certificate','PerformanceController@certificate','auth');
$router->addRoute('PUT','/api/performance/update/{id}','PerformanceController@updatePerformance','auth');

// disciplinary action routes
$router->addRoute('POST','/api/disciplinary/create','DisciplinaryController@store','auth');
$router->addRoute('DELETE','/api/disciplinary/delete/{id}','DisciplinaryController@deleteDisciplinary','auth');
$router->addRoute('GET','/api/disciplinary','DisciplinaryController@index','auth');
$router->addRoute('PUT','/api/disciplinary/update/{id}','DisciplinaryController@updateDisciplinary','auth');
// insurance
$router->addRoute('POST','/api/insurance/create','InsuranceController@store','auth');
$router->addRoute('DELETE','/api/insurance/delete/{id}','InsuranceController@deleteInsurance','auth');
$router->addRoute('GET','/api/insurance','InsuranceController@index','auth');
$router->addRoute('PUT','/api/insurance/update/{id}','InsuranceController@updateInsurance','auth');
$router->addRoute('GET','/api/customer/orders','OrderController@CustomerOrder','auth');
$router->addRoute('POST','/api/customer/order/cancel/{id}','OrderController@CustomerOrderCancel','auth');
/*"   ,  HR - Training Management
|--------------------------------------------------------------------------
*/

// Create training
$router->addRoute(
    'POST',
    '/api/trainings',
    'TrainingController@createTraining',
    'auth'
);

// Get all trainings
$router->addRoute(
    'GET',
    '/api/trainings',
    'TrainingController@index',
    'auth'
);

// Get single training
$router->addRoute(
    'GET',
    '/api/trainings/{id}',
    'TrainingController@show',
    'auth'
);

// Update training
$router->addRoute(
    'PUT',
    '/api/trainings/{id}',
    'TrainingController@updateTraining',
    'auth'
);

// Delete training
$router->addRoute(
    'DELETE',
    '/api/trainings/{id}',
    'TrainingController@deleteTraining',
    'auth'
);

/*
|--------------------------------------------------------------------------
| HR - Incident Management
|--------------------------------------------------------------------------
*/

// Create incident
$router->addRoute(
    'POST',
    '/api/incidents',
    'IncidentController@store',
    'auth'
);

// Get all incidents
$router->addRoute(
    'GET',
    '/api/incidents',
    'IncidentController@index',
    'auth'
);

// Get single incident
$router->addRoute(
    'GET',
    '/api/incidents/{id}',
    'IncidentController@show',
    'auth'
);

// Update incident
$router->addRoute(
    'PUT',
    '/api/incidents/{id}',
    'IncidentController@update',
    'auth'
);

// Delete incident
$router->addRoute(
    'DELETE',
    '/api/incidents/{id}',
    'IncidentController@delete',
    'auth'
);




