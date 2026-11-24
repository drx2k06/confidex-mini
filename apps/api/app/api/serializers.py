from app.models import models


def user_out(u: models.User):
    if not u:
        return None
    return {
        "id": u.id,
        "employee_id": u.employee_id,
        "name": u.name,
        "email": u.email,
        "department": u.department,
        "role": u.role,
        "job_title": getattr(u, "job_title", None) or u.role,
        "manager_id": u.manager_id,
        "manager_name": u.manager_name,
        "risk_level": u.risk_level,
        "status": u.status,
        "created_at": u.created_at.isoformat() if u.created_at else None,
    }


def device_out(d: models.Device):
    if not d:
        return None
    return {
        "id": d.id,
        "device_id": d.device_id,
        "hostname": d.hostname,
        "user_id": d.user_id,
        "operating_system": d.operating_system,
        "ip_address": d.ip_address,
        "trust_status": d.trust_status,
        "is_managed": getattr(d, "is_managed", True),
        "last_seen": d.last_seen.isoformat() if d.last_seen else None,
        "agent_status": d.agent_status,
        "created_at": d.created_at.isoformat() if getattr(d, "created_at", None) else None,
    }


def file_out(f: models.File):
    if not f:
        return None
    return {
        "id": f.id,
        "file_id": f.file_id,
        "name": f.name,
        "path": f.path,
        "classification": f.classification,
        "file_type": getattr(f, "file_type", None) or (f.name.split('.')[-1].upper() if '.' in f.name else 'UNKNOWN'),
        "owner_id": f.owner_id,
        "size": f.size,
        "checksum": f.checksum,
        "protected": f.protected,
        "created_at": f.created_at.isoformat() if getattr(f, "created_at", None) else None,
    }


def destination_out(dest: models.Destination):
    if not dest:
        return None
    return {
        "id": dest.id,
        "destination_id": dest.destination_id,
        "type": dest.type,
        "name": dest.name,
        "trust_level": dest.trust_level,
        "approved": dest.approved,
        "created_at": dest.created_at.isoformat() if getattr(dest, "created_at", None) else None,
    }


def event_out(e: models.Event, user=None, device=None, file=None, destination=None):
    out = {
        "id": e.id,
        "event_id": e.event_id,
        "user_id": e.user_id,
        "device_id": e.device_id,
        "file_id": e.file_id,
        "destination_id": e.destination_id,
        "event_type": e.event_type,
        "process_name": e.process_name,
        "timestamp": e.timestamp.isoformat() if e.timestamp else None,
        "file_count": e.file_count,
        "bytes_transferred": e.bytes_transferred,
        "metadata": e.event_metadata or {},
    }
    if user:
        out["user"] = user_out(user)
    if device:
        out["device"] = device_out(device)
    if file:
        out["file"] = file_out(file)
    if destination:
        out["destination"] = destination_out(destination)
    return out


def policy_out(p: models.Policy):
    return {
        "id": p.id,
        "name": p.name,
        "description": p.description,
        "file_classification": p.file_classification,
        "destination_type": p.destination_type,
        "destination_trust": p.destination_trust,
        "device_trust_required": getattr(p, "device_trust_required", None),
        "max_volume_files": getattr(p, "max_volume_files", None),
        "action": p.action,
        "severity": p.severity,
        "enabled": p.enabled,
        "created_at": p.created_at.isoformat() if getattr(p, "created_at", None) else None,
        "updated_at": p.updated_at.isoformat() if getattr(p, "updated_at", None) else None,
    }


def note_out(n: models.InvestigationNote):
    return {
        "id": n.id,
        "incident_id": n.incident_id,
        "author_id": n.author_id,
        "author_name": n.author_name,
        "note": n.note,
        "created_at": n.created_at.isoformat() if n.created_at else None,
    }


def incident_out(i: models.Incident, enriched: dict = None):
    out = {
        "id": i.id,
        "incident_id": i.incident_id,
        "event_id": i.event_id,
        "severity": i.severity,
        "title": i.title,
        "description": i.description,
        "status": i.status,
        "risk_score": i.risk_score,
        "assigned_to": i.assigned_to,
        "resolution_notes": getattr(i, "resolution_notes", None),
        "created_at": i.created_at.isoformat() if i.created_at else None,
        "updated_at": i.updated_at.isoformat() if i.updated_at else None,
        "resolved_at": i.resolved_at.isoformat() if i.resolved_at else None,
        "notes": [note_out(n) for n in getattr(i, "notes", [])] if hasattr(i, "notes") and i.notes else [],
    }
    if enriched:
        out["user"] = user_out(enriched.get("user"))
        out["device"] = device_out(enriched.get("device"))
        out["file"] = file_out(enriched.get("file"))
        out["destination"] = destination_out(enriched.get("destination"))
    return out


def alert_out(a: models.Alert):
    return {
        "id": a.id,
        "incident_id": a.incident_id,
        "recipient_id": a.recipient_id,
        "recipient_name": a.recipient_name,
        "channel": a.channel,
        "status": a.status,
        "sent_at": a.sent_at.isoformat() if a.sent_at else None,
        "acknowledged_at": a.acknowledged_at.isoformat() if a.acknowledged_at else None,
    }


def notification_out(n: models.Notification):
    return {
        "id": n.id,
        "incident_id": n.incident_id,
        "title": n.title,
        "message": n.message,
        "severity": n.severity,
        "recipient_id": n.recipient_id,
        "recipient_name": n.recipient_name,
        "is_read": n.is_read,
        "created_at": n.created_at.isoformat() if n.created_at else None,
    }


def audit_out(a: models.AuditLog):
    return {
        "id": a.id,
        "actor_id": a.actor_id,
        "actor_name": getattr(a, "actor_name", None) or a.actor_id or "System",
        "action": a.action,
        "resource_type": a.resource_type,
        "resource_id": a.resource_id,
        "metadata": a.audit_metadata or {},
        "timestamp": a.timestamp.isoformat() if a.timestamp else None,
    }


def risk_out(r: models.RiskAssessment):
    if not r:
        return None
    return {
        "score": r.score,
        "severity": r.severity,
        "file_score": r.file_score,
        "destination_score": r.destination_score,
        "device_score": getattr(r, "device_score", 0),
        "user_score": r.user_score,
        "volume_score": r.volume_score,
        "time_score": r.time_score,
        "behavior_score": r.behavior_score,
        "reason": r.reason,
    }
