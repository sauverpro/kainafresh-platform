<?php

trait FarmRelations
{
    protected function belongsTo($id, $foreignKey, $relatedTable)
    {
        $sql = "SELECT related.*
                FROM `{$this->table}` AS source_record
                INNER JOIN `{$relatedTable}` AS related
                    ON source_record.`{$foreignKey}` = related.id
                WHERE source_record.`{$this->primaryKey}` = ?
                LIMIT 1";

        $stmt = $this->db->prepare($sql);
        $stmt->bind_param("i", $id);
        $stmt->execute();

        return $this->fetchOne($stmt->get_result());
    }

    protected function hasMany($id, $relatedTable, $foreignKey)
    {
        $sql = "SELECT *
                FROM `{$relatedTable}`
                WHERE `{$foreignKey}` = ?
                ORDER BY `id` ASC";

        $stmt = $this->db->prepare($sql);
        $stmt->bind_param("i", $id);
        $stmt->execute();

        return $this->fetchAll($stmt->get_result());
    }
}
