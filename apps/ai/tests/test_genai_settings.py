import pytest

from insight import config
from insight.errors import GenaiError


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("a", ("a",)),
        (" a , b ", ("a", "b")),
        ("a,,b,", ("a", "b")),
        ("a,b,a", ("a", "b")),
        ("b,a,b,a", ("b", "a")),
    ],
)
def test_from_env_model_names(
    monkeypatch: pytest.MonkeyPatch,
    raw: str,
    expected: tuple[str, ...],
):
    monkeypatch.setenv("GEMINI_API_KEY", "fake-key")
    monkeypatch.setenv("GEMINI_MODELS", raw)
    settings = config.GenaiSettings.from_env()
    assert settings.models == expected


@pytest.mark.parametrize("raw", [None, "", " , ,"])
def test_from_env_missing_models(
    monkeypatch: pytest.MonkeyPatch, raw: str | None
):
    monkeypatch.setenv("GEMINI_API_KEY", "fake-key")
    if raw is not None:
        monkeypatch.setenv("GEMINI_MODELS", raw)
    with pytest.raises(
        GenaiError,
        match=r"missing settings: GEMINI_MODELS$",
    ):
        config.GenaiSettings.from_env()


def test_from_env_missing_key_and_models():
    with pytest.raises(
        GenaiError,
        match="GEMINI_API_KEY, GEMINI_MODELS",
    ):
        config.GenaiSettings.from_env()
