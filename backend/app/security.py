from dataclasses import dataclass
from datetime import UTC, datetime

import jwt
from fastapi import HTTPException, Request, status
from jwt import PyJWKClient

from .config import Settings

@dataclass(frozen=True)
class Principal:
    user_id: str
    access_token: str


class JWTVerifier:
    """Validates Supabase access tokens locally; no client-provided user id is trusted."""

    def __init__(self, settings: Settings):
        self.settings = settings
        self.jwk_client = PyJWKClient(str(settings.supabase_jwks_url)) if settings.supabase_jwks_url else None

    async def verify(self, token: str) -> Principal:
        try:
            if self.settings.supabase_jwt_secret:
                claims = jwt.decode(token, self.settings.supabase_jwt_secret, algorithms=["HS256"], audience=self.settings.supabase_jwt_audience, options={"require": ["exp", "sub", "aud"]})
            elif self.jwk_client:
                signing_key = self.jwk_client.get_signing_key_from_jwt(token)
                claims = jwt.decode(token, signing_key.key, algorithms=["RS256", "ES256"], audience=self.settings.supabase_jwt_audience, options={"require": ["exp", "sub", "aud"]})
            else:
                raise jwt.InvalidTokenError("No Supabase token verifier is configured")
        except jwt.PyJWTError as error:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required") from error
        expires_at = claims.get("exp")
        if not isinstance(expires_at, (int, float)) or datetime.fromtimestamp(expires_at, UTC) <= datetime.now(UTC):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
        subject = claims.get("sub")
        if not isinstance(subject, str) or not subject:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
        return Principal(user_id=subject, access_token=token)


async def current_principal(request: Request) -> Principal:
    authorization = request.headers.get("authorization", "")
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
    verifier: JWTVerifier = request.app.state.jwt_verifier
    return await verifier.verify(token.strip())
