<?php

class AddSalaryRwfToEmployeeProfilesTable extends Migration
{
    public function up()
    {
        $this->addColumn('employee_profiles', [
            'name' => 'salary_rwf',
            'type' => 'DECIMAL(15,2)',
            'default' => '0.00',
            'nullable' => false,
        ]);
    }

    public function down()
    {
        $this->dropColumn('employee_profiles', 'salary_rwf');
    }
}
