import asyncio

import httpx2
import pytest
from google.genai import _interactions

from insight import config, genai
from insight.errors import GenaiError
from tests.conftest import Install, api_error, post_insights


def test_insights_unexpected_error_traceback(
    fake_genai: Install,
    caplog: pytest.LogCaptureFixture,
):
    fake_genai(failure=TypeError("changed signature"))
    assert post_insights()["source"] == "FALLBACK"
    (record,) = caplog.records
    assert isinstance(record.exc_info, tuple)
    final = record.exc_info[1]
    assert final is not None
    inner = final.__cause__
    assert inner is not None
    assert isinstance(inner.__cause__, TypeError)


@pytest.mark.parametrize(
    "failure",
    [api_error(503), TimeoutError(), RuntimeError()],
)
def test_insights_expected_failure_logging(
    fake_genai: Install,
    caplog: pytest.LogCaptureFixture,
    failure: Exception,
):
    fake_genai(failure=failure)
    assert post_insights()["source"] == "FALLBACK"
    (record,) = caplog.records
    assert record.exc_info is None


@pytest.mark.parametrize(
    ("failure", "expected_retryable"),
    [
        (api_error(503), True),
        (api_error(404), True),
        (api_error(429), True),
        (api_error(529), True),
        (api_error(504), False),
        (api_error(400), False),
        (
            _interactions.APITimeoutError(
                request=httpx2.Request(
                    "POST", "https://example.com"
                )
            ),
            False,
        ),
        (RuntimeError(), False),
        (TimeoutError(), False),
    ],
)
def test_call_api_sets_retryable_flag(
    fake_genai: Install,
    failure: Exception,
    expected_retryable: bool,
):
    assert not GenaiError("default").retryable
    fake_genai(failure=failure)

    async def call() -> str:
        deadline = asyncio.get_running_loop().time() + 1.0
        return await genai._call_api(
            "fake-key", "fake-model", "{}", deadline
        )

    with pytest.raises(GenaiError) as exc_info:
        asyncio.run(call())
    assert exc_info.value.retryable is expected_retryable


@pytest.mark.parametrize(
    ("attributes", "expected"),
    [
        ({"status_code": 503}, 503),
        ({"code": 429}, 429),
        ({"status_code": None, "code": 404}, 404),
        ({"status_code": True}, None),
        ({"code": True}, None),
        ({"status_code": "503"}, None),
        ({}, None),
    ],
)
def test_status_code_reads_integers_only(
    attributes: dict[str, object], expected: int | None
):
    error = Exception()
    for name, value in attributes.items():
        setattr(error, name, value)
    assert genai.status_code(error) == expected


def test_http_options_server_deadline():
    assert config.HTTP_OPTIONS.timeout == 10_000
    assert config.HTTP_OPTIONS.retry_options is not None
    assert config.HTTP_OPTIONS.retry_options.attempts == 1
