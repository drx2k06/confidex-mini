from sqlalchemy.orm import Session
from app.models import models


def log_action(
    db: Session,
    actor_id: str = None,
    action: str = "",
    resource_type: str = None,
    resource_id: str = None,
    metadata: dict = None,
    actor_name: str = None,
):
    entry = models.AuditLog(
        actor_id=actor_id,
        actor_name=actor_name,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        audit_metadata=metadata or {},
    )
    db.add(entry)
    db.commit()
    return entry
