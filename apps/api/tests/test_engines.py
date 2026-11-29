import os
import sys
import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

os.environ["DATABASE_URL"] = "sqlite:///./test_confidex.db"

from app.core.database import Base, engine, SessionLocal  # noqa: E402
from app.models import models  # noqa: E402
from app import seed as seed_module  # noqa: E402
from app.main import app  # noqa: E402
from app.engines import policy_engine, risk_engine  # noqa: E402


@pytest.fixture(scope="module", autouse=True)
def setup_db():
    engine.dispose()
    if os.path.exists("./test_confidex.db"):
        try:
            os.remove("./test_confidex.db")
        except Exception:
            pass
    Base.metadata.create_all(bind=engine)
    seed_module.run(force=True)
    yield
    Base.metadata.drop_all(bind=engine)
    engine.dispose()
    if os.path.exists("./test_confidex.db"):
        try:
            os.remove("./test_confidex.db")
        except Exception:
            pass


@pytest.fixture
def db():
    session = SessionLocal()
    yield session
    session.close()


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def admin_headers(client):
    r = client.post("/api/auth/login", json={
        "email": "admin@confidex.soc",
        "password": "Admin@123",
    })
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture
def analyst_headers(client):
    r = client.post("/api/auth/login", json={
        "email": "analyst@confidex.soc",
        "password": "Analyst@123",
    })
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture
def viewer_headers(client):
    r = client.post("/api/auth/login", json={
        "email": "viewer@confidex.soc",
        "password": "Viewer@123",
    })
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def _enriched(db, file_cls, dest_type, dest_trust, approved, file_count=1):
    from app.models import models as m
    f = db.query(m.File).filter(m.File.classification == file_cls).first()
    d = db.query(m.Destination).filter(m.Destination.type == dest_type,
                                        m.Destination.trust_level == dest_trust).first()
    user = db.query(m.User).first()
    device = db.query(m.Device).first()
    event = m.Event(
        event_id="EVT-TEST",
        user_id=user.id,
        device_id=device.id,
        file_id=f.id if f else None,
        destination_id=d.id if d else None,
        event_type="TEST",
        file_count=file_count,
        bytes_transferred=1000
    )
    return {
        "event": event,
        "user": user,
        "device": device,
        "file": f,
        "destination": d,
        "behavior": {"anomalous": False, "deviation_multiple": 1}
    }


class TestPolicyEngine:
    def test_public_unrestricted_allows(self, db):
        enriched = _enriched(db, "PUBLIC", "NETWORK", "APPROVED", True)
        result = policy_engine.evaluate_policy(db, enriched)
        assert result["action"] == "ALLOW"

    def test_confidential_unknown_usb_alerts(self, db):
        enriched = _enriched(db, "CONFIDENTIAL", "USB", "UNKNOWN", False)
        result = policy_engine.evaluate_policy(db, enriched)
        assert result["action"] == "ALERT"
        assert result["severity"] == "HIGH"

    def test_highly_confidential_unknown_usb_critical(self, db):
        enriched = _enriched(db, "HIGHLY_CONFIDENTIAL", "USB", "UNKNOWN", False)
        result = policy_engine.evaluate_policy(db, enriched)
        assert result["action"] == "ALERT"
        assert result["severity"] == "CRITICAL"


class TestRiskEngine:
    def test_low_risk_public_network(self, db):
        enriched = _enriched(db, "PUBLIC", "NETWORK", "APPROVED", True, file_count=1)
        risk = risk_engine.calculate_risk(enriched)
        assert risk["severity"] in ("LOW", "MEDIUM")
        assert 0 <= risk["score"] <= 100

    def test_critical_risk_highly_confidential_large_usb_transfer(self, db):
        enriched = _enriched(db, "HIGHLY_CONFIDENTIAL", "USB", "UNKNOWN", False, file_count=487)
        enriched["behavior"] = {"anomalous": True, "deviation_multiple": 50}
        risk = risk_engine.calculate_risk(enriched)
        assert risk["severity"] == "CRITICAL"
        assert risk["score"] >= 75.0

    def test_score_bounded_0_100(self, db):
        enriched = _enriched(db, "HIGHLY_CONFIDENTIAL", "USB", "UNKNOWN", False, file_count=99999)
        enriched["behavior"] = {"anomalous": True, "deviation_multiple": 999}
        risk = risk_engine.calculate_risk(enriched)
        assert 0 <= risk["score"] <= 100


class TestAuthenticationAndAPIs:
    def test_health_check(self, client):
        r = client.get("/api/health")
        assert r.status_code == 200
        assert r.json() == {"status": "ok", "service": "confidex-api"}

    def test_login_success(self, client):
        r = client.post("/api/auth/login", json={
            "email": "admin@confidex.soc",
            "password": "Admin@123",
        })
        assert r.status_code == 200
        data = r.json()
        assert "access_token" in data
        assert data["user"]["role"] == "ADMIN"

    def test_login_invalid_password(self, client):
        r = client.post("/api/auth/login", json={
            "email": "admin@confidex.soc",
            "password": "WrongPassword!",
        })
        assert r.status_code == 401


class TestSimulationPipeline:
    def test_normal_activity_scenario(self, client, admin_headers):
        r = client.post("/api/simulation/run", json={"scenario": "scenario_1_normal"}, headers=admin_headers)
        assert r.status_code == 200
        body = r.json()
        assert body["risk"]["severity"] == "LOW"

    def test_mass_exfiltration_creates_critical_incident(self, client, admin_headers):
        r = client.post("/api/simulation/run", json={"scenario": "scenario_3_mass_exfiltration"}, headers=admin_headers)
        assert r.status_code == 200
        body = r.json()
        assert body["risk"]["severity"] == "CRITICAL"
        assert body["incident"] is not None
        assert body["incident"]["severity"] == "CRITICAL"
        assert len(body["alerts"]) > 0

    def test_incident_detail_and_notes(self, client, admin_headers):
        run = client.post("/api/simulation/run", json={"scenario": "scenario_2_usb_transfer"}, headers=admin_headers)
        inc_data = run.json().get("incident")
        assert inc_data is not None
        inc_id = inc_data["id"]

        get_resp = client.get(f"/api/incidents/{inc_id}", headers=admin_headers)
        assert get_resp.status_code == 200
        assert "timeline" in get_resp.json()
        assert "ai_assessment" in get_resp.json()

        note_resp = client.post(
            f"/api/incidents/{inc_id}/notes",
            json={"note": "Analyst reviewed USB transfer metadata and initiated endpoint quarantine."},
            headers=admin_headers,
        )
        assert note_resp.status_code == 200
        assert "quarantine" in note_resp.json()["note"]

        patch_resp = client.patch(
            f"/api/incidents/{inc_id}",
            json={"status": "INVESTIGATING", "assigned_to": "Marcus Vance"},
            headers=admin_headers,
        )
        assert patch_resp.status_code == 200
        assert patch_resp.json()["status"] == "INVESTIGATING"

    def test_analytics_and_report_export(self, client, admin_headers):
        overview = client.get("/api/analytics/overview", headers=admin_headers)
        assert overview.status_code == 200
        assert "total_events" in overview.json()
        assert "active_incidents" in overview.json()

        charts = client.get("/api/analytics/charts", headers=admin_headers)
        assert charts.status_code == 200
        assert "severity_distribution" in charts.json()

        csv_rep = client.get("/api/reports/csv", headers=admin_headers)
        assert csv_rep.status_code == 200
        assert "text/csv" in csv_rep.headers["content-type"]


class TestRoleBasedAccessControl:
    def test_unauthenticated_request_rejected(self, client):
        r = client.get("/api/incidents")
        assert r.status_code == 401
        assert "Authentication required" in r.json()["detail"]

    def test_viewer_read_permitted(self, client, viewer_headers):
        r = client.get("/api/policies", headers=viewer_headers)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

        incidents_r = client.get("/api/incidents", headers=viewer_headers)
        assert incidents_r.status_code == 200

    def test_viewer_mutate_forbidden(self, client, viewer_headers):
        r = client.post("/api/policies", json={
            "name": "Viewer Unauthorized Policy",
            "action": "BLOCK_SIMULATION",
            "severity": "HIGH",
        }, headers=viewer_headers)
        assert r.status_code == 403
        assert "Access denied" in r.json()["detail"]

    def test_analyst_forbidden_on_policy_management(self, client, analyst_headers):
        r = client.post("/api/policies", json={
            "name": "Analyst Policy Attempt",
            "action": "ALERT",
            "severity": "MEDIUM",
        }, headers=analyst_headers)
        assert r.status_code == 403
        assert "Access denied" in r.json()["detail"]

    def test_admin_policy_lifecycle(self, client, admin_headers):
        # Create policy as Admin
        create_r = client.post("/api/policies", json={
            "name": "Automated Test Policy",
            "description": "Created during RBAC test execution",
            "action": "ALERT",
            "severity": "HIGH",
            "enabled": True,
        }, headers=admin_headers)
        assert create_r.status_code == 200
        pol_id = create_r.json()["id"]

        # Update policy as Admin
        patch_r = client.patch(f"/api/policies/{pol_id}", json={
            "description": "Updated policy description",
            "enabled": False,
        }, headers=admin_headers)
        assert patch_r.status_code == 200
        assert patch_r.json()["enabled"] is False

        # Delete policy as Admin
        del_r = client.delete(f"/api/policies/{pol_id}", headers=admin_headers)
        assert del_r.status_code == 200
        assert del_r.json()["status"] == "deleted"

    def test_privilege_escalation_blocked(self, client):
        # Attempting to register as ADMIN without authorization must be rejected
        r = client.post("/api/auth/register", json={
            "name": "Malicious Actor",
            "email": "hacker@test.com",
            "password": "HackerPassword123!",
            "role": "ADMIN",
        })
        assert r.status_code == 403
        assert "Administrator accounts must be provisioned" in r.json()["detail"]


class TestWebSocketAuthentication:
    def test_ws_unauthenticated_rejected(self, client):
        with pytest.raises(Exception):
            with client.websocket_connect("/ws/security-events") as ws:
                ws.receive_text()

    def test_ws_authenticated_connects_successfully(self, client, admin_headers):
        token = admin_headers["Authorization"].split(" ")[1]
        with client.websocket_connect(f"/ws/security-events?token={token}") as ws:
            ws.send_text("ping")
            assert ws.receive_text() == "pong"


class TestSecurityHeaders:
    def test_response_security_headers_present(self, client):
        r = client.get("/api/health")
        assert r.status_code == 200
        assert r.headers.get("x-content-type-options") == "nosniff"
        assert r.headers.get("x-frame-options") == "DENY"
        assert "1; mode=block" in r.headers.get("x-xss-protection", "")
        assert "strict-origin-when-cross-origin" in r.headers.get("referrer-policy", "")


class TestProductionHardeningAndDeployment:
    def test_health_readiness_endpoint(self, client):
        r = client.get("/api/health/ready")
        assert r.status_code == 200
        assert r.json() == {"status": "ready", "database": "connected"}

    def test_production_rejects_default_or_weak_jwt_secret(self, monkeypatch):
        from app.core.security import validate_production_security
        monkeypatch.setenv("ENVIRONMENT", "production")
        monkeypatch.setenv("JWT_SECRET", "confidex-enterprise-soc-token-key-2026")
        with pytest.raises(RuntimeError, match="JWT_SECRET"):
            validate_production_security(["https://frontend.example"], "postgresql://u:p@host/db")

        monkeypatch.setenv("JWT_SECRET", "short-key")
        with pytest.raises(RuntimeError, match="JWT_SECRET"):
            validate_production_security(["https://frontend.example"], "postgresql://u:p@host/db")

    def test_production_rejects_wildcard_or_empty_cors(self, monkeypatch):
        from app.core.security import validate_production_security
        monkeypatch.setenv("ENVIRONMENT", "production")
        monkeypatch.setenv("JWT_SECRET", "x" * 48)
        with pytest.raises(RuntimeError, match="CORS_ORIGINS"):
            validate_production_security(["*"], "postgresql://u:p@host/db")
        with pytest.raises(RuntimeError, match="CORS_ORIGINS"):
            validate_production_security([], "postgresql://u:p@host/db")

    def test_production_passes_valid_config(self, monkeypatch):
        from app.core.security import validate_production_security
        monkeypatch.setenv("ENVIRONMENT", "production")
        monkeypatch.setenv("JWT_SECRET", "prod-9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08")
        validate_production_security(["https://soc-frontend.example"], "postgresql://u:p@host/db")

    def test_demo_accounts_blocked_in_production_login(self, client, monkeypatch):
        monkeypatch.setenv("ENVIRONMENT", "production")
        monkeypatch.setenv("JWT_SECRET", "prod-9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08")

        r = client.post("/api/auth/login", json={
            "email": "admin@confidex.soc",
            "password": "Admin@123",
        })
        assert r.status_code == 403
        assert "disabled in production" in r.json()["detail"]

        r2 = client.post("/api/auth/register", json={
            "name": "Demo Attempt",
            "email": "analyst@confidex.soc",
            "password": "SomeStrongPassword123!",
            "role": "SECURITY_ANALYST",
        })
        assert r2.status_code == 403

    def test_demo_seed_refused_in_production(self, monkeypatch):
        monkeypatch.setenv("ENVIRONMENT", "production")
        with pytest.raises(RuntimeError, match="Refusing to seed demonstration accounts"):
            seed_module.run(force=False)

    def test_events_ingestion_requires_auth_or_agent_key(self, client, monkeypatch, admin_headers):
        payload = {
            "user_employee_id": "EMP101",
            "device_id": "PC-001",
            "event_type": "FILE_COPY",
            "file_count": 1,
            "bytes_transferred": 512,
        }
        # Unauthenticated must fail
        r_unauth = client.post("/api/events", json=payload)
        assert r_unauth.status_code == 401

        # Authenticated Analyst/Admin succeeds
        r_auth = client.post("/api/events", json=payload, headers=admin_headers)
        assert r_auth.status_code == 200

        # Valid X-Agent-Key succeeds when configured
        monkeypatch.setenv("AGENT_INGEST_KEY", "agent-secret-telemetry-key-01")
        r_agent = client.post("/api/events", json=payload, headers={"X-Agent-Key": "agent-secret-telemetry-key-01"})
        assert r_agent.status_code == 200

    def test_cors_preflight_allowed_origin(self, client):
        r = client.options(
            "/api/auth/login",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "Authorization,Content-Type",
            },
        )
        assert r.status_code == 200
        assert r.headers.get("access-control-allow-origin") == "http://localhost:5173"
