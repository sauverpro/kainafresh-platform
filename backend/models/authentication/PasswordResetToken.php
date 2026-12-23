<?php

class PasswordResetToken extends Model
{
    protected $table = 'password_reset_tokens';

    public function issue(int $userId, string $tokenHash): bool
    {
        $connection = $this->db->getConnection();
        $connection->begin_transaction();

        try {
            $userStatement = $this->db->prepare(
                "SELECT `id` FROM `users`
                 WHERE `id` = ? AND `deleted_at` IS NULL
                 FOR UPDATE"
            );
            $userStatement->bind_param("i", $userId);
            $userStatement->execute();

            if (!$userStatement->get_result()->fetch_assoc()) {
                $connection->rollback();
                return false;
            }

            $recentStatement = $this->db->prepare(
                "SELECT `id` FROM `{$this->table}`
                 WHERE `user_id` = ?
                   AND `created_at` >= DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 60 SECOND)
                 FOR UPDATE"
            );
            $recentStatement->bind_param("i", $userId);
            $recentStatement->execute();

            if ($recentStatement->get_result()->fetch_assoc()) {
                $connection->commit();
                return false;
            }

            $statement = $this->db->prepare(
                "INSERT INTO `{$this->table}` (`user_id`, `token_hash`, `expires_at`)
                 VALUES (?, ?, DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 1 HOUR))
                 ON DUPLICATE KEY UPDATE
                    `token_hash` = VALUES(`token_hash`),
                    `expires_at` = VALUES(`expires_at`),
                    `created_at` = CURRENT_TIMESTAMP"
            );
            $statement->bind_param("is", $userId, $tokenHash);
            $statement->execute();

            $connection->commit();
            return true;
        } catch (Throwable $e) {
            $connection->rollback();
            throw $e;
        }
    }

    public function deleteByHash(string $tokenHash): bool
    {
        $statement = $this->db->prepare(
            "DELETE FROM `{$this->table}` WHERE `token_hash` = ?"
        );
        $statement->bind_param("s", $tokenHash);
        return $statement->execute();
    }

    public function resetPassword(string $tokenHash, string $password): bool
    {
        $passwordHash = password_hash($password, PASSWORD_DEFAULT);
        if ($passwordHash === false) {
            throw new RuntimeException('Unable to hash the new password.');
        }

        $connection = $this->db->getConnection();
        $connection->begin_transaction();

        try {
            $tokenStatement = $this->db->prepare(
                "SELECT `user_id` FROM `{$this->table}`
                 WHERE `token_hash` = ? AND `expires_at` > CURRENT_TIMESTAMP
                 FOR UPDATE"
            );
            $tokenStatement->bind_param("s", $tokenHash);
            $tokenStatement->execute();
            $token = $tokenStatement->get_result()->fetch_assoc();

            if (!$token) {
                $connection->rollback();
                return false;
            }

            $userId = (int) $token['user_id'];
            $passwordStatement = $this->db->prepare(
                "UPDATE `users`
                 SET `password` = ?
                 WHERE `id` = ? AND `deleted_at` IS NULL"
            );
            $passwordStatement->bind_param("si", $passwordHash, $userId);
            $passwordStatement->execute();

            if ($passwordStatement->affected_rows !== 1) {
                $connection->rollback();
                return false;
            }

            $resetStatement = $this->db->prepare(
                "DELETE FROM `{$this->table}` WHERE `user_id` = ?"
            );
            $resetStatement->bind_param("i", $userId);
            $resetStatement->execute();

            $sessionsStatement = $this->db->prepare(
                "DELETE FROM `auth_tokens` WHERE `user_id` = ?"
            );
            $sessionsStatement->bind_param("i", $userId);
            $sessionsStatement->execute();

            $connection->commit();
            return true;
        } catch (Throwable $e) {
            $connection->rollback();
            throw $e;
        }
    }
}
