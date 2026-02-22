from pydantic import BaseModel, EmailStr
from typing import Optional


class LoginRequest(BaseModel):
    email: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class Item(BaseModel):
    id: int
    name: str
    price: int
    stock: int


class CartItem(BaseModel):
    item_id: int
    quantity: int


class CartItemResponse(BaseModel):
    item_id: int
    name: str
    price: int
    quantity: int


class MessageResponse(BaseModel):
    message: str
