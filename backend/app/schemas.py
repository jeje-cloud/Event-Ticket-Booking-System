from datetime import datetime, timezone
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    name: str = Field(min_length=1, max_length=120)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    name: str
    role: str


class EventCreate(BaseModel):
    event_code: str = Field(min_length=1, max_length=32)
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    starts_at: datetime
    seats_available: int = Field(ge=0)
    ticket_price: Decimal = Field(ge=0, max_digits=10, decimal_places=2)

    @field_validator("event_code")
    @classmethod
    def normalize_event_code(cls, value: str) -> str:
        normalized = value.strip().upper()
        if not normalized:
            raise ValueError("Event code cannot be blank")
        return normalized

    @field_validator("starts_at")
    @classmethod
    def require_future_timezone_aware_time(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("Event start time must include a timezone")
        if value <= datetime.now(timezone.utc):
            raise ValueError("New events must be scheduled in the future")
        return value.astimezone(timezone.utc)


class EventUpdate(BaseModel):
    event_code: str = Field(min_length=1, max_length=32)
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    starts_at: datetime
    # Accepted for full-resource PUT clients, but deliberately never applied.
    seats_available: int | None = Field(default=None, ge=0)
    ticket_price: Decimal = Field(ge=0, max_digits=10, decimal_places=2)

    @field_validator("event_code")
    @classmethod
    def normalize_event_code(cls, value: str) -> str:
        normalized = value.strip().upper()
        if not normalized:
            raise ValueError("Event code cannot be blank")
        return normalized

    @field_validator("starts_at")
    @classmethod
    def require_timezone_aware_time(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("Event start time must include a timezone")
        return value.astimezone(timezone.utc)


class AddSeatsRequest(BaseModel):
    seats: int = Field(gt=0)


class EventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_code: str
    title: str
    description: str | None
    starts_at: datetime
    seats_available: int
    ticket_price: Decimal


class BookingRequest(BaseModel):
    tickets: int = Field(gt=0)


class BookingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    event_id: int
    tickets: int
    total_price: Decimal
    status: str

class BookingEventInfo(BaseModel):
    id: int
    event_code: str
    title: str
    starts_at: datetime


class MyBookingResponse(BaseModel):
    id: int
    user_id: int
    event_id: int
    tickets: int
    total_price: Decimal
    status: str
    can_cancel: bool
    event: BookingEventInfo