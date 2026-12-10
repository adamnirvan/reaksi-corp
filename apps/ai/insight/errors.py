class GenaiError(Exception):
    def __init__(
        self,
        message: str,
        *,
        retryable: bool = False,
        unexpected: bool = False,
    ) -> None:
        super().__init__(message)
        self.retryable = retryable
        self.unexpected = unexpected
