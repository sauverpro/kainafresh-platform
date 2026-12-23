<?php

class FarmFinanceController extends BaseController
{
    protected $farmModel;

    public function __construct()
    {
        $this->farmModel = new Farm();
    }

    protected function requireFarm($farmId)
    {
        $farmId = (int) $farmId;
        if ($farmId <= 0 || !$this->farmModel->find($farmId)) {
            $this->jsonResponse(['success' => false, 'message' => 'Farm not found'], 422);
        }

        return $farmId;
    }

    protected function isValidDate($value)
    {
        if (!is_string($value)) {
            return false;
        }

        $date = DateTime::createFromFormat('!Y-m-d', $value);
        return $date && $date->format('Y-m-d') === $value;
    }

    protected function optionalText($value)
    {
        $value = trim((string) ($value ?? ''));
        return $value === '' ? null : $value;
    }

    protected function isNonNegativeAmount($value)
    {
        return is_numeric($value) && is_finite((float) $value) && (float) $value >= 0;
    }

    protected function isPositiveAmount($value)
    {
        return is_numeric($value) && is_finite((float) $value) && (float) $value > 0;
    }
}
