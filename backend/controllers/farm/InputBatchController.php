<?php

class InputBatchController extends BaseController
{
    /**
     * GET /api/input-batches
     */
    public function index()
    {
        $this->jsonResponse(['success' => true, 'data' => (new InputBatch())->allWithDetails()]);
    }
}
