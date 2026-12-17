"""Save and verify the versioned forecast pipeline."""

from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory

import skops.io as sio
from pydantic import ValidationError
from sklearn.compose import ColumnTransformer
from sklearn.linear_model import Ridge
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import (
    FunctionTransformer,
    StandardScaler,
)
from sklearn.utils.validation import check_is_fitted
from skrub import StringEncoder

from predict import config, features, schema

_trusted_types = (
    "predict.features.numeric_features",
    "predict.features.text_documents",
    "skrub._string_encoder.StringEncoder",
    "skrub._to_str.ToStr",
)


def _validate_model(model: object) -> Pipeline:
    if (
        not isinstance(model, Pipeline)
        or len(model.steps) != 3
    ):
        raise TypeError(
            "Expected a three-step total spending pipeline"
        )
    (_, cols), (_, scale), (_, est) = model.steps
    if (
        not isinstance(cols, ColumnTransformer)
        or not isinstance(scale, StandardScaler)
        or not isinstance(est, Ridge)
    ):
        raise TypeError(
            "Expected column transforms, scaling and Ridge"
        )
    check_is_fitted(cols, "transformers_")
    check_is_fitted(scale, "n_features_in_")
    check_is_fitted(est, ("coef_", "n_features_in_"))
    if [name for name, _, _ in cols.transformers_] != [
        "numeric",
        "text",
    ]:
        raise TypeError(
            "Expected numeric and text transforms"
        )
    (_, num, num_cols), (_, txt, txt_cols) = (
        cols.transformers_
    )
    if (
        not isinstance(num, FunctionTransformer)
        or vars(num).get("func")
        is not features.numeric_features
        or num_cols != ["snapshot"]
        or txt_cols != ["snapshot"]
    ):
        raise TypeError("Unexpected snapshot transforms")
    if txt != "drop":
        if (
            not isinstance(txt, Pipeline)
            or len(txt.steps) != 2
        ):
            raise TypeError(
                "Expected material document encoding"
            )
        (_, docs), (_, enc) = txt.steps
        if (
            not isinstance(docs, FunctionTransformer)
            or vars(docs).get("func")
            is not features.text_documents
            or not isinstance(enc, StringEncoder)
        ):
            raise TypeError(
                "Expected material document encoding"
            )
        check_is_fitted(enc, "n_components_")
    if (
        est.coef_.shape != (scale.n_features_in_,)
        or est.n_features_in_ != scale.n_features_in_
    ):
        raise ValueError(
            "Ridge and scaler feature widths differ"
        )
    return model


def save(model: Pipeline) -> None:
    """Save the fitted pipeline and its manifest."""
    model = _validate_model(model)
    version = config.settings.version
    blob = sio.dumps((version, model))
    extra = set(
        sio.get_untrusted_types(data=blob)
    ).difference(_trusted_types)
    if extra:
        raise ValueError(
            "Unreviewed model types: "
            + ", ".join(sorted(extra))
        )
    manifest = schema.Manifest(
        schema_version=3,
        version=version,
        model_sha256=sha256(blob).hexdigest(),
    )
    dst = config.settings.models_dir
    dst.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=dst) as name:
        stage = Path(name)
        model_path = stage / config.model_file
        manifest_path = stage / config.manifest_file
        model_path.write_bytes(blob)
        manifest_path.write_text(
            manifest.model_dump_json(indent=2) + "\n",
            encoding="utf-8",
        )
        model_path.replace(dst / config.model_file)
        manifest_path.replace(dst / config.manifest_file)


def load() -> Pipeline:
    """Verify and load the fitted forecast pipeline."""
    src = config.settings.models_dir
    try:
        manifest = schema.Manifest.model_validate_json(
            (src / config.manifest_file).read_bytes()
        )
    except ValidationError:
        raise ValueError(
            "Invalid or incompatible manifest. "
            "Train a schema version 3 bundle."
        ) from None
    blob = (src / config.model_file).read_bytes()
    if sha256(blob).hexdigest() != manifest.model_sha256:
        raise ValueError(
            "Model digest differs from manifest"
        )
    bundle: object = sio.loads(
        blob, trusted=list(_trusted_types)
    )
    if not isinstance(bundle, tuple) or len(bundle) != 2:
        raise TypeError(
            "Expected a versioned forecast bundle"
        )
    version, model = bundle
    if (
        not isinstance(version, str)
        or version != manifest.version
    ):
        raise ValueError("Version differs from manifest")
    return _validate_model(model)
