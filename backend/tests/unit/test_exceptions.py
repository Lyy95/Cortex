from core.exceptions import (
    CortexError,
    InvalidSpaceError,
    SpaceNotFoundError,
)


def test_cortex_error_fields() -> None:
    err = CortexError(message="test", code="TEST", details={"k": "v"})
    assert err.message == "test"
    assert err.code == "TEST"
    assert err.details == {"k": "v"}


def test_space_not_found() -> None:
    err = SpaceNotFoundError("personal")
    assert err.code == "SPACE_NOT_FOUND"
    assert "personal" in err.message


def test_invalid_space() -> None:
    err = InvalidSpaceError("bad!", reason="illegal character")
    assert err.code == "MISSING_OR_INVALID_SPACE"
    assert "bad!" in err.message
