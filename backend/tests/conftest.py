import json

import pytest
from fastapi.testclient import TestClient

from app.config import FIXTURES
from app.data_loader import load
from app.main import app


@pytest.fixture(scope="session")
def ds():
    return load()


@pytest.fixture(scope="session")
def truth():
    """The planted answers. Only tests read this file; the API never does."""
    return json.loads((FIXTURES / "fixture_truth.json").read_text())


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c
