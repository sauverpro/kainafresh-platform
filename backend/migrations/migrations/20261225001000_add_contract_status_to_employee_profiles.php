<?php

class AddContractStatusToEmployeeProfiles extends Migration
{
    public function up()
    {
        $this->addColumn('employee_profiles', [
            'name' => 'contract_status', 'type' => 'VARCHAR', 'length' => 20,
            'nullable' => false, 'default' => 'active',
        ]);
        $this->addColumn('employee_profiles', [
            'name' => 'emergency_relationship', 'type' => 'VARCHAR', 'length' => 50, 'nullable' => true,
        ]);
    }

    public function down()
    {
        $this->dropColumn('employee_profiles', 'emergency_relationship');
        $this->dropColumn('employee_profiles', 'contract_status');
    }
}
