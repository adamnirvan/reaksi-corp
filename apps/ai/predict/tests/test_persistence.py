"""Check model bundle validation."""

from __future__ import annotations

import json
from hashlib import sha256
from typing import TYPE_CHECKING
from unittest.mock import Mock

import numpy as np
import pytest
import skops.io
from skops.io.exceptions import UntrustedTypesFoundException

from predict import (
    config,
    persistence,
    pipelines,
)

if TYPE_CHECKING:
    import pandas as pd


@pytest.mark.parametrize(
    ("kind", "msg"),
    [
        ("schema_version", "schema version 3"),
        ("version", "Version differs"),
        ("digest", "Model digest differs"),
    ],
)
@pytest.mark.usefixtures("training_frame")
def test_load_rejects_incompatible_bundle(
    kind: str,
    msg: str,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    if kind != "version":
        monkeypatch.setattr(
            skops.io,
            "loads",
            Mock(
                side_effect=AssertionError("premature load")
            ),
        )
    dst = config.settings.models_dir
    path = dst / config.manifest_file
    meta = json.loads(path.read_text(encoding="utf-8"))
    if kind == "digest":
        blob = dst / config.model_file
        blob.write_bytes(blob.read_bytes() + b"changed")
    else:
        meta[kind] = (
            2 if kind == "schema_version" else "different"
        )
        path.write_text(json.dumps(meta), encoding="utf-8")
    with pytest.raises(ValueError, match=msg):
        persistence.load()


@pytest.mark.usefixtures("training_frame")
def test_load_missing_manifest(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    path = config.settings.models_dir / config.manifest_file
    path.unlink()
    monkeypatch.setattr(
        skops.io,
        "loads",
        Mock(side_effect=AssertionError("premature load")),
    )
    with pytest.raises(FileNotFoundError, match="manifest"):
        persistence.load()


class Unapproved:
    pass


@pytest.mark.usefixtures("training_frame")
def test_load_unapproved_type(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    dst = config.settings.models_dir
    blob = skops.io.dumps(
        (config.settings.version, Unapproved())
    )
    (dst / config.model_file).write_bytes(blob)
    path = dst / config.manifest_file
    meta = json.loads(path.read_bytes())
    meta["model_sha256"] = sha256(blob).hexdigest()
    path.write_text(json.dumps(meta), encoding="utf-8")
    monkeypatch.setattr(
        Unapproved,
        "__new__",
        Mock(side_effect=AssertionError("constructed")),
    )
    with pytest.raises(
        UntrustedTypesFoundException, match="Unapproved"
    ):
        persistence.load()


def test_load_rejects_swapped_fixture_bundles(
    training_frame: pd.DataFrame,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    first = config.settings.models_dir
    second = first.with_name("second-model")
    X = training_frame[["snapshot"]]
    first_pred = persistence.load().predict(X)
    model = pipelines.fit(X, np.zeros(len(X)))
    monkeypatch.setattr(
        config.settings, "version", "second"
    )
    monkeypatch.setattr(
        config.settings, "models_dir", second
    )
    persistence.save(model)
    second_pred = persistence.load().predict(X)
    np.testing.assert_array_equal(
        model.predict(X), second_pred
    )
    assert not np.array_equal(first_pred, second_pred)

    name = config.manifest_file
    original = (second / name).read_bytes()
    other = (first / name).read_bytes()
    (second / name).write_bytes(other)
    with monkeypatch.context() as patch:
        load = Mock(
            side_effect=AssertionError(
                "Loaded before digest check"
            )
        )
        patch.setattr(skops.io, "loads", load)
        with pytest.raises(
            ValueError, match="Model digest differs"
        ):
            persistence.load()
        load.assert_not_called()

    meta = json.loads(other)
    meta["model_sha256"] = json.loads(original)[
        "model_sha256"
    ]
    (second / name).write_text(
        json.dumps(meta), encoding="utf-8"
    )
    with pytest.raises(ValueError, match="Version differs"):
        persistence.load()
