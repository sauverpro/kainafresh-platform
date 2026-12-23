<?php

class CreateFarmRiskAssessmentsTable extends Migration
{
    public function up()
    {
        $this->createTable('farm_risk_assessments', [
            ['name' => 'farm_id', 'type' => 'INT', 'nullable' => false],
            ['name' => 'risk_area', 'type' => 'VARCHAR', 'length' => 120, 'nullable' => false],
            ['name' => 'risk_type', 'type' => 'VARCHAR', 'length' => 120, 'nullable' => false],
            ['name' => 'risk_description', 'type' => 'TEXT', 'nullable' => false],
            ['name' => 'root_causes', 'type' => 'TEXT', 'nullable' => true],
            ['name' => 'likelihood', 'type' => 'TINYINT', 'nullable' => false],
            ['name' => 'severity', 'type' => 'TINYINT', 'nullable' => false],
            ['name' => 'risk_score', 'type' => 'TINYINT', 'nullable' => false],
            ['name' => 'ranking', 'type' => 'VARCHAR', 'length' => 20, 'nullable' => false],
            ['name' => 'status', 'type' => 'VARCHAR', 'length' => 30, 'nullable' => false],
            ['name' => 'mitigation_measures', 'type' => 'TEXT', 'nullable' => true],
            ['name' => 'responsible_person', 'type' => 'VARCHAR', 'length' => 255, 'nullable' => true],
            ['name' => 'review_date', 'type' => 'DATE', 'nullable' => true],
        ]);

        $this->db->query("
            ALTER TABLE `farm_risk_assessments`
            ADD CONSTRAINT `fk_farm_risk_assessments_farm`
            FOREIGN KEY (`farm_id`) REFERENCES `farms`(`id`)
            ON DELETE RESTRICT ON UPDATE CASCADE
        ");
    }

    public function down()
    {
        $this->db->query("
            ALTER TABLE `farm_risk_assessments`
            DROP FOREIGN KEY `fk_farm_risk_assessments_farm`
        ");
        $this->dropTable('farm_risk_assessments');
    }
}
