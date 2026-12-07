from pydantic import BaseModel, Field, field_validator


def _normalize_email(value: str) -> str:
    value = value.strip().lower()
    local, _, domain = value.partition("@")
    if not local or not domain or "." not in domain:
        raise ValueError("Email formati noto'g'ri")
    return value


class LoginRequest(BaseModel):
    email: str = Field(min_length=1, max_length=320)
    password: str = Field(min_length=1, max_length=256)


class RegisterRequest(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=8, max_length=256)
    invite_code: str = Field(min_length=1, max_length=128)

    _email = field_validator("email")(_normalize_email)


class RegisterConfig(BaseModel):
    registration_enabled: bool


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
