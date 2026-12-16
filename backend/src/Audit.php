<?php
declare(strict_types=1);

final class Audit
{
    public static function record(
        PDO $db,
        string $requestId,
        ?int $userId,
        string $action,
        string $entityType,
        ?int $entityId = null,
        ?string $reference = null,
        ?string $reason = null,
        array $changes = []
    ): void {
        $statement = $db->prepare(
            'INSERT INTO audit_events
                (user_id, action, entity_type, entity_id, reference, reason, changes_json, request_id)
             VALUES
                (:user_id, :action, :entity_type, :entity_id, :reference, :reason, :changes_json, :request_id)'
        );
        $statement->execute([
            'user_id' => $userId,
            'action' => $action,
            'entity_type' => $entityType,
            'entity_id' => $entityId,
            'reference' => $reference,
            'reason' => $reason,
            'changes_json' => $changes === [] ? null : json_encode($changes, JSON_THROW_ON_ERROR),
            'request_id' => $requestId,
        ]);
    }
}
